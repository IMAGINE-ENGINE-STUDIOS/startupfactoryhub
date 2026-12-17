# SFH Browser Worker

A pay-as-you-go headless-Chromium worker on [Modal](https://modal.com). It is
the "hands" for the Startup Factory Hub agents: the agent runtime (the brain,
`supabase/functions/agent-runtime`) sends a start URL and a plain-language
goal; this worker opens the page in a real browser, optionally signs in with
a one-shot credential, follows same-site links toward the goal, and returns
the text it found.

**Design choice — no LLM in the worker.** Navigation inside the site is a
deterministic loop: read the page's visible text and links, score the links
by keyword overlap with the goal, follow the best one, stop when the page
covers the goal or nothing useful remains. The runtime's model directs the
work through the `goal` text. A brainless worker is cheaper, predictable,
and auditable.

## v1 scope — read-only browsing

The worker CAN:

- Open an http(s) URL in headless Chromium (Playwright).
- Sign in on the start site when the caller provides a credential (see
  below) — the only form interaction in v1.
- Follow same-site links whose text/URL matches the goal.
- Return the visited pages' text, capped at ~8,000 characters.

The worker can NEVER, in v1:

- Submit a form, send a message, buy, pay, check out, post, or publish.
  A hard blocklist of control labels (`submit`, `send`, `buy`, `pay`,
  `publish`, `post`, `place order`, `checkout`, `confirm order`, `delete`,
  `subscribe`, `sign up`, …) is applied to every link it might follow; the
  only button it may ever click is a **Log in / Sign in** button, once,
  immediately after filling the login form with the caller's credential.
- Leave the start site's host, download files, or upload files.
- Open private/local addresses (localhost, `*.local`, RFC-1918 ranges,
  cloud-metadata IPs are refused before navigation).
- Run longer than ~120 seconds or follow more than the requested
  `max_steps` links (default 12, hard ceiling 25).

### Credentials

A credential arrives in the request body, is typed into the login form, and
is then dropped. It is never logged, never stored, never echoed in any
response or error. In production the runtime fills it from the member's
Vault entry (Job 4) at call time — the worker itself keeps nothing.

## v2 — act mode (Phase 2.1)

With `"mode": "act"`, the caller sends an explicit step plan that a
member approved on a card in the platform — every step and every
value exactly as approved:

```json
{
  "url": "https://example.com/apply",
  "goal": "Fill in the application form",
  "mode": "act",
  "steps": [
    { "action": "type", "target": "Email", "value": "member@example.com" },
    { "action": "select", "target": "Country", "value": "Spain" },
    { "action": "click", "target": "Continue" }
  ],
  "credential": null
}
```

Step actions: `goto` (same site only), `click`, `type`, `select`,
`wait` — at most 15 steps. Each step is resolved against the live
page by its visible label, executed, and logged into a `transcript`
that the response returns with a final-page extract. A step that
cannot be resolved stops the run; the worker never improvises.

Hard stops, enforced in the worker whatever the plan says
(roadmap 2.4): payment / purchase / checkout controls are never
clicked; payment-card fields are never typed into; a run that
reaches a payment form stops; a field or page asking for a
sign-in / verification code stops the run (`stopped_reason:
"needs_code"`) — a code is only ever entered when the member
approves a separate plan that contains it. Act responses carry
`"mode": "act"` so the caller can tell an acting worker from a
v1 read-only one; v1 workers ignore `mode`/`steps` and answer as
a plain browse, which the runtime reports honestly as "acting
isn't switched on yet".

## Request / response contract

One endpoint, `POST /`, JSON in, JSON out. Auth is mandatory: the caller
sends the shared secret either as `Authorization: Bearer <token>` or as an
`X-Browser-Worker-Token: <token>` header. Anything else gets `401`.

Request:

```json
{
  "url": "https://example.com/docs",
  "goal": "Find the pricing for the Pro plan",
  "credential": { "username": "member@example.com", "secret": "…" },
  "max_steps": 12
}
```

`credential` and `max_steps` are optional (`credential` may be `null`).

Response (`200` for every completed or failed *browsing* run; `400` for a
malformed request, `401` for bad auth):

```json
{
  "status": "done",
  "summary": "Visited 3 page(s) starting at https://example.com/docs. Ended at https://example.com/pricing ('Pricing'). The final page covers the goal well.",
  "extracted_text": "--- https://example.com/pricing ---\n…page text…",
  "final_url": "https://example.com/pricing",
  "title": "Pricing",
  "pages_visited": 3
}
```

On failure, `status` is `"error"`, `summary` says what happened in plain
words, and `extracted_text` is empty.

## Cost shape

Modal bills per second of container time (CPU/memory) and the app scales to
zero between calls: no tasks, no containers, no cost. A typical read-only
task runs well under the 120-second cap, so the cost per task is cents at
most. Cold starts pay a few extra seconds for the Chromium launch; the
image is based on Microsoft's official Playwright Python image
(`mcr.microsoft.com/playwright/python:v1.49.1-noble`), which ships Chromium
and its system libraries preinstalled, so there is no per-run download.

## Deploy (later, with the founder present — needs her Modal token)

Prerequisites: the Modal CLI signed in to her workspace
(`modal token new` — this is the step only she can authorize).

```bash
# 1. From the repo root, with the Modal CLI installed (pip install modal):
modal deploy browser-worker/app.py

# 2. Create the shared-secret the runtime will present on every call
#    (pick a long random value; the SAME value goes into the SFH
#    runtime's configuration as BROWSER_WORKER_TOKEN):
modal secret create browser-worker-token BROWSER_WORKER_TOKEN=<long-random-value>

# 3. Read the endpoint URL Modal prints for the app "sfh-browser-worker"
#    (also visible in the Modal dashboard under Apps → sfh-browser-worker
#    → web). It looks like:
#    https://<workspace>--sfh-browser-worker-web.modal.run
```

Then, on the SFH side (separate job): the agent runtime gains a
`browser_browse` tool that POSTs to that URL with the token header, feeding
credentials from the member's Vault and returning `summary` +
`extracted_text` to the model.

Smoke test after deploy:

```bash
curl -s -X POST https://<workspace>--sfh-browser-worker-web.modal.run \
  -H "Authorization: Bearer <the-token>" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com", "goal": "What is this page about?"}'
```

## Local validation (no Modal token needed)

```bash
python3 -m py_compile browser-worker/app.py
```

The pure helpers (`goal_keywords`, `link_relevance`, `is_blocked_label`,
`keyword_coverage`, `cap_text`, `is_private_host`, `validate_request`,
`token_ok`) have no browser or network dependencies and are covered by
inline tests run at build time.
