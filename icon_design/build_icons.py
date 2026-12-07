"""Build final icon set + SVG mark for 손해보험 쪽집게 PWA."""
from PIL import Image
import os, math

SS = 4
BASE = 1024
C0 = (118, 230, 248)   # #76E6F8
C1 = (22, 184, 214)    # #16B8D6
W = 126
GHOST = (-40, -40)
A_GHOST = 0.30
A_MAIN = 0.84

SHORT = ((300, 500), (430, 642))
LONG = ((430, 642), (742, 330))

ART = [
    ("ghost-short", ((SHORT[0][0] + GHOST[0], SHORT[0][1] + GHOST[1]), (SHORT[1][0] + GHOST[0], SHORT[1][1] + GHOST[1]), W, A_GHOST)),
    ("ghost-long", ((LONG[0][0] + GHOST[0], LONG[0][1] + GHOST[1]), (LONG[1][0] + GHOST[0], LONG[1][1] + GHOST[1]), W, A_GHOST)),
    ("arm-short", (SHORT[0], SHORT[1], W, A_MAIN)),
    ("arm-long", (LONG[0], LONG[1], W, A_MAIN)),
]


def bbox(art=ART):
    xs, ys = [], []
    for _, (p1, p2, w, a) in art:
        for p in (p1, p2):
            xs += [p[0] - w / 2, p[0] + w / 2]
            ys += [p[1] - w / 2, p[1] + w / 2]
    return min(xs), min(ys), max(xs), max(ys)


def lin_grad(size, c0, c1, angle_deg=48):
    img = Image.new("RGB", (size, size))
    px = img.load()
    a = math.radians(angle_deg)
    dx, dy = math.cos(a), math.sin(a)
    vals = [0, size * dx, size * dy, size * dx + size * dy]
    lo, hi = min(vals), max(vals)
    span = (hi - lo) or 1
    for y in range(size):
        for x in range(size):
            t = ((x * dx + y * dy) - lo) / span
            px[x, y] = (
                round(c0[0] + (c1[0] - c0[0]) * t),
                round(c0[1] + (c1[1] - c0[1]) * t),
                round(c0[2] + (c1[2] - c0[2]) * t),
            )
    return img


def render(size, frac, bg=(255, 255, 255)):
    x0, y0, x1, y1 = bbox()
    bw = x1 - x0
    scale = (frac * BASE) / bw
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2

    def tr(p):
        return ((p[0] - cx) * scale + BASE / 2, (p[1] - cy) * scale + BASE / 2)

    grad = lin_grad(size, C0, C1)
    img = Image.new("RGB", (size, size), bg)
    for _, (p1, p2, w, alpha) in ART:
        a, b = tr(p1), tr(p2)
        k = size / BASE
        s = size * SS
        m = Image.new("L", (s, s), 0)
        from PIL import ImageDraw
        d = ImageDraw.Draw(m)
        r = w * scale * k * SS / 2
        d.line([(a[0] * k * SS, a[1] * k * SS), (b[0] * k * SS, b[1] * k * SS)], fill=255, width=int(2 * r))
        for p in (a, b):
            d.ellipse([p[0] * k * SS - r, p[1] * k * SS - r, p[0] * k * SS + r, p[1] * k * SS + r], fill=255)
        m = m.resize((size, size), Image.LANCZOS)
        layer = grad.convert("RGBA")
        layer.putalpha(m.point(lambda v: int(v * alpha)))
        img = Image.alpha_composite(img.convert("RGBA"), layer).convert("RGB")
    return img


def svg_mark(frac=0.58, vb=1024):
    x0, y0, x1, y1 = bbox()
    scale = (frac * BASE) / (x1 - x0)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2

    def tr(p):
        return (round((p[0] - cx) * scale + BASE / 2, 2), round((p[1] - cy) * scale + BASE / 2, 2))

    parts = []
    for name, (p1, p2, w, alpha) in ART:
        a, b = tr(p1), tr(p2)
        parts.append({
            "name": name,
            "d": f"M{a[0]} {a[1]}L{b[0]} {b[1]}",
            "w": round(w * scale, 2),
            "alpha": alpha,
        })
    return parts


if __name__ == "__main__":
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # tmp/sonhae-exam
    ws = os.path.dirname(os.path.dirname(root))  # workspace
    icons = os.path.join(root, "dist", "icons")
    os.makedirs(icons, exist_ok=True)

    jobs = [
        (os.path.join(icons, "icon-512.png"), 512, 0.60),
        (os.path.join(icons, "icon-192.png"), 192, 0.60),
        (os.path.join(icons, "apple-touch-icon.png"), 180, 0.60),
        (os.path.join(icons, "icon-512-maskable.png"), 512, 0.48),
        (os.path.join(icons, "icon-192-maskable.png"), 192, 0.48),
        (os.path.join(ws, "downloads", "sonhae_app_icon.png"), 512, 0.60),
    ]
    for path, size, frac in jobs:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        render(size, frac).save(path, optimize=True)
        print("saved", path, size)
    for p in svg_mark():
        print(p)
