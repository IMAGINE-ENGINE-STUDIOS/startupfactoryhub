"""The two ComfyUI graphs the 3D engine runs. Plain data, no GPU needed.

- text_to_image: a description in, a picture of one object out (Z-Image).
- image_to_model: a picture in, a textured GLB out (TRELLIS.2). It follows
  ComfyUI's own TRELLIS.2 template, whose values repeat Microsoft's defaults.
"""

MODELS = {
    # folder/file: (Hugging Face repository, path in it, revision)
    "diffusion_models/trellis_2_int8_convrot.safetensors": ("Comfy-Org/TRELLIS.2", "diffusion_models/trellis_2_int8_convrot.safetensors", "430a9d09b2416687018c8fe8edced2ad4858a439"),
    "diffusion_models/trellis_2_bf16.safetensors": ("Comfy-Org/TRELLIS.2", "diffusion_models/trellis_2_bf16.safetensors", "430a9d09b2416687018c8fe8edced2ad4858a439"),
    "vae/trellis_2_shape_vae_bf16.safetensors": ("Comfy-Org/TRELLIS.2", "vae/trellis_2_shape_vae_bf16.safetensors", "430a9d09b2416687018c8fe8edced2ad4858a439"),
    "vae/trellis_2_texture_vae_bf16.safetensors": ("Comfy-Org/TRELLIS.2", "vae/trellis_2_texture_vae_bf16.safetensors", "430a9d09b2416687018c8fe8edced2ad4858a439"),
    "clip_vision/dino_v3_vit_l.safetensors": ("Comfy-Org/TRELLIS.2", "clip_vision/dino_v3_vit_l.safetensors", "430a9d09b2416687018c8fe8edced2ad4858a439"),
    "background_removal/birefnet.safetensors": ("Comfy-Org/BiRefNet", "background_removal/birefnet.safetensors", "884af709e9b795d89dafbf97f29c8d6a2386f5c6"),
    "diffusion_models/z_image_turbo_int8_convrot.safetensors": ("Comfy-Org/Z-Image-Turbo", "split_files/diffusion_models/z_image_turbo_int8_convrot.safetensors", "6fc90a3b1b653e935a0d175e260736de25b84df5"),
    "text_encoders/qwen_3_4b_fp8_mixed.safetensors": ("Comfy-Org/Z-Image-Turbo", "split_files/text_encoders/qwen_3_4b_fp8_mixed.safetensors", "6fc90a3b1b653e935a0d175e260736de25b84df5"),
    "vae/ae.safetensors": ("Comfy-Org/Z-Image-Turbo", "split_files/vae/ae.safetensors", "6fc90a3b1b653e935a0d175e260736de25b84df5"),
}

# shape: detail of the geometry. The same names live in the edge function.
TIERS = {
    "standard": {"shape": 1024, "faces": 100_000, "texture": 2048},
    "high": {"shape": 1536, "faces": 300_000, "texture": 4096},
}

FRAMING = (
    "A single object, the whole object in frame and centered, three-quarter view from slightly above, "
    "plain light gray background, soft even studio light, no text, no people around it. The object: "
)


def _node(kind, **inputs):
    return {"class_type": kind, "inputs": inputs}


def text_to_image(prompt: str, seed: int, prefix: str, size: int = 1024) -> dict:
    return {
        "model": _node("UNETLoader", unet_name="z_image_turbo_int8_convrot.safetensors", weight_dtype="default"),
        "clip": _node("CLIPLoader", clip_name="qwen_3_4b_fp8_mixed.safetensors", type="lumina2", device="default"),
        "vae": _node("VAELoader", vae_name="ae.safetensors"),
        "shift": _node("ModelSamplingAuraFlow", model=["model", 0], shift=3.0),
        "text": _node("CLIPTextEncode", clip=["clip", 0], text=FRAMING + prompt.strip()),
        "empty": _node("ConditioningZeroOut", conditioning=["text", 0]),
        "latent": _node("EmptySD3LatentImage", width=size, height=size, batch_size=1),
        "sample": _node("KSampler", model=["shift", 0], positive=["text", 0], negative=["empty", 0],
                        latent_image=["latent", 0], seed=seed, steps=8, cfg=1.0,
                        sampler_name="res_multistep", scheduler="simple", denoise=1.0),
        "decode": _node("VAEDecode", samples=["sample", 0], vae=["vae", 0]),
        "save": _node("SaveImage", images=["decode", 0], filename_prefix=prefix),
    }


def image_to_model(image: str, tier: str, seed: int, prefix: str, weights: str = "trellis_2_int8_convrot.safetensors") -> dict:
    t = TIERS[tier]

    def sample(model, stage, steps, cfg, scheduler):
        return _node("KSampler", model=[model, 0], positive=[stage, 0], negative=[stage, 1],
                     latent_image=[stage, 2], seed=seed, steps=steps, cfg=cfg,
                     sampler_name="euler", scheduler=scheduler, denoise=1.0)

    return {
        "model": _node("UNETLoader", unet_name=weights, weight_dtype="default"),
        "shape_vae": _node("VAELoader", vae_name="trellis_2_shape_vae_bf16.safetensors"),
        "tex_vae": _node("VAELoader", vae_name="trellis_2_texture_vae_bf16.safetensors"),
        "vision": _node("CLIPVisionLoader", clip_name="dino_v3_vit_l.safetensors"),
        "cutter": _node("LoadBackgroundRemovalModel", bg_removal_name="birefnet.safetensors"),
        # The picture: only the object, centered on black.
        "photo": _node("LoadImage", image=image),
        "mask": _node("RemoveBackground", bg_removal_model=["cutter", 0], image=["photo", 0]),
        "crop": _node("ImageCropToMask", images=["photo", 0], masks=["mask", 0], width=1024, height=1024,
                      pad_factor=1.0, grow_mask=0, background="#000000"),
        "cond": _node("Trellis2Conditioning", clip_vision_model=["vision", 0], image=["crop", 0]),
        # 1. Rough structure.
        "s_cfg": _node("CFGOverride", model=["model", 0], cfg=1.0, start_percent=0.667, end_percent=1.0),
        "s_rescale": _node("RescaleCFG", model=["s_cfg", 0], multiplier=0.7),
        "s_shift": _node("ModelSamplingSD3", model=["s_rescale", 0], shift=5.0),
        "s_latent": _node("EmptyTrellis2LatentStructure", batch_size=1),
        "s_sample": _node("KSampler", model=["s_shift", 0], positive=["cond", 0], negative=["cond", 1],
                          latent_image=["s_latent", 0], seed=seed, steps=12, cfg=7.5,
                          sampler_name="euler", scheduler="normal", denoise=1.0),
        "voxel": _node("VaeDecodeStructureTrellis2", samples=["s_sample", 0], vae=["shape_vae", 0], resolution="32"),
        # 2. Shape, first small and then in detail.
        "g_cfg": _node("CFGOverride", model=["model", 0], cfg=1.0, start_percent=0.769, end_percent=1.0),
        "g_rescale": _node("RescaleCFG", model=["g_cfg", 0], multiplier=0.5),
        "g_stage": _node("Trellis2ShapeStage", positive=["cond", 0], negative=["cond", 1], voxel=["voxel", 0]),
        "g_sample": sample("g_rescale", "g_stage", 12, 7.5, "normal"),
        "h_stage": _node("Trellis2UpsampleStage", positive=["g_stage", 0], negative=["g_stage", 1],
                         shape_latent=["g_sample", 0], vae=["shape_vae", 0], target_resolution=t["shape"]),
        "h_sample": sample("g_rescale", "h_stage", 12, 7.5, "simple"),
        "raw": _node("VaeDecodeShapeTrellis", samples=["h_sample", 0], vae=["shape_vae", 0]),
        # 3. Color and materials.
        "t_stage": _node("Trellis2TextureStage", positive=["h_stage", 0], negative=["h_stage", 1],
                         shape_latent=["h_sample", 0]),
        "t_sample": sample("model", "t_stage", 12, 1.0, "normal"),
        "colors": _node("VaeDecodeTextureTrellis", samples=["t_sample", 0], vae=["tex_vae", 0],
                        shape_subdivides=["raw", 1]),
        # 4. A clean mesh that opens anywhere, with its textures baked.
        "solid": _node("RemeshMesh", **{"mesh": ["raw", 0], "resolution": 768, "sign_mode": "solid",
                                        "sign_mode.fill": 20.0, "sign_mode.qef": False,
                                        "band": 1.0, "project_back": 0.0, "fix_poles": False, "smooth_iters": 20,
                                        "drop_small_components": 0.01, "precluster_max_verts": 20_000_000}),
        "light": _node("DecimateMesh", mesh=["solid", 0], target_face_count=t["faces"], placement_mode="midpoint"),
        "smooth": _node("MeshSmoothNormals", mesh=["light", 0], crease_angle=180.0),
        "unwrap": _node("UnwrapMesh", mesh=["smooth", 0], segmenter="pec", resolution=t["texture"], padding=1,
                        weld_distance=0.0002),
        "bake": _node("BakeTextureFromVoxel", mesh=["unwrap", 0], voxel_colors=["colors", 0],
                      texture_size=t["texture"], reference_mesh=["raw", 0]),
        "bumps": _node("BakeNormalMapFromMesh", low_poly=["unwrap", 0], high_poly=["solid", 0], resolution=2048,
                       cage_distance=0.05, ignore_backfaces=True),
        "paint": _node("ApplyTextureToMesh", mesh=["unwrap", 0], base_color=["bake", 0], metallic=["bake", 1],
                       roughness=["bake", 2], normal_map=["bumps", 0]),
        "finish": _node("MeshSmoothNormals", mesh=["paint", 0], crease_angle=180.0),
        "save": _node("SaveGLB", mesh=["finish", 0], filename_prefix=prefix),
    }
