# JimLogs icons from the owner's own logo mark (scripts/logo-mark.png: black mark on a light background).
# Run: python3 scripts/make-icons.py
from PIL import Image, ImageOps
import os
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
mark = ImageOps.invert(Image.open(os.path.join(root, "scripts", "logo-mark.png")).convert("L"))   # white mark on black = mask
mark = mark.point(lambda v: 0 if v < 12 else min(255, int((v - 12) * 255 / 235)))
S = 2048
def icon(bg, fg, inset=0.0, fill=0.58):
    im = Image.new("RGB", (S, S), bg)
    h = int(S * fill * (1 - 2 * inset)); w = int(mark.width * h / mark.height)
    m = mark.resize((w, h), Image.LANCZOS)
    im.paste(Image.new("RGB", (w, h), fg), ((S - w) // 2, (S - h) // 2), m)
    return im
def plate_icon(frame, inset=0.0):
    """Experiment: the logo on a white rounded plate inside a coloured frame, so iOS's automatic dark style has no light background to darken."""
    from PIL import ImageDraw
    im = Image.new("RGB", (S, S), frame); d = ImageDraw.Draw(im)
    k = 1 - 2 * inset; side = int(S * 0.70 * k); o = (S - side) // 2
    d.rounded_rectangle([o, o, o + side, o + side], radius=int(side * 0.2), fill="#ffffff")
    h = int(side * 0.62); w = int(mark.width * h / mark.height)
    im.paste(Image.new("RGB", (w, h), "#000000"), ((S - w) // 2, (S - h) // 2), mark.resize((w, h), Image.LANCZOS))
    return im
def build_plate(d, frame):
    os.makedirs(d, exist_ok=True)
    for n, sz, ins in [("apple-touch-icon.png", 180, 0), ("icon-192.png", 192, 0), ("icon-512.png", 512, 0), ("icon-maskable-512.png", 512, 0.1)]:
        plate_icon(frame, ins).resize((sz, sz), Image.LANCZOS).save(os.path.join(d, n))
def build(d, bg, fg):
    os.makedirs(d, exist_ok=True)
    for n, sz, ins in [("apple-touch-icon.png", 180, 0), ("icon-192.png", 192, 0), ("icon-512.png", 512, 0), ("icon-maskable-512.png", 512, 0.12)]:
        icon(bg, fg, ins).resize((sz, sz), Image.LANCZOS).save(os.path.join(d, n))
build(os.path.join(root, "web", "icons"), "#f7f7f7", "#000000")
build_plate(os.path.join(root, "web", "icons-beta"), "#ffb02e")
