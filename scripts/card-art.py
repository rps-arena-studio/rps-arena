# Illustrations des cartes en pixel art (62x88 pixels, affichées en x2 : elles remplissent toute la carte).
# Usage : python3 scripts/card-art.py src/assets/cards
# Tout est dessiné par le code (formes, ombrage, trame, contour) : aucune image externe.
import sys, math, random
from PIL import Image, ImageDraw

W, H = 62, 88
K = (20, 16, 31)
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def c(h):
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


class Art:
    def __init__(s, seed=1):
        s.img = Image.new('RGBA', (W, H), (0, 0, 0, 255)); s.p = s.img.load(); s.r = random.Random(seed)

    # --- fonds ---
    def grad(s, stops, y0=0, y1=H, x0=0, x1=W, steps=None):
        """Dégradé vertical tramé (Bayer) entre plusieurs couleurs."""
        stops = [c(x) if isinstance(x, str) else x for x in stops]
        n = steps or (len(stops) - 1) * 4
        pal = [mix(stops[min(int(i / n * (len(stops) - 1)), len(stops) - 2)], stops[min(int(i / n * (len(stops) - 1)), len(stops) - 2) + 1],
                   (i / n * (len(stops) - 1)) % 1 if i < n else 1) for i in range(n + 1)]
        for y in range(y0, y1):
            t = (y - y0) / max(1, y1 - y0 - 1) * n
            i = int(t); f = t - i
            for x in range(x0, x1):
                k = i + (1 if f * 16 > BAYER[y % 4][x % 4] + .5 else 0)
                s.p[x, y] = pal[min(k, n)] + (255,)

    def glow(s, cx, cy, r, col, strength=.6):
        """Halo radial tramé, additif."""
        col = c(col)
        for y in range(max(0, int(cy - r)), min(H, int(cy + r + 1))):
            for x in range(max(0, int(cx - r)), min(W, int(cx + r + 1))):
                d = math.hypot(x - cx, y - cy) / r
                if d >= 1: continue
                t = (1 - d) * strength
                q = round(t * 4) / 4 if (t * 4) % 1 * 16 < BAYER[y % 4][x % 4] else math.ceil(t * 4) / 4
                o = s.p[x, y]
                s.p[x, y] = mix(o[:3], col, min(1, q)) + (255,)

    def stars(s, n, col='#ffffff', y1=H, col2=None):
        for _ in range(n):
            x, y = s.r.randrange(W), s.r.randrange(y1)
            s.p[x, y] = c(col2 if col2 and s.r.random() < .5 else col) + (255,)

    # --- formes ---
    @staticmethod
    def mask(*shapes):
        m = Image.new('1', (W, H), 0); d = ImageDraw.Draw(m)
        for sh in shapes:
            kind, *a = sh
            if kind == 'e': x0, y0, x1, y1 = a[0]; d.ellipse((x0, y0, x1, y1), fill=1)
            elif kind == 'r': d.rectangle(a[0], fill=1)
            elif kind == 'p': d.polygon(a[0], fill=1)
            elif kind == 'l': d.line(a[0], fill=1, width=a[1] if len(a) > 1 else 1)
            elif kind == '-e': d.ellipse(a[0], fill=0)
            elif kind == '-p': d.polygon(a[0], fill=0)
            elif kind == '-r': d.rectangle(a[0], fill=0)
        return m

    def paint(s, m, base, light=None, dark=None, lw=1, dw=2, edge=K, ldir=(-1, -1), tex=None):
        """Remplit le masque : couleur de base, liseré clair côté lumière, ombre côté opposé, contour."""
        mp = m.load(); base = c(base); light = c(light) if light else None; dark = c(dark) if dark else None
        inside = lambda x, y: 0 <= x < W and 0 <= y < H and mp[x, y]
        lx, ly = ldir
        for y in range(H):
            for x in range(W):
                if not mp[x, y]: continue
                col = base
                if dark and any(not inside(x - lx * k, y - ly * k) for k in range(1, dw + 1)): col = dark
                if light and any(not inside(x + lx * k, y + ly * k) for k in range(1, lw + 1)): col = light
                if tex and tex(x, y): col = c(tex(x, y)) if isinstance(tex(x, y), str) else col
                if edge and not all(inside(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))): col = c(edge) if isinstance(edge, str) else edge
                s.p[x, y] = col + (255,)

    def px(s, pts, col):
        col = c(col)
        for x, y in pts:
            if 0 <= x < W and 0 <= y < H: s.p[x, y] = col + (255,)

    def line(s, pts, col, w=1):
        d = ImageDraw.Draw(s.img); d.line(pts, fill=c(col) + (255,), width=w)

    def save(s, path):
        s.img.convert('RGB').save(path, optimize=True)


# ---------------------------------------------------------------- cartes
def golem():
    a = Art(3)
    a.grad(['#1c1030', '#5a1e4a', '#c8483a', '#ffb04a'], 0, 62)
    a.glow(31, 50, 18, '#ffe15a', .5)
    a.stars(10, '#ffd0e0', 22)
    a.paint(a.mask(('p', [(0, 52), (6, 44), (14, 44), (18, 50), (26, 50), (30, 56), (62, 56), (62, 62), (0, 62)]),
                   ('p', [(40, 56), (44, 46), (54, 46), (58, 52), (62, 52), (62, 60), (40, 60)])), '#6a2a3a', '#8a3a44', None, edge=None)
    a.grad(['#7a3420', '#3a1810', '#1c0c0a'], 60, H)
    for y in range(60, H, 5): a.line([(a.r.randrange(W), y), (a.r.randrange(W), y + 2)], '#2a120c')
    rough = lambda x, y: '#b05a22' if BAYER[y % 4][x % 4] == 0 and (x * 3 + y * 5) % 7 < 3 else None
    rock = lambda pts, lw=2, dw=3: a.paint(a.mask(('p', pts)), '#d8742a', '#ffb066', '#7a3012', lw=lw, dw=dw, tex=rough)
    # jambes trapues
    rock([(18, 62), (28, 60), (30, 76), (27, 82), (15, 82), (16, 72)])
    rock([(34, 60), (45, 62), (47, 74), (48, 82), (36, 82), (33, 76)])
    # tronc massif, penché en avant
    rock([(12, 36), (22, 28), (42, 28), (52, 36), (50, 56), (42, 66), (20, 66), (12, 56)], 2, 4)
    for pts in ([(20, 40), (24, 46), (22, 52)], [(40, 44), (36, 50)], [(28, 58), (34, 60)], [(44, 36), (48, 40)]):
        a.line(pts, '#6a2a10')
    # bras jusqu'au sol, poings énormes
    rock([(4, 36), (14, 32), (18, 44), (14, 58), (6, 58), (2, 48)])
    rock([(58, 36), (48, 32), (44, 44), (48, 58), (56, 58), (60, 48)])
    rock([(0, 58), (6, 54), (16, 56), (18, 66), (12, 72), (2, 70)], 2, 2)
    rock([(62, 58), (56, 54), (46, 56), (44, 66), (50, 72), (60, 70)], 2, 2)
    a.line([(5, 62), (13, 62)], '#6a2a10'); a.line([(49, 62), (57, 62)], '#6a2a10')
    # tête rocheuse enfoncée dans les épaules
    rock([(22, 22), (28, 16), (38, 17), (42, 24), (40, 32), (24, 32)], 2, 2)
    a.paint(a.mask(('p', [(24, 24), (40, 24), (39, 28), (25, 28)])), '#14101f', edge=None)
    a.px([(27, 26), (28, 26), (35, 26), (36, 26)], '#ffe15a'); a.glow(31, 26, 6, '#ffe15a', .3)
    # mousse et cristaux sur le dos
    for x, y in ((16, 30), (22, 27), (44, 29), (50, 33), (8, 34), (54, 36)):
        a.paint(a.mask(('e', (x - 3, y - 2, x + 3, y + 1))), '#5fbf6a', '#a8f5c0', '#2a7a40', edge=K)
    for x, y, h in ((47, 30, 7), (51, 34, 5), (13, 32, 5)):
        a.paint(a.mask(('p', [(x - 2, y), (x, y - h), (x + 2, y)])), '#ffe15a', '#fff6c0', '#d89a1c')
    a.px([(31, 44), (30, 45), (32, 45), (29, 46), (33, 46), (30, 47), (32, 47), (31, 48)], '#ffe15a')
    a.glow(31, 46, 5, '#ffe15a', .35)
    return a


def dryade():
    a = Art(5)
    a.grad(['#06140e', '#0f3a24', '#1f6a3a', '#2a8a48'], 0, 66)
    for x, w in ((2, 5), (14, 3), (44, 4), (55, 5)):  # troncs
        a.paint(a.mask(('r', (x, 0, x + w, 66))), '#10301c', '#1a4a2a', '#081a10', edge=None)
    for x in range(0, W, 2):  # rayons de lumière
        for y in range(0, 60):
            if (x + y // 2) % 18 < 3 and BAYER[y % 4][x % 4] < 5: a.p[x, y] = mix(a.p[x, y][:3], c('#c8ffb0'), .25) + (255,)
    a.grad(['#2a7a3a', '#14401e', '#0a2010'], 66, H)
    for i in range(40):
        x, y = a.r.randrange(W), a.r.randrange(66, H)
        a.line([(x, y), (x + a.r.choice((-1, 0, 1)), y - 3)], a.r.choice(['#3aa04a', '#5fbf6a']))
    a.glow(32, 46, 22, '#a8f5c0', .3)
    # pattes
    for x0, x1 in ((20, 18), (25, 26), (38, 37), (43, 45)):
        a.paint(a.mask(('l', [(x0, 56), (x1, 70), (x1, 76)], 3)), '#3a8a4a', '#6fcf7a', '#1f5a2c', edge=K)
        a.px([(x1 - 1, 77), (x1, 77), (x1 + 1, 77)], '#2a1810')
    # corps de faon couvert de mousse
    a.paint(a.mask(('e', (16, 44, 48, 62))), '#4fb060', '#9ae8a0', '#1f6a34', lw=2, dw=3,
            tex=lambda x, y: '#c8ffd0' if (x * 7 + y * 3) % 23 == 0 and y < 54 else None)
    # cou + tête
    a.paint(a.mask(('p', [(18, 50), (14, 36), (20, 33), (25, 48)])), '#4fb060', '#9ae8a0', '#1f6a34')
    a.paint(a.mask(('e', (8, 26, 23, 40)), ('e', (3, 32, 13, 41))), '#5fc070', '#b0f5b8', '#2a7a40', lw=2)
    a.paint(a.mask(('e', (3, 34, 7, 38))), '#14101f', edge=None)
    a.paint(a.mask(('e', (11, 30, 16, 35))), '#14101f', edge=None); a.px([(12, 31), (13, 31)], '#ffffff')
    a.px([(5, 39), (6, 39), (7, 40)], '#2a7a40')
    a.paint(a.mask(('p', [(18, 30), (24, 26), (21, 33)])), '#2fd27a', '#a8f5c0', '#16824a')  # oreille
    # bois en branches feuillues
    for pts in ([(14, 29), (12, 20), (8, 14)], [(12, 22), (16, 16)], [(17, 29), (21, 18), (26, 12)], [(20, 21), (25, 20)]):
        a.line(pts, '#6b4128')
    for x, y in ((8, 13), (6, 15), (16, 15), (26, 11), (28, 13), (25, 19), (11, 19), (22, 16)):
        a.paint(a.mask(('e', (x - 2, y - 1, x + 2, y + 2))), '#2fd27a', '#a8f5c0', '#16824a', edge=None, dw=1)
    # crinière de feuilles le long du dos
    for x in range(22, 46, 4):
        a.paint(a.mask(('p', [(x, 46), (x + 3, 40), (x + 5, 46)])), '#2fd27a', '#a8f5c0', '#16824a')
    # queue-feuille
    a.paint(a.mask(('p', [(46, 48), (54, 42), (52, 50)])), '#2fd27a', '#a8f5c0', '#16824a')
    for _ in range(14):  # lucioles
        x, y = a.r.randrange(W), a.r.randrange(4, 70)
        a.px([(x, y)], '#ffe15a'); a.glow(x, y, 2.5, '#ffe15a', .4)
    return a


def faucheur():
    a = Art(7)
    a.grad(['#12061a', '#3a0c34', '#7a1650', '#a82a5a'], 0, 70)
    a.stars(18, '#ffd6ea', 40)
    a.paint(a.mask(('e', (24, 4, 58, 38))), '#ffd6ea', '#ffffff', '#e8a6c6', lw=2, dw=3, edge=None)
    for x, y, r in ((44, 14, 3), (36, 26, 2), (50, 28, 2)):
        a.paint(a.mask(('e', (x - r, y - r, x + r, y + r))), '#e8a6c6', None, '#d088b0', edge=None)
    a.glow(41, 21, 26, '#ff9ccc', .25)
    a.grad(['#2a0820', '#14040f'], 70, H)
    for i in range(45):  # hautes herbes
        x = a.r.randrange(W); h = a.r.randrange(6, 20)
        a.line([(x, H), (x + a.r.choice((-2, -1, 1, 2)), H - h)], a.r.choice(['#3a0a2a', '#4a1236', '#1c0614']))
    # abdomen
    a.paint(a.mask(('e', (30, 48, 50, 76))), '#d82a7a', '#ff9ccc', '#7a0e44', lw=2, dw=3,
            tex=lambda x, y: '#a8165c' if y % 5 == 0 else None)
    # pattes arrière
    for pts in ([(34, 60), (26, 70), (24, 84)], [(44, 62), (52, 72), (54, 84)], [(38, 64), (36, 74), (32, 84)]):
        a.line(pts, '#14101f', 3); a.line(pts, '#a8165c', 1)
    # thorax
    a.paint(a.mask(('p', [(26, 30), (30, 28), (36, 50), (31, 52)])), '#ff3d96', '#ff9ccc', '#a8165c', lw=1, dw=2)
    # tête triangulaire + gros yeux
    a.paint(a.mask(('p', [(18, 18), (32, 16), (25, 30)])), '#ff3d96', '#ff9ccc', '#a8165c')
    a.paint(a.mask(('e', (16, 15, 22, 21))), '#ffe15a', '#ffffff', '#d89a1c')
    a.paint(a.mask(('e', (28, 13, 34, 19))), '#ffe15a', '#ffffff', '#d89a1c')
    a.px([(19, 18), (31, 16)], '#14101f')
    a.line([(21, 15), (14, 4)], '#ff9ccc'); a.line([(29, 13), (34, 2)], '#ff9ccc')  # antennes
    # bras faucheurs : lames levées
    a.paint(a.mask(('p', [(27, 34), (14, 30), (12, 34), (26, 38)])), '#ff3d96', '#ff9ccc', '#a8165c')
    a.paint(a.mask(('p', [(14, 30), (4, 18), (2, 8), (6, 16), (16, 30)]), ('p', [(12, 33), (4, 22), (3, 14), (9, 26), (15, 32)])),
            '#e6e0ff', '#ffffff', '#9a8ac0', lw=1, dw=1)
    a.paint(a.mask(('p', [(31, 36), (44, 30), (46, 34), (32, 40)])), '#ff3d96', '#ff9ccc', '#a8165c')
    a.paint(a.mask(('p', [(44, 30), (54, 18), (59, 8), (56, 18), (46, 32)]), ('p', [(46, 33), (55, 23), (58, 15), (53, 27), (47, 34)])),
            '#e6e0ff', '#ffffff', '#9a8ac0', lw=1, dw=1)
    a.px([(3, 9), (58, 9), (4, 12)], '#ffffff')
    return a


def sentinelle():
    a = Art(9)
    a.grad(['#0e1230', '#1e2858', '#34407a'], 0, 64)
    for y in range(4, 64, 7):  # mur de forteresse
        off = 0 if (y // 7) % 2 else 6
        a.line([(0, y), (W, y)], '#141a40')
        for x in range(off, W, 12): a.line([(x, y), (x, y + 6)], '#141a40')
    a.paint(a.mask(('r', (8, 6, 18, 26)), ('r', (44, 6, 54, 26))), '#0a0e24', None, None, edge=None)
    a.px([(13, 14), (49, 14)], '#ffe15a'); a.glow(13, 14, 4, '#ffb04a', .4); a.glow(49, 14, 4, '#ffb04a', .4)
    a.grad(['#3a3e5a', '#22243a', '#121320'], 64, H)
    for x in range(0, W, 9): a.line([(x, 64), (x - 6, H)], '#191a2c')
    a.glow(31, 46, 26, '#7fd8ff', .3)
    # pattes (6)
    for pts in ([(16, 54), (8, 60), (6, 70)], [(14, 62), (6, 70), (4, 78)], [(18, 66), (12, 76), (12, 82)],
                [(46, 54), (54, 60), (56, 70)], [(48, 62), (56, 70), (58, 78)], [(44, 66), (50, 76), (50, 82)]):
        a.line(pts, '#14101f', 3); a.line(pts, '#5a64c8', 1)
    # tête + mandibules sous la carapace
    a.paint(a.mask(('e', (22, 62, 40, 76))), '#3a4290', '#7f8cd8', '#1e2458')
    a.paint(a.mask(('p', [(24, 72), (20, 80), (27, 75)]), ('p', [(38, 72), (42, 80), (35, 75)])), '#c9d0ff', '#ffffff', '#5a64c8')
    a.px([(27, 67), (28, 67), (34, 67), (35, 67)], '#7fd8ff'); a.glow(28, 67, 3, '#7fd8ff', .5); a.glow(34, 67, 3, '#7fd8ff', .5)
    # carapace-bouclier
    shell = a.mask(('e', (10, 22, 52, 68)))
    a.paint(shell, '#6a78c8', '#c9d0ff', '#2e3680', lw=2, dw=4,
            tex=lambda x, y: '#8f9ce0' if (x - 31) ** 2 / 300 + (y - 36) ** 2 / 120 < 1 and BAYER[y % 4][x % 4] < 6 else None)
    a.line([(31, 23), (31, 67)], '#14101f')
    a.paint(a.mask(('r', (12, 44, 50, 47))), '#d89a1c', '#ffe15a', '#8a5a10')  # cerclage doré
    for x in (16, 24, 38, 46): a.px([(x, 45)], '#fff6c0')
    # corne
    a.paint(a.mask(('p', [(28, 24), (31, 8), (34, 24)])), '#c9d0ff', '#ffffff', '#5a64c8')
    # emblème : bouclier doré
    a.paint(a.mask(('p', [(26, 30), (36, 30), (36, 36), (31, 41), (26, 36)])), '#ffe15a', '#fff6c0', '#d89a1c')
    return a


def eclair():
    a = Art(11)
    a.grad(['#04081a', '#0e1c48', '#1e3a78', '#284c90'], 0, H)
    for x, y, r in ((6, 6, 12), (22, 2, 14), (42, 4, 13), (58, 8, 12), (32, 10, 10), (14, 14, 9), (50, 16, 9)):
        a.paint(a.mask(('e', (x - r, y - r // 2 - 2, x + r, y + r // 2 + 2))), '#3a4a7a', '#5a6aa0', '#222c58', edge=None)
    for _ in range(40):  # pluie
        x, y = a.r.randrange(W), a.r.randrange(18, H)
        a.line([(x, y), (x - 1, y + 3)], '#3a5aa0')
    a.grad(['#1a2850', '#0c1430'], 76, H)
    bolt = [(36, 14), (24, 38), (32, 38), (20, 62), (30, 60), (18, 80), (44, 50), (34, 52), (46, 30), (36, 30), (44, 14)]
    a.glow(31, 48, 30, '#7fd8ff', .45)
    a.glow(26, 78, 12, '#ffffff', .6)
    a.paint(a.mask(('p', bolt)), '#ffe15a', '#ffffff', '#d89a1c', lw=2, dw=2)
    a.paint(a.mask(('p', [(36, 20), (29, 36), (35, 36), (26, 58)])), '#ffffff', edge=None)
    for ang in range(0, 360, 30):  # éclats à l'impact
        r1, r2 = 4, 9 + (ang % 60) // 15
        a.line([(19 + r1 * math.cos(math.radians(ang)), 80 + r1 * math.sin(math.radians(ang)) * .5),
                (19 + r2 * math.cos(math.radians(ang)), 80 + r2 * math.sin(math.radians(ang)) * .5)], '#ffe15a')
    a.line([(46, 30), (54, 24), (58, 26)], '#b0e8ff'); a.line([(24, 38), (12, 44), (8, 42)], '#b0e8ff')
    return a


def bouclier():
    a = Art(13)
    a.grad(['#06122a', '#10285a', '#1a3e80', '#10285a'], 0, H)
    a.glow(31, 44, 30, '#7fd8ff', .55)
    for r in (27, 22):  # anneaux de runes
        for t in range(0, 360, 6):
            x, y = 31 + r * math.cos(math.radians(t)), 44 + r * math.sin(math.radians(t)) * 1.1
            if (t // 6) % 3: a.px([(round(x), round(y))], '#7fd8ff' if r == 27 else '#b0e8ff')
    for t in range(0, 360, 45):
        x, y = 31 + 27 * math.cos(math.radians(t)), 44 + 27 * 1.1 * math.sin(math.radians(t))
        a.paint(a.mask(('p', [(x, y - 2), (x + 2, y), (x, y + 2), (x - 2, y)])), '#ffffff', edge=None)
    shield = [(14, 22), (31, 16), (48, 22), (46, 48), (31, 70), (16, 48)]
    a.paint(a.mask(('p', shield)), '#d89a1c', '#ffe15a', '#8a5a10', lw=2, dw=2)
    a.paint(a.mask(('p', [(18, 25), (31, 20), (44, 25), (42, 47), (31, 64), (20, 47)])), '#2f86c8', '#7fd8ff', '#1a4a80', lw=2, dw=3)
    a.paint(a.mask(('p', [(31, 20), (44, 25), (42, 47), (31, 64)])), '#2670b0', None, '#1a4a80', edge=None, dw=3)
    a.glow(31, 40, 10, '#ffffff', .4)
    a.paint(a.mask(('p', [(31, 26), (34, 37), (42, 40), (34, 43), (31, 56), (28, 43), (20, 40), (28, 37)])), '#ffffff', '#ffffff', '#b0e8ff', dw=1)
    a.px([(22, 27), (23, 26), (24, 26)], '#ffffff')
    a.stars(12, '#b0e8ff', H)
    return a


def feinte():
    a = Art(15)
    a.grad(['#14062a', '#3a1462', '#5a2a8a', '#2a0c48'], 0, H)
    for k in range(3):  # spirale d'illusion
        for t in range(0, 720, 4):
            r = t / 720 * 30 + k * 3
            x, y = 31 + r * math.cos(math.radians(t + k * 120)), 44 + r * math.sin(math.radians(t + k * 120))
            a.px([(round(x), round(y))], '#7a3ab0' if k else '#9a5ad0')
    a.glow(31, 44, 22, '#dcbcff', .35)
    # reflets fantômes du masque, décalés
    for dx, col, dk in ((-12, '#5a3a8a', '#3a1a6a'), (12, '#6a4a9a', '#3a1a6a')):
        a.paint(a.mask(('e', (18 + dx, 26, 44 + dx, 58))), col, None, dk, edge='#2a0c48')
    # le masque à deux visages : moitié rieuse, moitié sombre
    face = [(16, 26), (24, 22), (31, 24), (38, 22), (46, 26), (45, 40), (40, 52), (31, 60), (22, 52), (17, 40)]
    a.paint(a.mask(('p', face)), '#f0eaff', '#ffffff', '#aab4ff', lw=2, dw=3)
    a.paint(a.mask(('p', [(31, 24), (38, 22), (46, 26), (45, 40), (40, 52), (31, 60)])), '#3a1a6a', '#5e4c94', '#1a0c34', edge=None)
    a.line([(31, 23), (31, 60)], '#14101f')
    a.paint(a.mask(('p', [(20, 34), (28, 32), (27, 37), (21, 37)])), '#14101f', edge=None)
    a.paint(a.mask(('p', [(34, 32), (42, 34), (41, 37), (35, 37)])), '#14101f', edge=None)
    a.px([(24, 35)], '#ffffff'); a.px([(38, 35), (39, 35)], '#ff3d96'); a.glow(38, 35, 3, '#ff3d96', .5)
    a.line([(20, 31), (27, 29)], '#5a64c8'); a.line([(35, 29), (42, 31)], '#ff9ccc')
    a.line([(21, 44), (24, 48), (29, 49)], '#14101f')  # sourire
    a.line([(33, 49), (38, 48), (41, 45)], '#ff9ccc')  # rictus
    a.paint(a.mask(('e', (19, 40, 23, 43))), '#ff9ccc', edge=None)
    for x, y in ((8, 14), (54, 14), (8, 70), (54, 72)):  # cartes qui tournoient
        a.paint(a.mask(('p', [(x - 3, y - 4), (x + 3, y - 4), (x + 3, y + 4), (x - 3, y + 4)])), '#f0eaff', None, '#aab4ff')
        a.px([(x, y - 1), (x - 1, y), (x + 1, y), (x, y + 1)], '#ff3d96')
    a.stars(16, '#dcbcff', H, '#ffffff')
    return a


def embuscade():
    a = Art(17)
    a.grad(['#06040e', '#140c24', '#1e1636'], 0, 50)
    a.stars(12, '#aab4ff', 22)
    # buissons sombres avec des yeux
    a.paint(a.mask(('e', (-8, 22, 24, 54)), ('e', (14, 18, 48, 52)), ('e', (40, 24, 72, 56))), '#0e2418', '#16361f', '#081610', edge=None)
    for x, y in ((10, 34), (16, 34), (44, 38), (50, 38), (28, 28), (33, 28)):
        a.px([(x, y), (x + 1, y)], '#ff4d6d'); a.glow(x, y, 3, '#ff4d6d', .45)
    a.grad(['#1a3020', '#0e1c12', '#08100a'], 50, H)
    for i in range(60):
        x, y = a.r.randrange(W), a.r.randrange(52, H)
        a.line([(x, y), (x + a.r.choice((-1, 0, 1)), y - 4)], a.r.choice(['#24502c', '#2a6a34', '#16361f']))
    a.glow(31, 70, 20, '#aab4ff', .25)
    # piège à mâchoires ouvert
    a.paint(a.mask(('e', (8, 64, 54, 82))), '#5e4c94', '#8f62d8', '#2e2454', dw=2)
    a.paint(a.mask(('e', (14, 67, 48, 79))), '#1e1636', edge=None)
    a.paint(a.mask(('r', (26, 68, 36, 76))), '#c9c9d6', '#ffffff', '#6c6a80')  # plaque
    a.paint(a.mask(('p', [(8, 72), (12, 52), (50, 52), (54, 72), (48, 70), (46, 58), (16, 58), (14, 70)])), '#c9c9d6', '#ffffff', '#6c6a80')
    for x in range(16, 47, 5):  # dents
        a.paint(a.mask(('p', [(x, 58), (x + 2, 64), (x + 4, 58)])), '#ffffff', None, '#c9c9d6', edge=K)
    for x in range(14, 50, 5):
        a.paint(a.mask(('p', [(x, 78), (x + 2, 72), (x + 4, 78)])), '#ffffff', None, '#c9c9d6', edge=K)
    a.paint(a.mask(('e', (6, 68, 12, 74)), ('e', (50, 68, 56, 74))), '#8f62d8', '#dcbcff', '#2e2454')  # ressorts
    a.line([(56, 74), (60, 80), (62, 78)], '#6c6a80')
    return a


def charge():
    a = Art(19)
    a.grad(['#2a0e0a', '#6a2a14', '#c85a1c', '#ff9a3a'], 0, 64)
    for y in range(4, 60, 3):  # traînées de vitesse
        x = a.r.randrange(-10, W); a.line([(x, y), (x + a.r.randrange(6, 16), y - 6)], '#ffb066' if y % 2 else '#a83a14')
    a.grad(['#5a2a14', '#3a1a0c', '#1c0c06'], 64, H)
    a.glow(31, 66, 26, '#ffe15a', .5)
    # cratère + fissures
    a.paint(a.mask(('e', (6, 60, 56, 76))), '#2a120a', '#7a3a1c', '#14080a', edge=None, ldir=(0, 1))
    for pts in ([(10, 70), (2, 76), (0, 84)], [(52, 70), (60, 78)], [(31, 75), (28, 84), (31, H)], [(20, 74), (14, 86)], [(42, 74), (48, 86)]):
        a.line(pts, '#ffe15a')
    # rochers projetés
    for x, y, r in ((6, 46, 4), (56, 42, 5), (12, 30, 3), (50, 26, 3), (4, 60, 3), (58, 58, 3), (20, 52, 2), (44, 50, 2)):
        a.paint(a.mask(('p', [(x - r, y), (x - r // 2, y - r), (x + r, y - r // 2), (x + r // 2, y + r)])), '#d8742a', '#ffc27a', '#6a2a10')
    # poing de pierre qui s'écrase
    a.paint(a.mask(('p', [(20, 0), (42, 0), (44, 30), (18, 30)])), '#b85a22', '#e88a3a', '#6a2a10', lw=2, dw=3)
    a.paint(a.mask(('e', (12, 26, 50, 66))), '#d8742a', '#ffc27a', '#8a3a16', lw=2, dw=4)
    for x in (20, 28, 36):  # jointures
        a.paint(a.mask(('e', (x, 52, x + 9, 66))), '#e0802e', '#ffc27a', '#8a3a16', dw=2)
    a.paint(a.mask(('e', (8, 36, 20, 52))), '#e0802e', '#ffc27a', '#8a3a16')  # pouce
    a.line([(24, 36), (30, 42)], '#6a2a10'); a.line([(38, 34), (42, 40)], '#6a2a10'); a.line([(26, 6), (30, 14)], '#6a2a10')
    a.px([(30, 40), (31, 41), (32, 40), (31, 39)], '#ffe15a')
    return a


def carapace():
    a = Art(21)
    a.grad(['#140a06', '#3a1e0e', '#6a3618', '#3a1e0e'], 0, H)
    a.glow(31, 40, 30, '#ffb04a', .45)
    # socle de pierre
    a.paint(a.mask(('p', [(12, 70), (50, 70), (54, 80), (8, 80)])), '#6c6a80', '#c9c9d6', '#3a384a', ldir=(0, -1))
    a.paint(a.mask(('r', (8, 80, 54, 86))), '#3a384a', '#6c6a80', '#22202e')
    a.paint(a.mask(('e', (14, 66, 48, 74))), '#ffb04a', '#fff6c0', '#d87a1c', edge=None)
    # carapace flottante, hexagones
    a.paint(a.mask(('e', (8, 22, 54, 62))), '#b85a22', '#ffb066', '#5a2410', lw=2, dw=4)
    hexes = [(31, 40), (22, 34), (40, 34), (22, 48), (40, 48), (31, 28), (31, 54), (14, 41), (48, 41)]
    for x, y in hexes:
        a.paint(a.mask(('p', [(x - 4, y), (x - 2, y - 4), (x + 2, y - 4), (x + 4, y), (x + 2, y + 4), (x - 2, y + 4)])),
                '#e0802e', '#ffc27a', '#8a3a16', dw=1)
    a.paint(a.mask(('p', [(27, 40), (29, 36), (33, 36), (35, 40), (33, 44), (29, 44)])), '#ffe15a', '#fff6c0', '#d89a1c', edge=None)
    a.paint(a.mask(('r', (6, 40, 56, 43))), '#d89a1c', '#ffe15a', '#8a5a10')
    for _ in range(18):  # poussière dorée
        x, y = a.r.randrange(4, 58), a.r.randrange(14, 70)
        a.px([(x, y)], '#ffe15a')
    return a


def dague():
    a = Art(23)
    a.grad(['#0a0414', '#24082e', '#4a0e40', '#24082e'], 0, H)
    a.stars(20, '#ffd6ea', H, '#ffffff')
    a.paint(a.mask(('e', (40, 4, 58, 22)), ('-e', (44, 2, 62, 18))), '#ffe8f4', None, None, edge=None)  # croissant
    # traînée rose
    for k in range(14):
        x, y = 6 + k * 2, 80 - k * 2
        a.paint(a.mask(('e', (x - 3 + k // 4, y - 3 + k // 4, x + 3 - k // 4, y + 3 - k // 4))), '#ff3d96' if k % 2 else '#a8165c', edge=None)
    for i in range(6): a.line([(4 + i * 3, 86 - i), (24 + i * 3, 66 - i)], '#ff9ccc')
    a.glow(36, 46, 20, '#ff9ccc', .4)
    # lame en diagonale
    a.paint(a.mask(('p', [(28, 56), (52, 22), (56, 18), (55, 24), (32, 60)])), '#e6e0ff', '#ffffff', '#8a7ab0', lw=1, dw=2)
    a.line([(31, 57), (53, 22)], '#ffffff')
    a.paint(a.mask(('p', [(22, 52), (26, 48), (38, 60), (34, 64)])), '#a8165c', '#ff3d96', '#5a0a30')  # garde
    a.paint(a.mask(('p', [(26, 60), (30, 62), (20, 74), (16, 72)])), '#3a1a3a', '#6a2a5a', '#14101f')  # poignée
    a.line([(20, 66), (24, 68)], '#ff3d96'); a.line([(22, 63), (26, 65)], '#ff3d96')
    a.paint(a.mask(('e', (12, 72, 18, 78))), '#ff3d96', '#ff9ccc', '#a8165c')
    a.px([(56, 18), (57, 17), (55, 16), (58, 19)], '#ffffff')
    return a


def jumelles():
    a = Art(25)
    a.grad(['#14061e', '#3a0c3a', '#6a1450', '#2a0828'], 0, H)
    a.glow(31, 44, 28, '#ff3d96', .5)
    for t in range(0, 360, 20):  # éclats
        x1, y1 = 31 + 29 * math.cos(math.radians(t)), 44 + 33 * math.sin(math.radians(t))
        a.line([(31 + 18 * math.cos(math.radians(t)), 44 + 20 * math.sin(math.radians(t))), (x1, y1)], '#ff9ccc' if t % 40 else '#a8165c')
    # deux lames courbes en croix
    for flip in (1, -1):
        f = lambda x: 31 + (x - 31) * flip
        blade = [(f(12), 72), (f(16), 70), (f(46), 16), (f(52), 8), (f(50), 18), (f(20), 76)]
        a.paint(a.mask(('p', blade)), '#e6e0ff', '#ffffff', '#8a7ab0', lw=1, dw=2)
        a.paint(a.mask(('p', [(f(10), 64), (f(14), 62), (f(24), 74), (f(20), 76)])), '#d89a1c', '#ffe15a', '#8a5a10')
        a.paint(a.mask(('p', [(f(14), 74), (f(17), 76), (f(10), 84), (f(7), 82)])), '#2e2454', '#5e4c94', '#14101f')
        a.px([(round(f(7)), 84), (round(f(6)), 85)], '#ff3d96')
    a.paint(a.mask(('p', [(31, 38), (35, 43), (31, 48), (27, 43)])), '#ff3d96', '#ff9ccc', '#a8165c')
    a.stars(10, '#ffd6ea', H)
    return a


def ronces():
    a = Art(27)
    a.grad(['#060e08', '#0f2a16', '#1a4a24', '#0f2a16'], 0, H)
    a.glow(31, 60, 26, '#a8f5c0', .3)
    a.grad(['#1e3a14', '#10200c'], 76, H)
    vines = [
        [(8, H), (12, 66), (6, 50), (14, 34), (8, 20), (16, 8)],
        [(30, H), (28, 70), (36, 54), (26, 40), (34, 24), (30, 6)],
        [(52, H), (48, 68), (56, 52), (46, 36), (54, 20), (50, 10)],
        [(20, H), (22, 74), (18, 62), (24, 52)],
        [(42, H), (40, 74), (44, 62), (38, 54)],
    ]
    for v in vines:
        a.line(v, '#14101f', 5); a.line(v, '#16824a', 3)
        a.line([(x - 1, y) for x, y in v], '#2fd27a', 1)
        for (x0, y0), (x1, y1) in zip(v, v[1:]):  # épines
            for t in (.3, .7):
                x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
                s = 1 if int(x + y) % 2 else -1
                a.paint(a.mask(('p', [(x, y - 1), (x + 4 * s, y - 2), (x, y + 1)])), '#e8e0a0', None, '#a89a50', edge=K)
    for x, y in ((14, 34), (36, 54), (46, 36), (8, 20), (54, 20), (26, 40)):  # feuilles
        a.paint(a.mask(('e', (x, y - 2, x + 6, y + 2))), '#2fd27a', '#a8f5c0', '#16824a', dw=1)
    for x, y in ((17, 8), (31, 5), (50, 9), (24, 51)):  # baies
        a.paint(a.mask(('e', (x - 2, y - 2, x + 2, y + 2))), '#ff4d6d', '#ffb0c0', '#a81a3a')
    return a


def bosquet():
    a = Art(29)
    a.grad(['#2a5a6a', '#5aa08a', '#a8d8a0', '#e8f0b0'], 0, 56)
    for x in range(-20, W, 2):  # rayons
        for y in range(0, 60):
            if (x + y // 2 + 40) % 16 < 3 and BAYER[y % 4][x % 4 if x >= 0 else 0] < 6 and 0 <= x < W:
                a.p[x, y] = mix(a.p[x, y][:3], c('#fff6c0'), .35) + (255,)
    # arbres au fond
    for x, w, h, col in ((2, 16, 34, '#1f6a3a'), (44, 18, 36, '#1f6a3a'), (14, 14, 26, '#2a7a44'), (36, 14, 24, '#2a7a44')):
        a.paint(a.mask(('r', (x + w // 2 - 1, 56 - h // 3, x + w // 2 + 1, 62))), '#6b4128', None, '#3a2010')
        a.paint(a.mask(('e', (x, 56 - h, x + w, 58 - h // 3))), col, '#5fbf6a', '#12401f', lw=2, dw=2)
    a.grad(['#3a8a3a', '#1f5a28', '#10301a'], 58, H)
    a.paint(a.mask(('e', (-6, 56, 68, 74))), '#4fb060', '#9ae8a0', '#2a7a40', edge=None, ldir=(0, -1))
    for i in range(30):  # fleurs et herbe
        x, y = a.r.randrange(W), a.r.randrange(62, H)
        a.px([(x, y)], a.r.choice(['#ffe15a', '#ffffff', '#ff9ccc', '#2fd27a']))
    # jeune arbre lumineux au centre
    a.glow(31, 44, 20, '#ffffb0', .55)
    a.paint(a.mask(('p', [(29, 66), (33, 66), (32, 42), (30, 42)])), '#8a5a2a', '#c08a50', '#4a2a10')
    a.line([(31, 50), (25, 44)], '#8a5a2a', 2); a.line([(31, 48), (37, 41)], '#8a5a2a', 2)
    a.paint(a.mask(('e', (20, 22, 42, 46)), ('e', (16, 32, 30, 46)), ('e', (32, 30, 46, 46))), '#2fd27a', '#d8ffd8', '#16824a', lw=2, dw=2,
            tex=lambda x, y: '#a8f5c0' if (x * 5 + y * 3) % 11 == 0 else None)
    for x, y in ((24, 30), (36, 34), (30, 26), (22, 40), (40, 42)):
        a.px([(x, y)], '#fff6c0')
    a.paint(a.mask(('e', (22, 64, 40, 70))), '#2fd27a', '#a8f5c0', '#16824a', edge=None)
    return a


CARDS = dict(golem=golem, dryade=dryade, faucheur=faucheur, sentinelle=sentinelle, eclair=eclair, bouclier=bouclier,
             feinte=feinte, embuscade=embuscade, charge=charge, carapace=carapace, dague=dague, jumelles=jumelles,
             ronces=ronces, bosquet=bosquet)

if __name__ == '__main__':
    out = sys.argv[1]
    for name, fn in CARDS.items(): fn().save(f'{out}/{name}.png')
