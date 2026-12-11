#!/usr/bin/env python3
r"""
build_transparent_layers.py
Converts all 14 fine-split Live2D character layers (9 brand-new Google Flow Nano Banana 3 splits
+ 5 retained original layers) from #00FF00 green screen into razor-clean, zero-green-spill,
pre-transparent RGBA PNGs directly inside D:\Gemini\neko-live2d-studio\layers\.
"""

import os
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent
LAYERS_DIR = ROOT / "layers"
DOWNLOADS_DIR = Path(
    r"C:\Users\Lenovo\.gemini\antigravity\brain\d5c41548-1d2e-4ede-b1dd-182beda5de61\browser_sandbox\downloads"
)

# Exact 14-layer bottom-to-top Z-order manifest
TARGET_LAYERS = [
    ("00_back_hair.png", LAYERS_DIR / "00_back_hair.png"),
    ("01_cat_tail.png", DOWNLOADS_DIR / "Editing_image_to_keep_white_12ad2499.jpg"),
    ("02_torso_legs.png", DOWNLOADS_DIR / "Image_editing_instructions_for_c__070d1ab6.jpg"),
    ("03_skirt.png", DOWNLOADS_DIR / "Generating_pleated_skirt_and_rib__f4f94bbe.jpg"),
    ("04_arms.png", DOWNLOADS_DIR / "Isolating_arms_and_sleeves_516d23e9.jpg"),
    ("05_cat_ears.png", DOWNLOADS_DIR / "Generating_white_pink_cat_ears_3d1a1cb0.jpg"),
    ("06_face.png", DOWNLOADS_DIR / "Editing_anime_face_image_622dc14d.jpg"),
    ("07_eyes.png", LAYERS_DIR / "03_eyes.png"),
    ("08_pupils.png", LAYERS_DIR / "04_pupils.png"),
    ("09_brows_mouth.png", LAYERS_DIR / "05_brows_mouth.png"),
    ("10_mouth_open.png", DOWNLOADS_DIR / "Drawing_open_anime_mouth_fb96fab6.jpg"),
    ("11_side_hair.png", DOWNLOADS_DIR / "Editing_image_hair_and_background_52e0bb2d.jpg"),
    ("12_front_bangs.png", DOWNLOADS_DIR / "Editing_hair_style_and_background_3f7bfeb4.jpg"),
    ("13_accessories.png", LAYERS_DIR / "07_accessories.png"),
]

OLD_FILES_TO_CLEAN = [
    "01_body.png",
    "02_face.png",
    "03_eyes.png",
    "04_pupils.png",
    "05_brows_mouth.png",
    "06_front_hair.png",
    "07_accessories.png",
]


def is_already_transparent(img: Image.Image) -> bool:
    if img.mode != "RGBA":
        return False
    w, h = img.size
    corners = [
        img.getpixel((0, 0))[3],
        img.getpixel((w - 1, 0))[3],
        img.getpixel((0, h - 1))[3],
        img.getpixel((w - 1, h - 1))[3],
    ]
    return all(a < 16 for a in corners)


def chroma_key_studio(img: Image.Image, key_low=0.07, key_high=0.66, despill=1.0, edge_radius=3) -> Image.Image:
    if is_already_transparent(img):
        return img.resize((2048, 2048), Image.LANCZOS) if img.size != (2048, 2048) else img

    if img.size != (2048, 2048):
        img = img.resize((2048, 2048), Image.LANCZOS)

    arr = np.array(img.convert("RGB"), dtype=np.float32) / 255.0
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    max_rb = np.maximum(r, b)
    spill_max = np.maximum(0.0, g - max_rb)
    rel_green = np.where((g > 0.08) & (g > max_rb), (g - max_rb) / (g + 0.24), 0.0)
    score = np.maximum(spill_max, rel_green * 0.72)

    t = np.clip((key_high - score) / max(0.02, key_high - key_low), 0.0, 1.0)
    alpha = t * t * (3.0 - 2.0 * t)
    alpha = np.where(alpha < 0.02, 0.0, alpha)

    # 3px morphological edge-band dilation to catch JPEG 4:2:0 green chroma bleed
    edge = (alpha < 0.96).astype(np.uint8)
    for _ in range(edge_radius):
        p = np.pad(edge, 1, mode="edge")
        edge = np.maximum.reduce([
            p[0:-2, 1:-1], p[2:, 1:-1], p[1:-1, 0:-2], p[1:-1, 2:],
            p[0:-2, 0:-2], p[0:-2, 2:], p[2:, 0:-2], p[2:, 2:], edge
        ])

    # Optical unmixing on semi-transparent edge pixels
    safe_a = np.maximum(alpha, 0.22)
    ru = np.clip(r / safe_a, 0.0, 1.0)
    bu = np.clip(b / safe_a, 0.0, 1.0)
    gu = np.clip((g - (1.0 - alpha)) / safe_a, 0.0, 1.0)
    semi = np.clip((0.96 - alpha) / 0.48, 0.0, 1.0)

    out_r = r + (ru - r) * semi
    out_g = g + (gu - g) * semi
    out_b = b + (bu - b) * semi

    # Balanced zero-magenta studio despill
    g_limit = 0.50 * out_r + 0.50 * out_b
    excess = np.maximum(0.0, out_g - g_limit)
    is_green_dom = (out_g > np.maximum(out_r, out_b)).astype(np.float32)
    w_despill = np.clip(np.maximum(edge.astype(np.float32) * despill, is_green_dom), 0.0, 1.0)

    out_g = out_g - excess * w_despill
    lift = np.where(alpha > 0.2, excess * w_despill * 0.07, 0.0)
    out_r = np.clip(out_r + lift, 0.0, 1.0)
    out_g = np.clip(out_g + lift, 0.0, 1.0)
    out_b = np.clip(out_b + lift, 0.0, 1.0)

    # Zero RGB on completely transparent pixels for ultra-small PNG compression!
    zero_mask = alpha <= 0.0
    out_r[zero_mask] = 0.0
    out_g[zero_mask] = 0.0
    out_b[zero_mask] = 0.0

    rgba = np.stack([out_r, out_g, out_b, alpha], axis=-1)
    return Image.fromarray((np.clip(rgba, 0.0, 1.0) * 255.0).round().astype(np.uint8), "RGBA")


def build_all() -> bool:
    LAYERS_DIR.mkdir(parents=True, exist_ok=True)

    # Already upgraded?
    if (LAYERS_DIR / "13_accessories.png").exists() and (LAYERS_DIR / "02_torso_legs.png").exists():
        sample = Image.open(LAYERS_DIR / "02_torso_legs.png")
        if is_already_transparent(sample):
            print("[Layers] 14 层精细透明 RGBA 图层已就绪，无需重复处理。")
            return True

    # Verify all sources exist before touching existing layers/
    loaded = []
    for dst_name, src_path in TARGET_LAYERS:
        # Handle fallback if already renamed in a partial run
        if not src_path.exists() and (LAYERS_DIR / dst_name).exists():
            src_path = LAYERS_DIR / dst_name
        if not src_path.exists():
            print(f"[Error] 找不到源图层: {src_path}")
            return False
        loaded.append((dst_name, Image.open(src_path).copy()))

    print("=" * 60)
    print("  正在批量去绿幕背景并导出 14 层透明 RGBA PNG...")
    print("=" * 60)

    total_kb = 0
    for idx, (dst_name, img) in enumerate(loaded, 1):
        rgba = chroma_key_studio(img)
        dst_path = LAYERS_DIR / dst_name
        rgba.save(dst_path, "PNG", optimize=True)
        kb = dst_path.stat().st_size // 1024
        total_kb += kb
        print(f"  [{idx:02d}/14] {dst_name:<22s} -> {rgba.size[0]}x{rgba.size[1]} RGBA ({kb} KB)")

    # Remove obsolete old 8-layer filenames (keeping new 00..13 cleanly)
    new_names = {name for name, _ in TARGET_LAYERS}
    for old_name in OLD_FILES_TO_CLEAN:
        if old_name not in new_names:
            old_path = LAYERS_DIR / old_name
            if old_path.exists():
                old_path.unlink()
                print(f"  [清理旧合并层] 已移除 {old_name}")

    # Remove unused legacy Canvas 2D renderer if still present
    legacy_renderer = ROOT / "js" / "renderer.js"
    if legacy_renderer.exists():
        legacy_renderer.unlink()
        print("  [清理旧文件] 已移除未使用的 js/renderer.js")

    print("-" * 60)
    print(f"  全部完成！14 层透明 PNG 总体积: {total_kb / 1024:.2f} MB")
    print("=" * 60)
    return True


if __name__ == "__main__":
    build_all()
