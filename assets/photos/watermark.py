"""Watermark the client's own job photos (client request 2026-11-13: competitors were copying them).

Untouched originals live in assets/photos/_orig/. This script always reads from there, so running it
again never stacks a second watermark. Every photo in this folder is marked (job photos, example-design and lifestyle photos), except the owner's portrait (SKIP).
Tremron product images live in assets/pavers and are not touched.

    python assets/photos/watermark.py
then rebuild:  python src/build.py
"""
import pathlib, shutil, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
ORIG = HERE / '_orig'
sys.path.insert(0, str(ROOT / 'src'))
from site_data import PROJ  # noqa: E402

EXTRA = []  # add file stems of new client photos here if they are not in PROJ
SKIP = {'fabio'}  # the owner's portrait stays clean (user, 2026-11-13)
FONT = next((f for f in ('C:/Windows/Fonts/seguisb.ttf', 'C:/Windows/Fonts/segoeuib.ttf', 'C:/Windows/Fonts/arialbd.ttf',
                         '/System/Library/Fonts/Supplemental/Arial Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf')
             if pathlib.Path(f).exists()), None)


def logo_rgba():
    """Official logo (dark-background version): orange mark, white wordmark; key out the dark background."""
    im = Image.open(ROOT / 'assets/logo/source/itoppavers-logo-dark-bg.png').convert('RGBA')
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            m = max(r, g, b)
            px[x, y] = (r, g, b, 0 if m < 40 else min(255, int((m - 40) * 255 / 60)) if m < 100 else a)
    return im.crop(im.getbbox())


LOGO = logo_rgba()


def mark(src: pathlib.Path, dst: pathlib.Path):
    im = Image.open(src).convert('RGBA')
    W, H = im.size
    lw = max(96, int(W * .17))
    lg = LOGO.resize((lw, int(LOGO.height * lw / LOGO.width)), Image.LANCZOS)
    fs = max(10, int(lw * .115))
    font = ImageFont.truetype(FONT, fs) if FONT else ImageFont.load_default()
    text = 'itoppavers.com'
    tw = int(ImageDraw.Draw(im).textlength(text, font=font))
    bw, bh = max(lw, tw), lg.height + int(fs * 1.6)
    # keep the corner mark inside the area that survives the site's crops (16:10 slides, 4:3 cards)
    x0, y0 = W - int(W * .085) - bw, H - int(H * .075) - bh
    layer = Image.new('RGBA', im.size, (0, 0, 0, 0))
    layer.alpha_composite(lg, (x0 + bw - lw, y0))
    ImageDraw.Draw(layer).text((x0 + bw - tw, y0 + lg.height + int(fs * .35)), text, font=font, fill=(255, 255, 255, 255))
    # soft shadow so the mark reads on bright concrete and sky, then the mark itself at partial opacity
    a = layer.getchannel('A')
    shadow = Image.new('RGBA', im.size, (8, 14, 28, 0)); shadow.putalpha(a.filter(ImageFilter.GaussianBlur(max(2, W // 300))).point(lambda v: int(v * .45)))
    layer.putalpha(a.point(lambda v: int(v * .72)))
    im.alpha_composite(shadow); im.alpha_composite(layer)
    if True:  # every size: faint centred mark, survives any crop (square phone slides, 2:1 hero tiles) and can't be cropped off
        cw = int(W * .34); c = LOGO.resize((cw, int(LOGO.height * cw / LOGO.width)), Image.LANCZOS)
        c = Image.merge('RGBA', (*Image.new('RGB', c.size, (255, 255, 255)).split(), c.getchannel('A').point(lambda v: int(v * .24))))  # white silhouette
        im.alpha_composite(c, ((W - cw) // 2, (H - c.height) // 2))
    im.convert('RGB').save(dst, quality=82, method=6)


def main():
    ORIG.mkdir(exist_ok=True)
    # every photo the site publishes from this folder (user, 2026-11-13: "water marks on all photos")
    stems = sorted({f.stem[:-3] if f.stem.endswith('-sm') else f.stem for f in HERE.glob('*.webp')} | {f.stem[:-3] if f.stem.endswith('-sm') else f.stem for f in ORIG.glob('*.webp')} | set(EXTRA))
    n = 0
    for stem in stems:
        if stem in SKIP:
            for name in (f'{stem}.webp', f'{stem}-sm.webp'):  # restore the clean original if it was marked before
                if (ORIG / name).exists(): shutil.copy2(ORIG / name, HERE / name)
            continue
        for name in (f'{stem}.webp', f'{stem}-sm.webp'):
            live, keep = HERE / name, ORIG / name
            if not keep.exists():
                if not live.exists():
                    continue
                shutil.copy2(live, keep)  # first run: preserve the clean original
            mark(keep, live); n += 1
    print(f'watermarked {n} files from {ORIG}')


if __name__ == '__main__':
    main()
