import sys, json, numpy as np
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
SPEC = {'golem': ('colosse', 330), 'assassin': ('assassin', 290), 'druide': ('druide', 300), 'chat': ('agent', 300)}
R = 2  # résolution = 2x la taille affichée
meta = {}
for name, (gid, h) in SPEC.items():
    idle = np.asarray(Image.open(f'{src}/{name}-idle.png')); hit = np.asarray(Image.open(f'{src}/{name}-degats.png'))
    fr = [idle[:, i*1024:(i+1)*1024] for i in range(6)] + [hit[:, i*1024:(i+1)*1024] for i in range(4)]
    al = np.max([f[..., 3] for f in fr], axis=0) > 0
    ys, xs = np.nonzero(al); x0, x1, y0, y1 = xs.min(), xs.max()+1, ys.min(), ys.max()+1
    s = h * R / (y1 - y0); W, H = round((x1-x0)*s), h*R
    def sheet(frames, n):
        out = Image.new('RGBA', (W*n, H))
        for i, f in enumerate(frames):
            out.paste(Image.fromarray(f[y0:y1, x0:x1]).resize((W, H), Image.BOX), (i*W, 0))
        a = np.asarray(out).copy(); a[..., 3] = np.where(a[..., 3] >= 128, 255, 0); a[a[..., 3] == 0] = 0
        out = Image.fromarray(a)
        q = out.quantize(colors=255, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        return q
    sheet(fr[:6], 6).save(f'{dst}/{gid}-idle.png', optimize=True)
    sheet(fr[6:], 4).save(f'{dst}/{gid}-hit.png', optimize=True)
    meta[gid] = {'w': W // R, 'h': h}
print(json.dumps(meta))
