#!/usr/bin/env python3
"""Generate the PDFy app icon for Android and iOS at all required sizes."""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Brand colors
BG_TOP = (229, 57, 53)      # red
BG_BOTTOM = (183, 28, 28)   # darker red
FG = (255, 255, 255)

BASE = 1024  # master render size


def load_font(size):
    candidates = [
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/System/Library/Fonts/SFNSRounded.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
        "/Library/Fonts/Arial.ttf",
    ]
    for p in candidates:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                continue
    return ImageFont.load_default()


def render_master(rounded=False):
    img = Image.new("RGBA", (BASE, BASE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # vertical gradient background
    grad = Image.new("RGB", (1, BASE))
    for y in range(BASE):
        t = y / (BASE - 1)
        r = int(BG_TOP[0] + (BG_BOTTOM[0] - BG_TOP[0]) * t)
        g = int(BG_TOP[1] + (BG_BOTTOM[1] - BG_TOP[1]) * t)
        b = int(BG_TOP[2] + (BG_BOTTOM[2] - BG_TOP[2]) * t)
        grad.putpixel((0, y), (r, g, b))
    grad = grad.resize((BASE, BASE))

    # mask (rounded square or circle)
    mask = Image.new("L", (BASE, BASE), 0)
    mdraw = ImageDraw.Draw(mask)
    if rounded:
        mdraw.ellipse([0, 0, BASE, BASE], fill=255)
    else:
        radius = int(BASE * 0.22)
        mdraw.rounded_rectangle([0, 0, BASE, BASE], radius=radius, fill=255)
    img.paste(grad, (0, 0), mask)

    # document glyph
    dw, dh = int(BASE * 0.40), int(BASE * 0.50)
    dx, dy = (BASE - dw) // 2, (BASE - dh) // 2
    fold = int(dw * 0.32)
    doc = [
        (dx, dy), (dx + dw - fold, dy), (dx + dw, dy + fold),
        (dx + dw, dy + dh), (dx, dy + dh),
    ]
    draw.polygon(doc, fill=FG)
    draw.polygon([(dx + dw - fold, dy), (dx + dw - fold, dy + fold),
                  (dx + dw, dy + fold)], fill=(230, 230, 230))

    # "PDF" label
    font = load_font(int(BASE * 0.13))
    text = "PDF"
    bbox = draw.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx = (BASE - tw) // 2 - bbox[0]
    ty = dy + int(dh * 0.52) - bbox[1]
    draw.text((tx, ty), text, font=font, fill=BG_BOTTOM)

    return img


MASTER = render_master(rounded=False)
MASTER_ROUND = render_master(rounded=True)


def save(master, size, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    master.resize((size, size), Image.LANCZOS).save(path)
    print("wrote", os.path.relpath(path, ROOT), f"({size}x{size})")


# ---- Android ----
android_sizes = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
res = os.path.join(ROOT, "android/app/src/main/res")
for dens, sz in android_sizes.items():
    save(MASTER, sz, os.path.join(res, f"mipmap-{dens}/ic_launcher.png"))
    save(MASTER_ROUND, sz, os.path.join(res, f"mipmap-{dens}/ic_launcher_round.png"))

# ---- iOS ----
ios_appicon = None
for d in os.listdir(os.path.join(ROOT, "ios")):
    p = os.path.join(ROOT, "ios", d, "Images.xcassets/AppIcon.appiconset")
    if os.path.isdir(p):
        ios_appicon = p
        break

if ios_appicon:
    specs = [
        (20, 2), (20, 3), (29, 2), (29, 3), (40, 2), (40, 3), (60, 2), (60, 3),
    ]
    images = []
    # iOS icons must have no alpha
    flat = Image.new("RGB", (BASE, BASE), BG_BOTTOM)
    flat.paste(MASTER, (0, 0), MASTER)
    for base, scale in specs:
        px = base * scale
        name = f"icon-{base}@{scale}x.png"
        save(flat, px, os.path.join(ios_appicon, name))
        images.append({"idiom": "iphone", "scale": f"{scale}x",
                       "size": f"{base}x{base}", "filename": name})
    save(flat, 1024, os.path.join(ios_appicon, "icon-1024.png"))
    images.append({"idiom": "ios-marketing", "scale": "1x",
                   "size": "1024x1024", "filename": "icon-1024.png"})

    import json
    contents = {"images": images, "info": {"author": "xcode", "version": 1}}
    with open(os.path.join(ios_appicon, "Contents.json"), "w") as f:
        json.dump(contents, f, indent=2)
    print("wrote Contents.json")
else:
    print("!! iOS AppIcon.appiconset not found")
