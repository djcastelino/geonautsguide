#!/usr/bin/env python3
"""Render crisp 1080x1920 transparent RGBA brand + bold caption overlays for Geonauts Guide Promo Shorts."""
import json
import os
import sys
import textwrap
from PIL import Image, ImageDraw, ImageFont

BOLD_SANS = [
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
    "/System/Library/Fonts/SFNS.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]
SERIF_BOLD = [
    "/System/Library/Fonts/Supplemental/Georgia Bold.ttf",
    "/System/Library/Fonts/Supplemental/Georgia.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
]


def load_font(candidates, size):
    for p in candidates:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


def draw_brand_frame(draw, width, height, url_pill, badge_font, pill_font):
    # Top & bottom gradient scrims so brand pills and captions pop cleanly
    top_h = 240
    for y in range(top_h):
        alpha = int(215 * (1 - y / top_h))
        draw.line([(0, y), (width, y)], fill=(8, 17, 13, alpha))

    bot_h = 620
    for i in range(bot_h):
        y = height - bot_h + i
        alpha = int(195 * (i / bot_h))
        draw.line([(0, y), (width, y)], fill=(8, 17, 13, alpha))

    # Top-center brand pill (explicit height + half-height radius for crisp stadium shape)
    brand = "GEONAUTSGUIDE.COM"
    bb = draw.textbbox((0, 0), brand, font=badge_font)
    bw = bb[2] - bb[0]
    pill_h = 56
    pill_w = bw + 56
    bx1 = (width - pill_w) // 2
    by1 = 64
    draw.rounded_rectangle(
        (bx1, by1, bx1 + pill_w, by1 + pill_h),
        radius=pill_h // 2,
        fill=(11, 22, 18, 238),
        outline=(200, 230, 74, 240),
        width=3,
    )
    draw.text(
        (width // 2, by1 + pill_h // 2),
        brand,
        font=badge_font,
        fill=(200, 230, 74, 255),
        anchor="mm",
    )

    # Secondary feature URL pill
    if url_pill:
        pb = draw.textbbox((0, 0), url_pill, font=pill_font)
        pw = pb[2] - pb[0]
        sub_h = 44
        sub_w = pw + 40
        px1 = (width - sub_w) // 2
        py1 = by1 + pill_h + 12
        draw.rounded_rectangle(
            (px1, py1, px1 + sub_w, py1 + sub_h),
            radius=sub_h // 2,
            fill=(11, 22, 18, 220),
            outline=(223, 235, 153, 165),
            width=2,
        )
        draw.text(
            (width // 2, py1 + sub_h // 2),
            url_pill,
            font=pill_font,
            fill=(237, 245, 239, 255),
            anchor="mm",
        )


def draw_caption_pill(draw, width, height, text, highlight, cap_font, bottom_offset=300):
    lines = textwrap.wrap(
        text.upper(),
        width=23,
        break_long_words=False,
        break_on_hyphens=False,
    )[:3]
    if not lines:
        return

    ref_box = draw.textbbox((0, 0), "Ag", font=cap_font)
    line_h = ref_box[3] - ref_box[1]
    line_widths = []
    for ln in lines:
        box = draw.textbbox((0, 0), ln, font=cap_font)
        line_widths.append(box[2] - box[0])

    gap = 16
    pad_x = 38
    pad_y = 26
    total_h = line_h * len(lines) + gap * (len(lines) - 1) + pad_y * 2
    max_w = max(line_widths) + pad_x * 2

    # Position safely above Shorts/Reels/Pinterest bottom UI chrome (adjustable per video)
    box_bottom = height - bottom_offset
    box_top = box_bottom - total_h
    box_left = max(44, (width - max_w) // 2)
    box_right = min(width - 44, box_left + max_w)

    draw.rounded_rectangle(
        (box_left, box_top, box_right, box_bottom),
        radius=28,
        fill=(11, 22, 18, 235),
        outline=(200, 230, 74, 220),
        width=4,
    )

    hl_upper = (highlight or "").upper().strip()
    cur_y = box_top + pad_y + line_h // 2
    space_w = draw.textbbox((0, 0), " ", font=cap_font)[2]
    for ln in lines:
        words = ln.split(" ")
        word_widths = [draw.textbbox((0, 0), w, font=cap_font)[2] for w in words]
        row_w = sum(word_widths) + space_w * max(0, len(words) - 1)
        cur_x = (width - row_w) // 2
        for w, ww in zip(words, word_widths):
            clean = w.strip(".,!?;:—-\"'()…")
            is_hl = bool(hl_upper and clean == hl_upper)
            color = (200, 230, 74, 255) if is_hl else (255, 255, 255, 255)
            # Crisp dark drop shadow for legibility
            draw.text((cur_x + 2, cur_y + 2), w, font=cap_font, fill=(0, 0, 0, 190), anchor="lm")
            draw.text((cur_x, cur_y), w, font=cap_font, fill=color, anchor="lm")
            cur_x += ww + space_w
        cur_y += line_h + gap


def main():
    if len(sys.argv) < 2:
        print("Usage: render-promo-captions.py <captions-spec.json>", file=sys.stderr)
        sys.exit(1)

    spec_path = sys.argv[1]
    with open(spec_path, "r", encoding="utf-8") as f:
        spec = json.load(f)

    width = int(spec.get("width", 1080))
    height = int(spec.get("height", 1920))
    url_pill = spec.get("urlPill", "")
    bottom_offset = int(spec.get("captionBottomOffset", 300))
    out_dir = spec["outDir"]
    os.makedirs(out_dir, exist_ok=True)

    badge_font = load_font(BOLD_SANS, 28)
    pill_font = load_font(BOLD_SANS, 23)
    cap_font = load_font(BOLD_SANS, 48)

    for chunk in spec.get("chunks", []):
        img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        draw = ImageDraw.Draw(img)
        draw_brand_frame(draw, width, height, url_pill, badge_font, pill_font)
        draw_caption_pill(
            draw,
            width,
            height,
            chunk["text"],
            chunk.get("highlight", ""),
            cap_font,
            bottom_offset=bottom_offset,
        )
        out_path = os.path.join(out_dir, f"cap_{int(chunk['index']):03d}.png")
        img.save(out_path, "PNG")

    print(f"Rendered {len(spec.get('chunks', []))} caption overlays -> {out_dir}")


if __name__ == "__main__":
    main()
