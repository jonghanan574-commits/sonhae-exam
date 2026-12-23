"""Build launcher icons (legacy mipmaps + adaptive foreground) from the Play Store 512px icon."""
from PIL import Image, ImageFilter, ImageDraw
import pathlib

SRC = pathlib.Path('/workspace/downloads/sonhae_play_store/app_icon_512x512.png')
RES = pathlib.Path(__file__).resolve().parent.parent / 'app' / 'src' / 'main' / 'res'

BASE = Image.open(SRC).convert('RGBA')
BASE_BG = (44, 71, 216, 255)  # sampled mid-gradient royal blue

LEGACY = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
FOREGROUND = {'mdpi': 108, 'hdpi': 162, 'xhdpi': 216, 'xxhdpi': 324, 'xxxhdpi': 432}


def round_mask(size):
    m = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(m).ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=255)
    return m.resize((size, size), Image.LANCZOS)


def foreground(size):
    # blurred edge-extended background + centered artwork scaled to 78% so the shield stays inside the 66dp safe zone
    bg = BASE.resize((size, size), Image.LANCZOS).filter(ImageFilter.GaussianBlur(max(1, size // 12)))
    art = int(round(size * 0.78))
    fg = bg
 
    art_img = BASE.resize((art, art), Image.LANCZOS)
    fg.paste(art_img, ((size - art) // 2, (size - art) // 2), art_img)
    return fg


for dens, px in LEGACY.items():
    out = RES / f'mipmap-{dens}'
    out.mkdir(parents=True, exist_ok=True)
    icon = BASE.resize((px, px), Image.LANCZOS)
    icon.save(out / 'ic_launcher.png', optimize=True)
    rnd = Image.new('RGBA', (px, px), (0, 0, 0, 0))
    rnd.paste(icon, (0, 0), round_mask(px))
    rnd.save(out / 'ic_launcher_round.png', optimize=True)

for dens, px in FOREGROUND.items():
    out = RES / f'mipmap-{dens}'
    out.mkdir(parents=True, exist_ok=True)
    foreground(px).save(out / 'ic_launcher_foreground.png', optimize=True)

print('icons written')
