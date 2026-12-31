"""The 3D Modeler's engine: open source models on Modal, paid by the second.

A request from the site's generate-3d-model function starts a job; a GPU
machine wakes up, runs ComfyUI with TRELLIS.2 (and Z-Image when the job starts
from a description), uploads the result to the address it was given, tells the
site, and goes back to sleep a minute later. Nothing runs, or costs, between
jobs.

Deploy: .github/workflows/deploy-model3d-engine.yml
"""

import json
import os
import secrets
import subprocess
import time
import urllib.error
import urllib.request
from pathlib import Path

import modal

from workflow import MODELS, TIERS, image_to_model, text_to_image

COMFY_VERSION = "v0.50.0"
COMFY = "/root/ComfyUI"
MODEL_DIR = "/models"
PORT = 8188
JOB_SECONDS = 15 * 60  # the function gives a job up for lost a little later


def download_models():
    import shutil

    from huggingface_hub import hf_hub_download

    for target, (repo, path, revision) in MODELS.items():
        got = hf_hub_download(repo, path, revision=revision, local_dir="/tmp/hf")
        dest = Path(MODEL_DIR) / target
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(got, dest)


gpu_image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("git", "libgl1", "libegl1", "libglib2.0-0")
    .pip_install("torch==2.16.0", "torchvision==0.29.2", "huggingface_hub")
    .run_commands(
        f"git clone --depth 1 --branch {COMFY_VERSION} https://github.com/comfyanonymous/ComfyUI {COMFY}",
        f"pip install -r {COMFY}/requirements.txt",
    )
    .add_local_python_source("workflow", copy=True)
    .run_function(download_models, timeout=60 * 60)
)
web_image = modal.Image.debian_slim(python_version="3.12").pip_install("fastapi==0.115.6").add_local_python_source("workflow")

app = modal.App("sfh-model3d")
key = modal.Secret.from_name("sfh-model3d-key")  # MODEL3D_ENGINE_KEY


def send(url: str, data: bytes, headers: dict, method: str = "POST", tries: int = 4):
    for attempt in range(tries):
        try:
            request = urllib.request.Request(url, data=data, headers=headers, method=method)
            with urllib.request.urlopen(request, timeout=120) as answer:
                return answer.read()
        except urllib.error.HTTPError as error:
            if error.code < 500 or attempt == tries - 1:
                raise RuntimeError(f"{method} answered {error.code}: {error.read()[:200]!r}") from None
        except OSError:
            if attempt == tries - 1:
                raise
        time.sleep(2 ** attempt)


@app.cls(
    image=gpu_image,
    gpu="L40S",
    cpu=4.0,
    memory=32768,
    secrets=[key],
    timeout=JOB_SECONDS,
    startup_timeout=300,
    scaledown_window=60,
    max_containers=2,
)
class Engine:
    @modal.enter()
    def start(self):
        paths = {"sfh": {"base_path": MODEL_DIR, **{f.split("/")[0]: f.split("/")[0] for f in MODELS}}}
        Path("/tmp/paths.yaml").write_text(json.dumps(paths))  # JSON is YAML
        self.comfy = subprocess.Popen(
            ["python", "main.py", "--listen", "127.0.0.1", "--port", str(PORT), "--disable-metadata",
             "--extra-model-paths-config", "/tmp/paths.yaml"],
            cwd=COMFY,
        )
        for _ in range(240):
            if self.comfy.poll() is not None:
                raise RuntimeError("ComfyUI did not start")
            try:
                self.api("/system_stats")
                return
            except OSError:
                time.sleep(1)
        raise RuntimeError("ComfyUI took too long to start")

    def api(self, path: str, body: dict | None = None) -> dict:
        request = urllib.request.Request(
            f"http://127.0.0.1:{PORT}{path}",
            data=json.dumps(body).encode() if body is not None else None,
            headers={"Content-Type": "application/json"},
        )
        with urllib.request.urlopen(request, timeout=30) as answer:
            return json.load(answer)

    def run_graph(self, graph: dict, deadline: float) -> Path:
        """Runs one graph and returns the file its "save" node wrote."""
        try:
            prompt_id = self.api("/prompt", {"prompt": graph})["prompt_id"]
        except urllib.error.HTTPError as error:
            raise RuntimeError(f"The graph was refused: {error.read()[:500]!r}") from None
        while time.time() < deadline:
            time.sleep(0.5)
            if self.comfy.poll() is not None:
                raise RuntimeError("ComfyUI stopped")
            done = self.api(f"/history/{prompt_id}").get(prompt_id)
            if not done:
                continue
            if done["status"]["status_str"] != "success":
                raise RuntimeError(f"The graph failed: {json.dumps(done['status'])[-500:]}")
            for files in done["outputs"]["save"].values():
                for f in files:
                    if isinstance(f, dict) and f.get("filename"):
                        return Path(COMFY, "output", f["subfolder"], f["filename"])
            raise RuntimeError("The graph wrote no file")
        self.api("/interrupt", {})
        raise RuntimeError("The job took too long")

    @modal.method()
    def generate(self, job: dict):
        started = time.time()
        name = job["id"]

        def tell(action: str, **more):
            send(job["callback"], json.dumps({"action": action, "jobId": name, **more}).encode(),
                 {"Content-Type": "application/json", "x-engine-key": os.environ["MODEL3D_ENGINE_KEY"]})

        def deliver_drawing(png: bytes):
            send(job["imageUploadUrl"], png, {"Content-Type": "image/png"}, method="PUT")

        try:
            photo = None
            if not job.get("prompt"):
                with urllib.request.urlopen(job["imageUrl"], timeout=60) as answer:
                    photo = answer.read()
            glb = self.build(name, job["tier"], job.get("prompt"), photo, lambda step: tell("progress", step=step), deliver_drawing)
            tell("progress", step="saving")
            send(job["modelUploadUrl"], glb, {"Content-Type": "model/gltf-binary"}, method="PUT")
            tell("complete", seconds=round(time.time() - started))
        except Exception as error:
            print(f"job {name} failed: {error}")
            tell("fail", error=str(error)[:300], seconds=round(time.time() - started))

    def build(self, name: str, tier: str, prompt: str | None, photo: bytes | None, step, drawing) -> bytes:
        """Words or a photo in, the GLB out. `step` hears what is going on and
        `drawing` gets the picture made from the words."""
        deadline = time.time() + JOB_SECONDS - 60
        seed = secrets.randbelow(2**32)
        source = Path(COMFY, "input", f"{name}.png")
        made = [source]
        try:
            if prompt:
                step("drawing")
                drawn = self.run_graph(text_to_image(prompt, seed, f"{name}-photo"), deadline)
                made.append(drawn)
                photo = drawn.read_bytes()
                drawing(photo)
            source.write_bytes(photo)
            step("modeling")
            glb = self.run_graph(image_to_model(source.name, tier, seed, name), deadline)
            made.append(glb)
            return glb.read_bytes()
        finally:
            for f in made:
                f.unlink(missing_ok=True)

    @modal.method()
    def compare(self, name: str, prompt: str) -> dict:
        """Temporary: why do some colors come out too dark?"""
        import io
        import struct

        import numpy as np
        from PIL import Image

        def light(im):
            a = np.asarray(im.convert("RGB").resize((512, 512), 0)) / 255
            return a, a @ [.2126, .7152, .0722]

        deadline = time.time() + JOB_SECONDS - 60
        files = {"png": self.run_graph(text_to_image(prompt, 7, f"{name}-photo"), deadline).read_bytes()}
        Path(COMFY, "input", f"{name}.png").write_bytes(files["png"])
        a, l = light(Image.open(io.BytesIO(files["png"])))
        seen = (a.max(2) - a.min(2) > .08) | (l < .45)
        print("COMPARE", name, "picture", np.percentile(l[seen], [5, 25, 50, 75, 95]).round(2))
        for weights in ["trellis_2_int8_convrot", "trellis_2_bf16"]:
            for seed in [1, 2]:
                began = time.time()
                glb = self.run_graph(image_to_model(f"{name}.png", "standard", seed, name, weights + ".safetensors"), deadline).read_bytes()
                files[f"{weights}-{seed}.glb"] = glb
                n = struct.unpack("<I", glb[12:16])[0]
                j = json.loads(glb[20:20 + n])
                view = j["bufferViews"][j["images"][0]["bufferView"]]
                at = 28 + n + view.get("byteOffset", 0)
                _, l = light(Image.open(io.BytesIO(glb[at:at + view["byteLength"]])))
                print("COMPARE", name, weights, seed, np.percentile(l, [5, 25, 50, 75, 95]).round(2), round(time.time() - began), "s")
        return files

    @modal.method()
    def trial(self, name: str, prompt: str, tier: str) -> dict:
        """One model for whoever is testing the engine, without the site."""
        import torch

        times, pictures, clock = {}, [], [time.time(), None]

        def step(now):
            if clock[1]:
                times[clock[1]] = round(time.time() - clock[0], 1)
            clock[:] = [time.time(), now]

        glb = self.build(name, tier, prompt, None, step, pictures.append)
        step(None)
        return {"glb": glb, "png": pictures[0], "seconds": times, "gpu": torch.cuda.get_device_name(0)}


@app.function(image=web_image, secrets=[key], cpu=0.25, memory=256, scaledown_window=30)
@modal.asgi_app()
def web():
    import hmac

    from fastapi import FastAPI, Header, HTTPException

    api = FastAPI(docs_url=None, openapi_url=None)

    @api.post("/jobs")
    def start(job: dict, authorization: str = Header("")):
        if not hmac.compare_digest(authorization.encode(), f"Bearer {os.environ['MODEL3D_ENGINE_KEY']}".encode()):
            raise HTTPException(401)
        needed = ["id", "callback", "modelUploadUrl", "imageUploadUrl" if job.get("prompt") else "imageUrl"]
        if job.get("tier") not in TIERS or not all(isinstance(job.get(n), str) and job[n] for n in needed):
            raise HTTPException(400, "Incomplete job")
        Engine().generate.spawn(job)
        return {"ok": True}

    return api


@app.local_entrypoint()
def trial(out: str = "trial"):
    """`modal run app.py` makes two real models and saves them in `out`."""
    Path(out).mkdir(exist_ok=True)
    engine = Engine()
    for name, tier, prompt in [
        ("robot", "standard", "a six-wheeled delivery robot with an emerald green body and gold details"),
        ("satelite", "high", "un satélite compacto con los paneles solares desplegados"),
    ]:
        started = time.time()
        made = engine.trial.remote(name, prompt, tier)
        Path(out, f"{name}.glb").write_bytes(made["glb"])
        Path(out, f"{name}.png").write_bytes(made["png"])
        total = round(time.time() - started)
        print(f"TRIAL {name} {tier}: {len(made['glb']) / 1e6:.1f} MB, {made['seconds']}, {total}s in all, {made['gpu']}")


@app.local_entrypoint()
def compare(out: str = "trial"):
    Path(out).mkdir(exist_ok=True)
    for name, prompt in [("robot", "a six-wheeled delivery robot with an emerald green body and gold details"),
                         ("stove", "a modular electric camping stove, red enamel body with steel plates"),
                         ("bottle", "a perfume bottle shaped like a crystal, pale blue with a gold cap")]:
        for file, data in Engine().compare.remote(name, prompt).items():
            Path(out, f"{name}-{file}" if "." in file else f"{name}.{file}").write_bytes(data)
