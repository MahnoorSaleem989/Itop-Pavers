"""Collect Tremron's product content for every collection we list (user 2026-11-20: "use all this in our website;
Tremron's photos are ours to use"). Saves assets/tremron/tremron.json and the images as webp in assets/tremron/img/.

    python assets/tremron/fetch_tremron.py        (then: python src/build.py)
"""
import html, io, json, pathlib, re, sys, urllib.request
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / 'src'))
from site_data import COLLS  # noqa: E402
IMG = HERE / 'img'; IMG.mkdir(exist_ok=True)
UA = {'User-Agent': 'Mozilla/5.0'}
URLS = {'templehurst-smooth': 'https://www.tremron.com/pavers/templehurst-smooth'}   # its own page (nav link)


def get(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()


def txt(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()


def save(url, maxw=1600):
    """download once, store as webp (keeps transparency for the unit cut-outs)"""
    name = re.sub(r'[^a-z0-9_-]+', '-', url.rsplit('/', 1)[1].rsplit('.', 1)[0].lower()) + '.webp'
    sub = url.split('/images/')[1].split('/')[0]
    out = IMG / f'{sub}-{name}'
    if not out.exists():
        im = Image.open(io.BytesIO(get(url)))
        im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB')
        if im.width > maxw: im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
        im.save(out, quality=84, method=6)
    return out.name


def tab(h, n):
    i = h.find(f'id="tab-2-{n}"')
    if i < 0: return ''
    j = h.find('<div class="tab-pane', i + 10)
    return h[i:j if j > 0 else len(h)]


def parse(cid, url):
    h = get(url).decode('utf8', 'ignore')
    d = {'id': cid, 'url': url}
    m = re.search(r'<h1 class="product_h1"[^>]*>(.*?)</h1>', h, re.S); d['title'] = txt(m.group(1)) if m else ''
    m = re.search(r'itemprop="description">(.*?)</div>', h, re.S); d['desc'] = [txt(p) for p in re.findall(r'<p[^>]*>(.*?)</p>', m.group(1), re.S) if txt(p)] if m else []
    d['gallery'] = [dict(img=save(u), alt=txt(a)) for u, a in re.findall(r'<img\s+itemprop="image" src="([^"]+)" alt="([^"]*)"', h)]
    units = []
    for blk in re.split(r'<div class="col-sm-12 hr_div">', tab(h, 1)):
        im = re.search(r'<img src="([^"]+)"', blk); t = re.search(r'<h3[^>]*>(.*?)</h3>', blk, re.S)
        if not (im and t): continue
        specs = [(txt(k).rstrip(':'), txt(v)) for k, v in re.findall(r'<strong>(.*?)</strong>\s*<small>(.*?)</small>', blk, re.S)]
        fine = [txt(x) for x in re.findall(r'<p class="fine-print">(.*?)</p>', blk, re.S)]
        units.append(dict(name=txt(t.group(1)), img=save(im.group(1), 900), specs=specs, fine=fine))
    d['units'] = units
    groups = []
    ct = tab(h, 3)
    for part in re.split(r'(?=<h3)', ct):
        t = re.search(r'<h3[^>]*>(.*?)</h3>', part, re.S)
        cols = [dict(img=save(u, 1200), name=txt(n), type=txt(ty)) for u, n, ty in re.findall(r'<img src="([^"]+)"[^>]*>\s*<div class="color-title">(.*?)</div>\s*<div class="color-type">(.*?)</div>', part, re.S)]
        if t and cols:
            groups.append(dict(name=txt(t.group(1)), colors=cols, fine=[txt(x) for x in re.findall(r'<p class="fine-print">(.*?)</p>', part, re.S)]))
    d['colors'] = groups
    d['patterns'] = [dict(name=txt(n), pdf=p, img=save(u, 600)) for p, u, n in re.findall(r'<a href="(https://www\.tremron\.com/pdf/patterns/[^"]+)"[^>]*>\s*<img src="([^"]+)" alt="([^"]*)"', tab(h, 4))]
    d['photos'] = [dict(img=save(u, 1600), thumb=save(t, 600), color=txt(cdesc)) for u, t, cdesc in re.findall(r'<a href="(https://www\.tremron\.com/images/product_gallery/[^"]+)"(?:\s+[\w-]+="[^"]*")*\s*>\s*<div class="cbp-caption-defaultWrap">\s*<img src="([^"]+)"[^>]*>.*?<div class="cbp-l-caption-desc">(.*?)</div>', h, re.S)]
    d['sheets'] = [dict(name=txt(n), pdf=p, img=save(u, 500)) for p, u, n in re.findall(r'<a href="(https://www\.tremron\.com/pdf/data_sheets/[^"]+)"[^>]*>\s*<img src="([^"]+)" alt="([^"]*)"', tab(h, 5))]
    return d


def main():
    out = {}
    for c in COLLS:
        url = URLS.get(c['id'], c['url'])
        try:
            out[c['id']] = parse(c['id'], url)
        except Exception as ex:  # fall back to the shared page if a dedicated one fails
            print('  retry', c['id'], ex); out[c['id']] = parse(c['id'], c['url'])
        d = out[c['id']]
        print(c['id'], '|', d['title'], '| units', len(d['units']), '| colours', sum(len(g['colors']) for g in d['colors']), '| gallery', len(d['gallery']), '| patterns', len(d['patterns']), '| sheets', len(d['sheets']), '| photos', len(d['photos']))
    (HERE / 'tremron.json').write_text(json.dumps(out, indent=1, ensure_ascii=False), encoding='utf-8')


if __name__ == '__main__':
    main()
