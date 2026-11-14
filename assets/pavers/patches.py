"""For every Tremron swatch photo (assets/pavers/{id}-{slug}.webp) find 4 joint-free square patches of real paver surface
and save them side by side as {id}-{slug}-p.webp (4 x 160 px). The picker pattern and the 3D studio build each paver from these."""
import glob, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
PAV = sys.argv[1]; P = 160; N = 4
done = 0
for f in sorted(glob.glob(f'{PAV}/*.webp')):
    b = os.path.basename(f)
    if b.endswith(('-t.webp', '-p.webp')) or b.startswith(('installed-', 'belgard-')): continue
    im = Image.open(f).convert('RGB'); W, H = im.size
    g = np.asarray(im.convert('L'), dtype=np.float32)
    bg = nd.median_filter(g, size=max(15, W // 18))
    dark = (g < bg * 0.86) | (g > bg * 1.10)   # dark joints and light sand joints
    lap = np.abs(nd.gaussian_laplace(g, 1.6))  # bevel / edge highlights
    edge = lap > np.percentile(lap, 93)
    # long thin structures only: keep components of the edge map that are long (joint lines), not speckle
    lab, n = nd.label((g < bg * 0.62) if b.startswith('tuscany') else (dark | edge))
    sizes = nd.sum(np.ones_like(g), lab, range(1, n + 1))
    sl = nd.find_objects(lab)
    keep = np.zeros(n + 1, bool)
    for i, s in enumerate(sl):
        if s is None: continue
        h, w = s[0].stop - s[0].start, s[1].stop - s[1].start
        if max(h, w) > W * 0.12: keep[i + 1] = True
    mask = keep[lab]
    mask = nd.binary_dilation(mask, iterations=max(4, W // 60))
    mask[:6, :] = mask[-6:, :] = True; mask[:, :6] = mask[:, -6:] = True
    ii = np.pad(mask.astype(np.int32).cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    def free(x, y, s): return ii[y + s, x + s] - ii[y, x + s] - ii[y + s, x] + ii[y, x] == 0
    picks = []
    if b.startswith('tuscany'):   # small split cobbles: windows whose darkest point is brightest never cross a black joint
        sz = int(min(W, H) * 0.11); lo = nd.minimum_filter(nd.gaussian_filter(g, 2), size=sz, origin=-(sz // 2))
        lo[H - sz:, :] = -1; lo[:, W - sz:] = -1
        for idx in np.argsort(lo, axis=None)[::-1]:
            y, x = divmod(int(idx), W)
            if all(abs(x - a) >= sz or abs(y - c) >= sz for a, c, _ in picks): picks.append((x, y, sz))
            if len(picks) >= N: break
    s = int(min(W, H) * (0.13 if b.startswith('tuscany') else 0.42))
    while len(picks) < N and s >= 24:
        step = max(3, s // 10)
        cands = [(x, y) for y in range(0, H - s, step) for x in range(0, W - s, step) if free(x, y, s)]
        rng = np.random.default_rng(7); rng.shuffle(cands)
        for x, y in cands:
            if len(picks) >= N: break
            if all(abs(x - a) >= ss * .8 or abs(y - c) >= ss * .8 for a, c, ss in picks): picks.append((x, y, s))
        s = int(s * 0.85)
    while len(picks) < N:  # fallback: centre crop
        c = min(W, H) // 4; picks.append((W // 2 - c // 2, H // 2 - c // 2, c))
    out = Image.new('RGB', (P * N, P))
    for k, (x, y, s) in enumerate(picks[:N]):
        out.paste(im.crop((x, y, x + s, y + s)).resize((P, P), Image.LANCZOS), (k * P, 0))
    out.save(f[:-5] + '-p.webp', quality=84, method=6); done += 1
    print(b, [p[2] for p in picks[:N]])
print('patch strips', done)
