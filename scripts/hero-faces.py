# Portraits des héros (icônes 40x40) tirés de leurs nouveaux sprites animés (planches « idle » de la vue arène).
# Usage : python3 scripts/hero-faces.py <dossier des planches *-idle.png> src/assets/heroes
import sys
from PIL import Image
import numpy as np
src, out = sys.argv[1], sys.argv[2]
CROP = {'colosse': (175, 40, 505, 370), 'assassin': (185, 30, 385, 230), 'druide': (55, 0, 335, 280)}
N = 40
for h, box in CROP.items():
    im = Image.open(f'{src}/{h}-idle.png').convert('RGBA'); w = im.size[0] // 6
    fr = im.crop(box)
    a = np.asarray(fr.resize((N, N), Image.BOX)).astype(float)
    al = a[..., 3] > 110
    rgb = np.where(a[..., 3:4] > 0, a[..., :3] / np.maximum(a[..., 3:4], 1) * 255, 0).clip(0, 255)
    img = Image.fromarray(rgb.astype('uint8'), 'RGB').quantize(20, method=Image.Quantize.MEDIANCUT).convert('RGB')
    o = np.dstack([np.asarray(img), np.where(al, 255, 0)]).astype('uint8')
    # contour sombre d'un pixel autour de la silhouette
    m = al.copy(); edge = np.zeros_like(m)
    for dy, dx in ((1,0),(-1,0),(0,1),(0,-1)): edge |= np.roll(np.roll(m, dy, 0), dx, 1)
    edge &= ~m; edge[0,:]=edge[-1,:]=False; edge[:,0]=edge[:,-1]=False
    o[edge] = (20, 16, 31, 255)
    Image.fromarray(o, 'RGBA').save(f'{out}/{h}-face.png', optimize=True)
# yeux de l'Assassin : trop fins pour survivre à la réduction, on les repose à la main
im = Image.open(f'{out}/assassin-face.png').convert('RGBA'); p = im.load()
for x, y in ((21, 22), (22, 22), (28, 22), (29, 22)): p[x, y] = (255, 120, 200, 255)
for x, y in ((21, 21), (29, 21)): p[x, y] = (255, 220, 240, 255)
im.save(f'{out}/assassin-face.png', optimize=True)
