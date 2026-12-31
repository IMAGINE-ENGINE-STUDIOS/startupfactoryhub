# SFH video engine

The model behind the Video Maker: a description in, a real five-second video
out. It runs on [Modal](https://modal.com) and shuts down when nobody uses it,
so it costs nothing between videos.

- **Model:** Wan 2.2 T2V-A14B with the 4-step weights of lightx2v. Both are
  Apache 2.0, so members may use their videos commercially.
- **Why not another one** (checked 2026-12-30): LTX-2.5 may not be used in
  products that compete with its maker's; SANA-Video 2.5 needs parts of LTX-2.5
  and of MiniMax H3 (not licensed for the US or the EU); HunyuanVideo 1.5
  excludes the EU, the UK and South Korea; Kandinsky 6 is made by Sber, a bank
  under US sanctions.
- **Output:** 81 frames at 16 per second, H.264 MP4, no sound.

## How a video is made

1. The member asks in `src/components/video/AiVideo.tsx`.
2. `supabase/functions/generate-video` charges the credits, has the idea
   checked and written as a full prompt, and posts the job to `start`.
3. `start` checks the key and queues it; `Video.make` makes the video, uploads
   it to the signed address in the job and posts `complete` (or `fail`) back.
4. The function marks the job done, or gives the credits back. A job with no
   answer in 25 minutes is given back too, the next time the member looks.

## Cost

GPU, CPU and memory are $0.001066 a second. Prices in credits come from
`BILLED_SECONDS` in `rules.ts`: measured 2026-12-31. Each job
stores the seconds it really took (`seconds`, `loadSeconds`), so correct them there. `max_containers=2` caps
spending at about $7.70 an hour however many members ask.

## Deploy

`.github/workflows/deploy-video-engine.yml` does everything. It needs the
repository secrets `MODAL_TOKEN_ID` and `MODAL_TOKEN_SECRET`.
