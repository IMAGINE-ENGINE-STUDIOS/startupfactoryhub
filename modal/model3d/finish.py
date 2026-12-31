"""The last touch on a GLB: its colors as bright as the picture's, and lighter
textures. TRELLIS.2 reads some colors, above all deep greens and blacks, as
far darker than they look, so a model could come out almost black.
"""

import io
import json
import struct

import numpy as np
from PIL import Image

LIGHT = np.array([.2126, .7152, .0722], dtype=np.float32)


def lift(texture: np.ndarray, picture: np.ndarray) -> np.ndarray:
    """`texture` and `picture` (the object cut out on black) are RGB in 0..1.
    Raises the dark tones of the texture until its middle ones are as light as
    the picture's; light tones stay, and nothing is ever darkened."""
    seen = (picture @ LIGHT)[picture.max(-1) > .03]
    # The filled part of the texture: its empty gutters are pure black.
    painted = (texture @ LIGHT)[texture.max(-1) > 0]
    if seen.size < 100 or painted.size < 100:
        return texture
    # The picture has highlights and shadows a texture must not have: aim a bit lower.
    want, have = np.median(seen) * .85, max(np.median(painted), .01)
    if have >= want:
        return texture
    power = max(np.log(want) / np.log(have), .4)
    # Channel by channel, like a gamma, which is what brings the picture's hue
    # back; fading out toward the light tones, which are right already.
    dark = (1 - np.clip(texture @ LIGHT, 0, 1))[..., None] ** 2
    return texture + (texture ** power - texture) * dark


def finish(glb: bytes, cutout: bytes) -> bytes:
    size = struct.unpack("<I", glb[12:16])[0]
    doc, body = json.loads(glb[20:20 + size]), glb[28 + size:]
    views = [body[v.get("byteOffset", 0):][:v["byteLength"]] for v in doc["bufferViews"]]
    material = doc["materials"][0]["pbrMetallicRoughness"]

    def picture_of(slot):
        image = doc["images"][doc["textures"][material[slot]["index"]]["source"]]
        return image, Image.open(io.BytesIO(views[image["bufferView"]])).convert("RGB")

    def store(image, picture):
        out = io.BytesIO()
        picture.save(out, "JPEG", quality=93, subsampling=0)
        image["mimeType"], views[image["bufferView"]] = "image/jpeg", out.getvalue()

    image, texture = picture_of("baseColorTexture")
    seen = np.asarray(Image.open(io.BytesIO(cutout)).convert("RGB"), dtype=np.float32) / 255
    lifted = lift(np.asarray(texture, dtype=np.float32) / 255, seen)
    store(image, Image.fromarray((lifted * 255).round().astype(np.uint8)))
    store(*picture_of("metallicRoughnessTexture"))

    packed = b""
    for view, data in zip(doc["bufferViews"], views):
        view["byteOffset"], view["byteLength"] = len(packed), len(data)
        packed += data + b"\0" * (-len(data) % 4)
    doc["buffers"][0]["byteLength"] = len(packed)
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    return (struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(packed))
            + struct.pack("<I4s", len(text), b"JSON") + text
            + struct.pack("<I4s", len(packed), b"BIN\0") + packed)
