"""Cut single beetles out of the engraved plates and re-ink them in one colour on transparent.

Usage: python -I tools/specimens.py <source dir> <assets dir> <ink hex>
Writes <assets>/specimens/<name>.png and <assets>/specimens/plate-goliath.png (whole plate for the hero).
"""
import os
import sys
import numpy as np
from PIL import Image

SRC, A, INK = sys.argv[1], sys.argv[2], sys.argv[3].lstrip('#')
INK = tuple(int(INK[i:i + 2], 16) for i in (0, 2, 4))
OUT = os.path.join(A, 'specimens')
os.makedirs(OUT, exist_ok=True)

P1 = 'the-cyclopaedia-or-universal-dictionary-of-arts.jpg'      # Goliath beetles
P2 = 'the-cyclopaedia-or-universal-dictionary-of-arts-2.jpg'    # Scarabaeus plate
P3 = 'british-entomology-john-curtis-plate-71-burying.jpg'      # burying beetle

# rough boxes (x0, y0, x1, y1) in source pixels; refined to the inked area below
CUTS = {
    'goliath':   (P1, (150, 200, 1900, 1520)),
    'magnus':    (P1, (180, 1300, 1860, 2400)),
    'chorinaeus': (P2, (70, 90, 700, 720)),
    'tityus':    (P2, (1040, 190, 1660, 600)),
    'hercules':  (P2, (70, 800, 1480, 1620)),
    'molossus':  (P2, (420, 1740, 1100, 2400)),
    'sacer':     (P2, (1330, 1900, 1760, 2260)),
    'burying':   (P3, (590, 1215, 1140, 1470)),
}


def ink(img):
    """Dark engraving lines -> ink colour with alpha; paper -> transparent."""
    g = np.asarray(img.convert('L')).astype(np.float32)
    a = np.clip((188 - g) / 110, 0, 1) ** 0.85
    rgba = np.zeros((*g.shape, 4), np.uint8)
    rgba[..., :3] = INK
    rgba[..., 3] = (a * 255).astype(np.uint8)
    return Image.fromarray(rgba, 'RGBA')


def tighten(img, box, pad=24):
    x0, y0, x1, y1 = box
    g = np.asarray(img.convert('L').crop(box))
    ys, xs = np.where(g < 150)
    if len(xs) < 50:
        return box
    # ignore stray specks: use the 0.5-99.5 percentile extent
    lx, hx = np.percentile(xs, [0.5, 99.5]); ly, hy = np.percentile(ys, [0.5, 99.5])
    return (int(max(0, x0 + lx - pad)), int(max(0, y0 + ly - pad)),
            int(min(img.width, x0 + hx + pad)), int(min(img.height, y0 + hy + pad)))


cache = {}
for name, (src, box) in CUTS.items():
    im = cache.setdefault(src, Image.open(os.path.join(SRC, src)).convert('RGB'))
    b = tighten(im, box)
    out = ink(im.crop(b))
    if out.width > 1400:
        out = out.resize((1400, round(out.height * 1400 / out.width)), Image.LANCZOS)
    out.save(os.path.join(OUT, name + '.png'), optimize=True)
    print(name, b, out.size)

# whole Goliath plate (text trimmed off the top) for the hero
im = cache[P1]
hero = ink(im.crop((130, 110, im.width, 2380)))
hero = hero.resize((1800, round(hero.height * 1800 / hero.width)), Image.LANCZOS)
hero.save(os.path.join(OUT, 'plate-goliath.png'), optimize=True)
print('plate-goliath', hero.size)
