"""SFH video engine: text in, a real AI video out, on Modal.

Wan 2.2 T2V-A14B (Apache 2.0) with the 4-step distilled weights of lightx2v
(Apache 2.0). It scales to zero: no videos, no GPU, no cost.

  start    web endpoint; checks the key, queues the job, answers at once
  Video    the GPU class; makes the video, uploads it to the signed address
           it was given and tells the `generate-video` Supabase function
  prepare  run once: merges the 4-step weights and saves the model, at half
           its size, to a Volume

Deploy and contract: README.md in this folder.
"""

import os
import subprocess
import time

import modal

BASE = ("Wan-AI/Wan2.2-T2V-A14B-Diffusers", "5be7df9619b54f4e2667b2755bc6a756675b5cd7")
FAST = ("lightx2v/Wan2.2-Distill-Loras", "57adea585d1d21085e2dfc91ce3c7b646cdd9345")
FAST_FILES = {
    "transformer": "wan2.2_t2v_A14b_high_noise_lora_rank64_lightx2v_4step_1217.safetensors",
    "transformer_2": "wan2.2_t2v_A14b_low_noise_lora_rank64_lightx2v_4step_1217.safetensors",
}
MODEL_DIR = "/models/wan22-t2v-4step-v1"

FPS = 16
FRAMES = 81  # five seconds, the length the model was trained on
# What the 4-step weights were trained on: timesteps 1000, 750, 500 and 250,
# moved by shift 5. The model's first half (>= 875) takes two of them.
STEPS = [1.0, 0.75, 0.5, 0.25]
SHIFT = 5.0
SIZES = {
    ("480p", "landscape"): (832, 480),
    ("480p", "portrait"): (480, 832),
    ("480p", "square"): (624, 624),
    ("720p", "landscape"): (1280, 720),
    ("720p", "portrait"): (720, 1280),
    ("720p", "square"): (960, 960),
}

app = modal.App("sfh-video-engine")
models = modal.Volume.from_name("sfh-video-models", create_if_missing=True)
secret = modal.Secret.from_name("sfh-video-engine", required_keys=["VIDEO_ENGINE_KEY", "VIDEO_CALLBACK_URL"])
gpu_image = modal.Image.debian_slim(python_version="3.12").uv_pip_install(
    "torch==2.16.0",
    "diffusers==0.44.0",
    "transformers==5.27.1",
    "peft==0.22.0",
    "accelerate==1.16.0",
    "ftfy==6.3.1",
    "sentencepiece==0.2.3",
    "imageio-ffmpeg==0.8.2",
    "requests",
)
web_image = modal.Image.debian_slim(python_version="3.12").uv_pip_install("fastapi[standard]==0.170.8")


def scheduler():
    """The Euler scheduler with the four steps the fast weights expect."""
    from diffusers import FlowMatchEulerDiscreteScheduler

    class FourSteps(FlowMatchEulerDiscreteScheduler):
        def set_timesteps(self, num_inference_steps=None, device=None, **_):
            super().set_timesteps(sigmas=STEPS, device=device)

    return FourSteps(shift=SHIFT)


def merge_fast_weights(pipe, folder):
    """Adds the 4-step weights to both halves of the model, for good."""
    for part, name in FAST_FILES.items():
        pipe.load_lora_weights(
            folder, weight_name=name, adapter_name=part, load_into_transformer_2=part == "transformer_2",
        )
        getattr(pipe, part).fuse_lora(adapter_names=[part])
        getattr(pipe, part).unload_lora()


def write_mp4(frames, path):
    """Frames (float, 0 to 1) as an MP4 that starts playing while it loads."""
    import imageio_ffmpeg

    data = (frames * 255).round().clip(0, 255).astype("uint8")
    _, height, width, _ = data.shape
    subprocess.run(
        [
            imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error",
            "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{width}x{height}", "-r", str(FPS), "-i", "-",
            "-c:v", "libx264", "-preset", "fast", "-crf", "17", "-pix_fmt", "yuv420p",
            "-metadata", "comment=AI-generated video", "-movflags", "+faststart", path,
        ],
        input=data.tobytes(), check=True,
    )


@app.function(image=gpu_image, volumes={"/models": models}, cpu=8, memory=140 * 1024, timeout=3 * 3600)
def prepare():
    if os.path.exists(f"{MODEL_DIR}/READY"):
        return "already prepared"
    import torch
    from diffusers import WanPipeline
    from huggingface_hub import snapshot_download

    base = snapshot_download(BASE[0], revision=BASE[1], ignore_patterns=["assets/*"])
    fast = snapshot_download(FAST[0], revision=FAST[1], allow_patterns=list(FAST_FILES.values()))
    pipe = WanPipeline.from_pretrained(base, dtype=torch.bfloat16)
    merge_fast_weights(pipe, fast)
    pipe.save_pretrained(MODEL_DIR)
    open(f"{MODEL_DIR}/READY", "w").close()
    models.commit()
    return "prepared"


@app.cls(
    image=gpu_image,
    gpu="RTX-PRO-6000",  # 96 GB: both halves of the model stay loaded
    cpu=4,
    memory=32 * 1024,
    volumes={"/models": models},
    secrets=[secret],
    timeout=15 * 60,
    scaledown_window=20,  # an idle GPU costs the same as a busy one
    max_containers=2,  # the most this can ever spend at once
)
class Video:
    @modal.enter()
    def load(self):
        import torch
        from diffusers import AutoencoderKLWan, WanPipeline

        started = time.time()
        vae = AutoencoderKLWan.from_pretrained(MODEL_DIR, subfolder="vae", dtype=torch.float32)
        self.pipe = WanPipeline.from_pretrained(
            MODEL_DIR, vae=vae, scheduler=scheduler(), dtype=torch.bfloat16, device_map="cuda",
        )
        self.pipe.vae.to("cuda")  # device_map leaves a part that is handed over where it was
        print("devices", {k: str(getattr(v, "device", "")) for k, v in self.pipe.components.items()})
        self.load_seconds = round(time.time() - started, 1)

    @modal.method()
    def make(self, job):
        import requests

        started = time.time()
        report = {"action": "complete", "userId": job["userId"], "jobId": job["jobId"]}
        try:
            path = f"/tmp/{job['jobId']}.mp4"
            frames = self.frames(job)
            print("frames after", round(time.time() - started, 1))
            write_mp4(frames, path)
            print("mp4 after", round(time.time() - started, 1))
            with open(path, "rb") as video:
                requests.put(
                    job["uploadUrl"], data=video, headers={"Content-Type": "video/mp4"}, timeout=120,
                ).raise_for_status()
            os.remove(path)
        except Exception as error:  # the member gets the credits back
            print("video failed:", repr(error))
            report["action"] = "fail"
        report["seconds"] = round(time.time() - started, 1)
        report["loadSeconds"], self.load_seconds = self.load_seconds, 0
        print(report)
        for wait in (0, 3, 10):
            time.sleep(wait)
            answer = requests.post(
                os.environ["VIDEO_CALLBACK_URL"], json=report, timeout=30,
                headers={"x-engine-key": os.environ["VIDEO_ENGINE_KEY"]},
            )
            if answer.ok:
                return
        answer.raise_for_status()

    def frames(self, job):
        import torch

        width, height = SIZES[(job["quality"], job["format"])]
        return self.pipe(
            prompt=job["prompt"],
            width=width,
            height=height,
            num_frames=FRAMES,
            num_inference_steps=len(STEPS),
            guidance_scale=1.0,
            generator=torch.Generator("cuda").manual_seed(int(job["seed"])),
        ).frames[0]


@app.function(image=web_image, secrets=[secret], max_containers=2)
@modal.asgi_app()
def start():
    import hmac

    from fastapi import FastAPI, Header, HTTPException

    web = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @web.post("/")
    async def queue(job: dict, x_engine_key: str = Header("")):
        if not hmac.compare_digest(x_engine_key.encode(), os.environ["VIDEO_ENGINE_KEY"].encode()):
            raise HTTPException(401, "Bad key")
        needed = ("userId", "jobId", "prompt", "uploadUrl", "seed")
        if (job.get("quality"), job.get("format")) not in SIZES or any(not job.get(k) for k in needed):
            raise HTTPException(400, "Bad job")
        await Video().make.spawn.aio(job)
        return {"ok": True}

    return web
