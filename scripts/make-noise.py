"""Film grain tile for the glass ground (assets/noise.png + @2x).

One grain per device pixel on a Retina iPad: the @2x file is 1024 px for a 512 pt tile, so
nothing is stretched and the repeat is too large to see. Each grain is white or black with a
small gaussian alpha, so the tile adds texture without lightening or darkening what is under it.

    python3 scripts/make-noise.py
"""
import random
from PIL import Image, ImageFilter

random.seed(57)

def tile(px: int) -> Image.Image:
    # Mostly per-pixel grain, plus a little 2 px clumping so it reads as film, not static.
    fine = [random.gauss(0, 1) for _ in range(px * px)]
    soft = Image.new('L', (px, px))
    soft.putdata([max(0, min(255, int(128 + random.gauss(0, 1) * 48))) for _ in range(px * px)])
    # Blur with wrap-around so the tile's edges still meet.
    wrapped = Image.new('L', (px * 3, px * 3))
    for ix in range(3):
        for iy in range(3):
            wrapped.paste(soft, (ix * px, iy * px))
    soft = wrapped.filter(ImageFilter.GaussianBlur(0.9)).crop((px, px, px * 2, px * 2))
    clump = [(v - 128) / 28 for v in soft.get_flattened_data()]
    out = []
    for f, c in zip(fine, clump):
        n = 0.8 * f + 0.6 * c
        a = min(255, int(abs(n) * 26))
        v = 255 if n > 0 else 0
        out.append((v, v, v, a))
    im = Image.new('RGBA', (px, px))
    im.putdata(out)
    return im

tile(512).save('assets/noise.png', optimize=True)
tile(1024).save('assets/noise@2x.png', optimize=True)
