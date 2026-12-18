# Usage : python3 scripts/anim-heros.py <golem|assassin|druide|chat> <image 1024x1536> <dossier>
# puis : python3 scripts/anim-heros-pack.py <dossier> src/assets/heroes/anim
# Anime un héros (idle 6 images + dégâts 4 images) en déplaçant des calques
# par pas d'« un pixel d'art » (U pixels source). Rien n'est redessiné.
import sys, json, numpy as np
from PIL import Image
U = 10
CFG = {
 'golem': dict(bands=[650, 900, 1150], extra=[('fist', (780, 640, 1024, 920))],
               eye=lambda r,g,b: (r>200)&(g>150)&(b<120), eyebox=(560, 515, 790, 580)),
 'assassin': dict(bands=[640, 930, 1150], extra=[('braid', (0, 440, 260, 640)), ('fist', (870, 380, 1024, 830))]),
 'druide': dict(bands=[560, 960, 1250], extra=[('fist', (150, 590, 360, 820))]),
 'chat': dict(bands=[590, 1000, 1250], extra=[('braid', (130, 1030, 385, 1270))],
          idle={'braid': ([0,-1,-1,0,1,0], [0]*6)}, hit={'braid': [(-2,0),(-3,0),(-2,0),(-1,0)]}),
}
IDLE = {'feet':[0]*6, 'hips':[0,0,0,0,0,0], 'torso':[0,1,1,1,0,0], 'head':[0,1,2,2,1,0],
        'fist':[0,0,1,1,1,0], 'braid':[0,1,2,2,1,0]}
IDLE_DX = {'braid':[0,0,-1,-1,0,0]}
HIT = [ {'head':(-4,1),'torso':(-3,1),'fist':(-3,0),'braid':(-4,1),'hips':(-1,0),'feet':(0,0)},
        {'head':(-5,2),'torso':(-3,1),'fist':(-4,1),'braid':(-6,2),'hips':(-1,0),'feet':(0,0)},
        {'head':(-3,1),'torso':(-2,1),'fist':(-3,1),'braid':(-4,1),'hips':(-1,0),'feet':(0,0)},
        {'head':(-1,0),'torso':(-1,0),'fist':(-1,0),'braid':(-2,0),'hips':(0,0),'feet':(0,0)} ]
TINT = [((255,245,230),.6), ((255,60,50),.35), None, None]
ORDER = ['feet','hips','torso','fist','braid','head']

def load(path):
    a = np.asarray(Image.open(path).convert('RGBA')).copy()
    a[..., 3] = np.where(a[..., 3] >= 128, 255, 0)
    a[a[..., 3] == 0] = 0
    return a

def labels(a, cfg):
    H, W = a.shape[:2]; y = np.arange(H)[:, None] * np.ones((1, W), int); x = np.arange(W)[None, :] * np.ones((H, 1), int)
    b1, b2, b3 = cfg['bands']
    L = np.full((H, W), 'feet', dtype=object)
    L[y < b3] = 'hips'; L[y < b2] = 'torso'; L[y < b1] = 'head'
    for name, (x0, y0, x1, y1) in cfg.get('extra', []):
        L[(x >= x0) & (x < x1) & (y >= y0) & (y < y1)] = name
    return L

def compose(a, L, off, tint=None, eyemask=None, eyecol=None):
    H, W = a.shape[:2]; out = np.zeros_like(a); op = a[..., 3] > 0
    for name in ORDER:
        dx, dy = off.get(name, (0, 0)); dx *= U; dy *= U
        m = op & (L == name)
        ys, xs = np.nonzero(m); Y, X = ys + dy, xs + dx
        k = (Y >= 0) & (Y < H) & (X >= 0) & (X < W)
        px = a[ys[k], xs[k]].copy()
        if eyemask is not None and eyecol is not None:
            e = eyemask[ys[k], xs[k]]; px[e, :3] = eyecol
        out[Y[k], X[k]] = px
    # comblement : seulement les trous pris en sandwich entre deux pixels pleins (<= 3U)
    full = out[..., 3] > 0; R = 3 * U
    def near(ax, sgn):
        acc = np.zeros_like(full)
        for k in range(1, R + 1): acc |= np.roll(full, sgn * k, axis=ax)
        return acc
    gap = ~full & op & ((near(1, 1) & near(1, -1)) | (near(0, 1) & near(0, -1)))
    for _ in range(R):
        if not gap.any(): break
        for sh, ax in ((1, 0), (1, 1), (-1, 1), (-1, 0)):
            src = np.roll(out, sh, axis=ax); f = gap & (src[..., 3] > 0)
            out[f] = src[f]; gap &= ~f
    if tint:
        col, t = tint; m = (out[..., 3] > 0) & (out[..., :3].astype(int).sum(2) > 120)
        out[m, :3] = (out[m, :3] * (1 - t) + np.array(col) * t).round().astype(np.uint8)
    return out

def main(name, path, outdir):
    cfg = CFG[name]; a = load(path); L = labels(a, cfg)
    eye = None
    if 'eye' in cfg:
        r, g, b = [a[..., i].astype(int) for i in range(3)]
        y0 = cfg['eyebox']; yy, xx = np.indices(r.shape)
        box = (xx >= y0[0]) & (xx < y0[2]) & (yy >= y0[1]) & (yy < y0[3])
        eye = cfg['eye'](r, g, b) & box
        from PIL import ImageFilter
        eye = np.asarray(Image.fromarray(eye.astype(np.uint8)*255).filter(ImageFilter.MaxFilter(7))) > 0
        eye &= box & (r + g + b > 200)
    idle = []
    for f in range(6):
        off = {k: (IDLE_DX.get(k, [0]*6)[f], v[f]) for k, v in IDLE.items()}
        for k, (dxs, dys) in cfg.get('idle', {}).items(): off[k] = (dxs[f], dys[f])
        idle.append(compose(a, L, off, eyemask=eye, eyecol=None))
    hits = [dict(h, **{k: v[f] for k, v in cfg.get('hit', {}).items()}) for f, h in enumerate(HIT)]
    hit = [compose(a, L, hits[f], TINT[f], eye, (255, 144, 41) if f in (1, 2) else None) for f in range(4)]
    for tag, fr in (('idle', idle), ('degats', hit)):
        sheet = np.concatenate(fr, axis=1)
        Image.fromarray(sheet).save(f'{outdir}/{name}-{tag}.png', optimize=True)
main(*sys.argv[1:])
