# generate-3d-model

Words or one photo in, a textured GLB out. Open source models on our own
Modal engine; nothing runs, or costs, between jobs.

## Pieces
- **Panel** (`src/components/Modeler3D.tsx`): asks, follows the job, shows
  the model and the member's earlier ones.
- **Function** (this folder): sign-in, credits, jobs. `jobs.ts` holds the
  rules and is tested by `jobs.test.mjs`.
- **Engine** (`modal/model3d`): ComfyUI with TRELLIS.2 (Microsoft, MIT),
  BiRefNet (MIT) to cut the object out, and Z-Image Turbo (Apache 2.0) to
  draw a description first. DINOv3, which TRELLIS.2 uses to see the picture,
  has Meta's own license, which allows commercial use.
- **Deploy**: `.github/workflows/deploy-model3d-engine.yml` publishes engine
  and function together and makes up the key they share
  (`MODEL3D_ENGINE_KEY`, `MODEL3D_ENGINE_URL`).

Job state is JSON in the `studio-published` bucket under `models-3d/`:
`jobs/<id>.json`, and `users/<member>/<id>.json` as the index of one's own.

## Member actions (Authorization: Bearer <session>)
- `status` → `{ online, prices }`.
- `create` `{ prompt | imageDataUrl, tier }` → charges, starts the engine and
  returns the job with the `credits` left. 402 `limit_reached`, 503
  `engine_offline` (never charged).
- `poll` `{ jobId }` → `{ jobId, status, tier, prompt, imageUrl, modelUrl, createdAt }`;
  status: queued, drawing, modeling, saving, done, failed.
- `list` `{ offset? }` → `{ models, next }`, the member's own models, newest first,
  24 at a time; `next` is the offset of the following ones, or null. Failed jobs
  stay in it for a day.

A failed job gives its credits back once. So does one that stays silent for
25 minutes, as soon as somebody looks at it.

## Engine messages (header `x-engine-key`)
`progress` `{ jobId, step }`, `complete` `{ jobId, seconds }`,
`fail` `{ jobId, error, seconds }`. A finished job ignores all of them.
`seconds` is kept in the job to compare our cost with the price.

## Prices
`TIERS` in `jobs.ts`: standard 5 credits, high 10 (the founder's 2026-11-12
prices). The rule is 3 times our cost: check it with the first real `seconds`.
