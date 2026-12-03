"""SFH Browser Worker — a pay-as-you-go headless-Chromium worker on Modal.

Job 5a (v1). The SFH agent runtime (the brain) sends a goal + a start URL;
this worker is only the hands: it opens the page in headless Chromium,
optionally signs in with a one-shot credential, follows same-site links
toward the goal, and returns the text it found. It never submits forms,
buys, posts, or publishes anything — v1 is read-only browsing.

Design choice: the worker contains NO LLM. The runtime's model directs the
work through the `goal` text; navigation inside the page is a deterministic
keyword-overlap loop. Keeping the worker brainless keeps it cheap,
predictable, and easy to audit.

Deploy + contract: see README.md in this folder.
"""

from __future__ import annotations

import asyncio
import hmac
import os
import re
import time
from urllib.parse import urlparse

import modal
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

# --------------------------------------------------------------------------
# Modal app + image
# --------------------------------------------------------------------------

APP_NAME = "sfh-browser-worker"
TOKEN_SECRET_NAME = "browser-worker-token"  # Modal Secret holding BROWSER_WORKER_TOKEN
TOKEN_ENV_VAR = "BROWSER_WORKER_TOKEN"
TOKEN_HEADERS = ("authorization", "x-browser-worker-token")

image = (
    # Microsoft's official Playwright Python image (matching the pinned
    # Playwright 1.49.1) ships Chromium and all of its system dependencies
    # preinstalled under /ms-playwright, so no apt-based browser install is
    # needed at build time.
    modal.Image.from_registry("mcr.microsoft.com/playwright/python:v1.49.1-noble")
    .pip_install(
        "modal==1.6.4",
        "fastapi[standard]==0.115.6",
        "playwright==1.49.1",
    )
)

app = modal.App(APP_NAME, image=image)

# --------------------------------------------------------------------------
# Limits (hard, v1)
# --------------------------------------------------------------------------

DEFAULT_MAX_STEPS = 12
ABSOLUTE_MAX_STEPS = 25
OVERALL_TIMEOUT_S = 120  # internal budget; the Modal timeout sits above it
NAV_TIMEOUT_MS = 30_000
SETTLE_MS = 750
EXTRACT_CAP = 8_000  # chars of extracted_text returned to the caller
GOAL_KEYWORD_COVERAGE = 0.6  # fraction of goal keywords on a page = "satisfied"

# --------------------------------------------------------------------------
# Pure helpers (unit-tested offline; no browser, no network)
# --------------------------------------------------------------------------

STOPWORDS = {
    "the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "with",
    "from", "is", "are", "was", "were", "be", "find", "get", "show", "me",
    "my", "their", "its", "it", "this", "that", "page", "site", "website",
}

# A control whose label matches any of these is NEVER activated — not as a
# link to follow, not as a button to click. This is the v1 safety core:
# nothing that submits, sends, buys, pays, posts, or publishes can happen.
BLOCKED_LABEL_PARTS = (
    "submit",
    "send",
    "buy",
    "pay",
    "publish",
    "post",
    "place order",
    "checkout",
    "check out",
    "confirm order",
    "delete",
    "remove item",
    "unsubscribe",
    "sign up",
    "signup",
    "register now",
    "subscribe",
)

# The single permitted form interaction: signing in with the caller's own
# credential, on the start site, immediately after filling the login form.
LOGIN_LABEL_PARTS = ("log in", "login", "sign in", "signin")


def goal_keywords(goal: str) -> set[str]:
    """Significant words from the goal text, used for relevance + coverage."""
    words = re.findall(r"[a-z0-9][a-z0-9\-']+", (goal or "").lower())
    return {w for w in words if len(w) >= 3 and w not in STOPWORDS}


def is_blocked_label(label: str) -> bool:
    text = (label or "").lower()
    return any(part in text for part in BLOCKED_LABEL_PARTS)


def is_login_label(label: str) -> bool:
    text = (label or "").lower().strip()
    return any(part in text for part in LOGIN_LABEL_PARTS) and not is_blocked_label(text)


def link_relevance(link_text: str, href: str, keywords: set[str]) -> int:
    """Score a candidate link by keyword overlap with the goal.

    Link text counts double (it is what a human would scan); the URL path
    counts once. Blocked labels score -1 and are never followed.
    """
    if is_blocked_label(link_text):
        return -1
    text_words = set(re.findall(r"[a-z0-9]+", (link_text or "").lower()))
    href_words = set(re.findall(r"[a-z0-9]+", (href or "").lower()))
    return 2 * len(keywords & text_words) + len(keywords & href_words)


def keyword_coverage(text: str, keywords: set[str]) -> float:
    """Fraction of goal keywords present in a page's text."""
    if not keywords:
        return 0.0
    haystack = (text or "").lower()
    hits = sum(1 for kw in keywords if kw in haystack)
    return hits / len(keywords)


def cap_text(text: str, limit: int = EXTRACT_CAP) -> str:
    """Cap extracted text at `limit` chars, marking truncation honestly."""
    text = (text or "").strip()
    if len(text) <= limit:
        return text
    return text[:limit].rstrip() + "\n[Truncated: page text longer than the return limit.]"


def same_host(url_a: str, url_b: str) -> bool:
    return urlparse(url_a).netloc.lower() == urlparse(url_b).netloc.lower()


def is_private_host(url: str) -> bool:
    """Refuse localhost / private-range targets (SSRF guard, literal hosts)."""
    host = (urlparse(url).hostname or "").lower()
    if host in ("localhost",) or host.endswith(".local"):
        return True
    if host.startswith(("127.", "10.", "192.168.", "0.")):
        return True
    if host.startswith("172."):
        try:
            second = int(host.split(".")[1])
            if 16 <= second <= 31:
                return True
        except (IndexError, ValueError):
            return True
    if host in ("::1", "169.254.169.254"):
        return True
    return False


def validate_request(payload: dict) -> tuple[dict | None, str | None]:
    """Validate + normalize the request body. Returns (clean, error)."""
    if not isinstance(payload, dict):
        return None, "Request body must be a JSON object."
    url = str(payload.get("url") or "").strip()
    goal = str(payload.get("goal") or "").strip()
    if not url or not goal:
        return None, "Both 'url' and 'goal' are required."
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return None, "'url' must be an http(s) URL."
    if is_private_host(url):
        return None, "'url' points at a private or local address; refused."
    try:
        max_steps = int(payload.get("max_steps") or DEFAULT_MAX_STEPS)
    except (TypeError, ValueError):
        return None, "'max_steps' must be a number."
    max_steps = max(1, min(max_steps, ABSOLUTE_MAX_STEPS))
    credential = payload.get("credential")
    if credential is not None:
        if not isinstance(credential, dict):
            return None, "'credential' must be an object or null."
        username = str(credential.get("username") or "")
        secret = str(credential.get("secret") or "")
        if not username or not secret:
            return None, "'credential' needs both 'username' and 'secret'."
        credential = {"username": username, "secret": secret}
    return {"url": url, "goal": goal, "max_steps": max_steps, "credential": credential}, None


def token_ok(headers: dict, expected: str | None) -> bool:
    """Constant-time check of the shared-secret header(s)."""
    if not expected:
        return False
    for name in TOKEN_HEADERS:
        value = headers.get(name) or ""
        if name == "authorization" and value.lower().startswith("bearer "):
            value = value[7:]
        if value and hmac.compare_digest(value, expected):
            return True
    return False


# --------------------------------------------------------------------------
# Browser run (Playwright, async). Only reached after auth + validation.
# --------------------------------------------------------------------------


async def _page_links(page, base_url: str) -> list[dict]:
    """Visible anchors on the page: [{text, href}], same-document order."""
    try:
        raw = await page.evaluate(
            """() => Array.from(document.querySelectorAll('a[href]')).map(a => ({
                text: ((a.innerText || a.textContent || '').trim()).slice(0, 120),
                href: a.href
            })).filter(l => l.href.startsWith('http'))"""
        )
    except Exception:
        return []
    seen: set[str] = set()
    links: list[dict] = []
    for link in raw:
        href = link.get("href") or ""
        if href and href not in seen and same_host(href, base_url):
            seen.add(href)
            links.append({"text": link.get("text") or "", "href": href})
    return links


async def _page_text(page) -> str:
    try:
        return await page.evaluate("() => (document.body ? document.body.innerText : '') || ''")
    except Exception:
        return ""


async def _try_login(page, credential: dict) -> bool:
    """Fill the login form and activate ONLY the login control.

    The credential is typed into the page and nowhere else: never logged,
    never stored, never returned. Returns True if a password field was
    found and filled (whether or not the site accepted the login).
    """
    password = page.locator("input[type='password']").first
    try:
        if await password.count() == 0:
            return False
    except Exception:
        return False
    user_field = None
    for selector in (
        "input[type='email']",
        "input[name*='user' i]",
        "input[name*='email' i]",
        "input[id*='user' i]",
        "input[type='text']",
    ):
        candidate = page.locator(selector).first
        try:
            if await candidate.count() > 0 and await candidate.is_visible():
                user_field = candidate
                break
        except Exception:
            continue
    try:
        if user_field is not None:
            await user_field.fill(credential["username"])
        await password.fill(credential["secret"])
    except Exception:
        return False
    # Activate the login control only: a button whose label says log/sign in.
    try:
        buttons = page.locator("button, input[type='submit'], a[role='button']")
        count = min(await buttons.count(), 20)
        for i in range(count):
            el = buttons.nth(i)
            label = ""
            try:
                label = (await el.inner_text()) or (await el.get_attribute("value")) or ""
            except Exception:
                continue
            if is_login_label(label):
                await el.click()
                await page.wait_for_timeout(SETTLE_MS)
                return True
    except Exception:
        pass
    # Fallback: many login forms submit on Enter from the password field.
    try:
        await password.press("Enter")
        await page.wait_for_timeout(SETTLE_MS)
    except Exception:
        pass
    return True


async def _browse(clean: dict) -> dict:
    from playwright.async_api import async_playwright

    url, goal = clean["url"], clean["goal"]
    keywords = goal_keywords(goal)
    deadline = time.monotonic() + OVERALL_TIMEOUT_S
    visited: list[str] = []
    page_texts: list[tuple[str, str]] = []  # (url, text) in visit order
    logged_in = False

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
        context = await browser.new_context(accept_downloads=False)
        page = await context.new_page()
        page.on("download", lambda download: asyncio.ensure_future(download.cancel()))
        try:
            await page.goto(url, timeout=NAV_TIMEOUT_MS, wait_until="domcontentloaded")
            await page.wait_for_timeout(SETTLE_MS)

            if clean["credential"]:
                logged_in = await _try_login(page, clean["credential"])
                # The credential's job is done; drop our reference to it.
                clean["credential"] = None

            steps = 0
            while True:
                current = page.url
                if current not in visited:
                    visited.append(current)
                text = await _page_text(page)
                page_texts.append((current, text))

                satisfied = keyword_coverage(text, keywords) >= GOAL_KEYWORD_COVERAGE
                if satisfied or steps >= clean["max_steps"] or time.monotonic() > deadline:
                    break

                candidates = []
                for link in await _page_links(page, url):
                    if link["href"] in visited:
                        continue
                    score = link_relevance(link["text"], link["href"], keywords)
                    if score > 0:
                        candidates.append((score, link["href"]))
                if not candidates:
                    break
                candidates.sort(key=lambda item: -item[0])
                try:
                    await page.goto(
                        candidates[0][1], timeout=NAV_TIMEOUT_MS, wait_until="domcontentloaded"
                    )
                    await page.wait_for_timeout(SETTLE_MS)
                except Exception:
                    break
                steps += 1

            title = ""
            try:
                title = await page.title()
            except Exception:
                pass
            final_url = page.url
        finally:
            await browser.close()

    # Extraction: the page where the loop stopped carries the most relevant
    # text; earlier pages fill whatever room is left, in visit order.
    ordered = list(reversed(page_texts)) if page_texts else []
    combined_parts: list[str] = []
    for page_url, text in ordered:
        cleaned = re.sub(r"\n{3,}", "\n\n", (text or "").strip())
        if cleaned:
            combined_parts.append(f"--- {page_url} ---\n{cleaned}")
    extracted = cap_text("\n\n".join(combined_parts))

    found = keyword_coverage(extracted, keywords) >= GOAL_KEYWORD_COVERAGE
    summary_bits = [
        f"Visited {len(visited)} page(s) starting at {url}.",
        f"Ended at {final_url}" + (f" ('{title}')." if title else "."),
    ]
    if logged_in:
        summary_bits.append("Signed in with the provided credential before browsing.")
    summary_bits.append(
        "The final page covers the goal well." if found
        else "The goal's keywords were only partly covered by the pages reached."
    )
    return {
        "status": "done",
        "summary": " ".join(summary_bits),
        "extracted_text": extracted,
        "final_url": final_url,
        "title": title,
        "pages_visited": len(visited),
    }


# --------------------------------------------------------------------------
# Web endpoint (FastAPI via Modal ASGI). Auth first, always.
# --------------------------------------------------------------------------


@app.function(
    image=image,
    secrets=[modal.Secret.from_name(TOKEN_SECRET_NAME)],
    timeout=OVERALL_TIMEOUT_S + 60,
    cpu=1.0,
    memory=1024,
    scaledown_window=30,
)
@modal.asgi_app()
def web():
    api = FastAPI(title=APP_NAME)

    @api.post("/")
    async def run(request: Request):
        headers = {k.lower(): v for k, v in request.headers.items()}
        if not token_ok(headers, os.environ.get(TOKEN_ENV_VAR)):
            return JSONResponse({"status": "error", "summary": "Unauthorized."}, status_code=401)
        try:
            payload = await request.json()
        except Exception:
            return JSONResponse(
                {"status": "error", "summary": "Request body is not valid JSON."},
                status_code=400,
            )
        clean, error = validate_request(payload)
        if error:
            return JSONResponse({"status": "error", "summary": error}, status_code=400)
        try:
            result = await asyncio.wait_for(_browse(clean), timeout=OVERALL_TIMEOUT_S + 15)
        except asyncio.TimeoutError:
            return JSONResponse(
                {
                    "status": "error",
                    "summary": f"Browsing exceeded the {OVERALL_TIMEOUT_S}s limit and was stopped.",
                    "extracted_text": "",
                    "final_url": clean["url"],
                    "title": "",
                },
                status_code=200,
            )
        except Exception as exc:  # navigation failures land here; never leak internals
            return JSONResponse(
                {
                    "status": "error",
                    "summary": f"The browsing run failed: {type(exc).__name__}.",
                    "extracted_text": "",
                    "final_url": clean["url"],
                    "title": "",
                },
                status_code=200,
            )
        return JSONResponse(result)

    return api
