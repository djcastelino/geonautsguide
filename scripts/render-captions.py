#!/usr/bin/env python3
"""Render transparent RGBA editorial overlay PNGs (title, captions, brand watermark) for Geonauts Guide explainers."""
import json
import os
import sys
import textwrap
from PIL import Image, ImageDraw, ImageFont

FONT_CANDIDATES = [
    "/System/Library/Fonts/Supplemental/Georgia Bold.ttf",
    "/System/Library/Fonts/Supplemental/Georgia.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
    "/System/Library/Fonts/SFNS.ttf",
]
SANS_CANDIDATES = [
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
    "/System/Library/Fonts/SFNS.ttf",
]


def load_font(candidates, size):
    for p in candidates:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


def draw_rounded_box(draw, xy, radius, fill, outline=None, width=2):
    draw.rounded_rectangle(xy, radius=radius, fill=fill, outline=outline, width=width)


def render_scene_overlay(width, height, eyebrow, heading, caption, footer_cta, out_path):
    img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    is_vertical = height > width

    # Subtle top & bottom gradient scrims for legibility over Veo B-roll
    top_h = int(height * (0.20 if is_vertical else 0.22))
    bot_h = int(height * (0.34 if is_vertical else 0.32))
    for y in range(top_h):
        alpha = int(175 * (1 - y / top_h))
        draw.line([(0, y), (width, y)], fill=(11, 22, 18, alpha))
    for i in range(bot_h):
        y = height - bot_h + i
        alpha = int(210 * (i / bot_h))
        draw.line([(0, y), (width, y)], fill=(11, 22, 18, alpha))

    pad_x = int(width * 0.065)
    top_y = int(height * (0.06 if is_vertical else 0.055))

    badge_font = load_font(SANS_CANDIDATES, int(width * (0.028 if is_vertical else 0.016)))
    title_font = load_font(FONT_CANDIDATES, int(width * (0.048 if is_vertical else 0.032)))
    cap_font = load_font(SANS_CANDIDATES, int(width * (0.040 if is_vertical else 0.025)))
    cta_font = load_font(SANS_CANDIDATES, int(width * (0.026 if is_vertical else 0.015)))

    # Top-left brand badge
    brand_text = "GEONAUTSGUIDE.COM"
    bb = draw.textbbox((0, 0), brand_text, font=badge_font)
    bw, bh = bb[2] - bb[0], bb[3] - bb[1]
    draw_rounded_box(
        draw,
        (pad_x, top_y, pad_x + bw + 34, top_y + bh + 20),
        radius=999,
        fill=(17, 34, 27, 225),
        outline=(200, 230, 81, 220),
        width=2,
    )
    draw.text((pad_x + 17, top_y + 8), brand_text, font=badge_font, fill=(200, 230, 81, 255))

    # Optional top eyebrow pill
    if eyebrow:
        eb = eyebrow.upper()[:46]
        eb_box = draw.textbbox((0, 0), eb, font=badge_font)
        ew, eh = eb_box[2] - eb_box[0], eb_box[3] - eb_box[1]
        ey_y = top_y + bh + 34
        draw_rounded_box(
            draw,
            (pad_x, ey_y, pad_x + ew + 28, ey_y + eh + 16),
            radius=8,
            fill=(17, 34, 27, 195),
        )
        draw.text((pad_x + 14, ey_y + 7), eb, font=badge_font, fill=(244, 242, 234, 245))

    # Bottom caption card (placed safely above TikTok/Shorts UI chrome on 9:16)
    wrap_cols = 28 if is_vertical else 52
    heading_lines = textwrap.wrap(heading, width=22 if is_vertical else 42)[:2] if heading else []
    cap_lines = textwrap.wrap(caption, width=wrap_cols)[:4] if caption else []

    line_gap = 10
    total_h = 0
    for ln in heading_lines:
        box = draw.textbbox((0, 0), ln, font=title_font)
        total_h += (box[3] - box[1]) + line_gap
    if heading_lines and cap_lines:
        total_h += 12
    for ln in cap_lines:
        box = draw.textbbox((0, 0), ln, font=cap_font)
        total_h += (box[3] - box[1]) + line_gap
    if footer_cta:
        box = draw.textbbox((0, 0), footer_cta, font=cta_font)
        total_h += (box[3] - box[1]) + 28

    bottom_safe = int(height * (0.16 if is_vertical else 0.08))
    card_pad = 28
    card_bottom = height - bottom_safe
    card_top = max(int(height * 0.42), card_bottom - total_h - card_pad * 2)

    draw_rounded_box(
        draw,
        (pad_x, card_top, width - pad_x, card_bottom),
        radius=22,
        fill=(14, 29, 23, 222),
        outline=(200, 230, 81, 145),
        width=2,
    )

    cur_y = card_top + card_pad
    for ln in heading_lines:
        draw.text((pad_x + card_pad, cur_y), ln, font=title_font, fill=(200, 230, 81, 255))
        box = draw.textbbox((0, 0), ln, font=title_font)
        cur_y += (box[3] - box[1]) + line_gap

    if heading_lines and cap_lines:
        cur_y += 10

    for ln in cap_lines:
        draw.text((pad_x + card_pad, cur_y), ln, font=cap_font, fill=(244, 242, 234, 255))
        box = draw.textbbox((0, 0), ln, font=cap_font)
        cur_y += (box[3] - box[1]) + line_gap

    if footer_cta:
        cur_y += 14
        draw.text((pad_x + card_pad, cur_y), footer_cta, font=cta_font, fill=(200, 230, 81, 240))

    img.save(out_path, "PNG")


def main():
    if len(sys.argv) < 2:
        print("Usage: render-captions.py <storyboard.json>", file=sys.stderr)
        sys.exit(1)
    sb_path = sys.argv[1]
    out_dir = os.path.dirname(os.path.abspath(sb_path))
    with open(sb_path, "r", encoding="utf-8") as f:
        sb = json.load(f)

    overlays_dir = os.path.join(out_dir, "overlays")
    os.makedirs(overlays_dir, exist_ok=True)

    for variant, (w, h) in [("vertical", (1080, 1920)), ("landscape", (1920, 1080))]:
        for idx, scene in enumerate(sb.get("scenes", [])):
            out_path = os.path.join(overlays_dir, f"{variant}_scene_{idx + 1}.png")
            render_scene_overlay(
                w,
                h,
                scene.get("eyebrow", sb.get("eyebrow", "")),
                scene.get("heading", ""),
                scene.get("caption", ""),
                scene.get("cta", sb.get("ctaLine", "")),
                out_path,
            )
    print(f"Rendered {len(sb.get('scenes', [])) * 2} overlays to {overlays_dir}")


if __name__ == "__main__":
    main()
