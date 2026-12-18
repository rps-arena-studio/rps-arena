"""Génère les sprites « en pied » des héros pour la vue arène (pixel art, 64x96).

Chaque héros est décrit par des formes simples (ellipses, polygones). Le script
les ombre automatiquement (lumière en haut à gauche), trace le contour sombre
du jeu, et écrit un PNG dans src/assets/heroes/. Relancer après une retouche :
    python3 scripts/hero-sprites.py
"""
from pathlib import Path
from PIL import Image, ImageDraw

W, H = 64, 96
INK = (20, 16, 31)
OUT = Path(__file__).resolve().parent.parent / 'src/assets/heroes'

def hx(s):
    return tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))

class Sprite:
    def __init__(self):
        self.part = [[-1] * W for _ in range(H)]
        self.ramps = []
        self.dec = {}

    def add(self, ramp, draw):
        """Ajoute une forme : ramp = (clair, base, sombre), draw(ImageDraw) dessine le masque en blanc."""
        m = Image.new('1', (W, H))
        draw(ImageDraw.Draw(m))
        z = len(self.ramps)
        self.ramps.append([hx(c) for c in ramp])
        mp = m.load()
        for y in range(H):
            for x in range(W):
                if mp[x, y]:
                    self.part[y][x] = z
        return z

    def px(self, pts, color):
        for p in pts:
            self.dec[p] = hx(color) if isinstance(color, str) else color

    def render(self, name):
        img = Image.new('RGBA', (W, H))
        o = img.load()
        P = self.part
        get = lambda x, y: P[y][x] if 0 <= x < W and 0 <= y < H else -1
        for y in range(H):
            for x in range(W):
                z = P[y][x]
                if z < 0:
                    continue
                light, base, dark = self.ramps[z]
                nb = [get(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))]
                if any(0 <= n < z for n in nb):
                    c = INK  # forme devant une autre : contour intérieur
                elif get(x - 1, y) != z or get(x, y - 1) != z:
                    c = light
                elif get(x + 1, y) != z or get(x, y + 1) != z or get(x + 2, y) != z:
                    c = dark
                else:
                    c = base
                o[x, y] = c + (255,)
        for (x, y), c in self.dec.items():
            o[x, y] = c + (255,)
        out = img.copy()
        q = out.load()
        for y in range(H):
            for x in range(W):
                if o[x, y][3] == 0 and any(0 <= x + dx < W and 0 <= y + dy < H and o[x + dx, y + dy][3]
                                           for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    q[x, y] = INK + (255,)
        out = out.crop(out.getbbox())
        out.save(OUT / f'{name}.png')
        out.resize((out.width * 5, out.height * 5), Image.NEAREST).save(f'/tmp/{name}_big.png')

STONE = ('#ffc27a', '#d8762a', '#8a4416')
STONE2 = ('#d8762a', '#a8521c', '#5c2a10')
GOLD = ('#ffe15a', '#e0a82a', '#9a6614')

def colosse():
    s = Sprite()
    # jambes
    s.add(STONE2, lambda d: d.rectangle((17, 66, 28, 89), 1))
    s.add(STONE2, lambda d: d.rectangle((35, 66, 46, 89), 1))
    s.add(STONE, lambda d: d.rectangle((14, 86, 29, 93), 1))
    s.add(STONE, lambda d: d.rectangle((34, 86, 50, 93), 1))
    # bras (derrière le torse)
    s.add(STONE2, lambda d: d.rounded_rectangle((3, 34, 15, 64), 4, 1))
    s.add(STONE2, lambda d: d.rounded_rectangle((48, 34, 60, 64), 4, 1))
    # torse
    s.add(STONE, lambda d: d.polygon([(12, 30), (51, 30), (47, 62), (16, 62)], 1))
    s.add(GOLD, lambda d: d.rectangle((16, 60, 47, 66), 1))
    # poings
    s.add(STONE, lambda d: d.ellipse((0, 60, 17, 76), 1))
    s.add(STONE, lambda d: d.ellipse((46, 60, 63, 76), 1))
    # épaulières
    s.add(STONE, lambda d: d.ellipse((2, 24, 22, 42), 1))
    s.add(STONE, lambda d: d.ellipse((41, 24, 61, 42), 1))
    # tête casquée, basse entre les épaules
    s.add(STONE, lambda d: d.rounded_rectangle((21, 8, 42, 32), 5, 1))
    s.add(('#3a2f6b', '#14101f', '#14101f'), lambda d: d.rectangle((23, 17, 40, 21), 1))
    s.px([(26, 19), (27, 19), (28, 19), (35, 19), (36, 19), (37, 19)], '#ffe15a')
    s.px([(27, 18), (36, 18)], '#fff6b0')
    # fissures et grille de la bouche
    s.px([(x, 26) for x in range(26, 38, 2)], INK)
    s.px([(30, 38), (31, 39), (31, 40), (32, 41), (33, 42), (33, 43), (21, 47), (22, 48), (22, 49), (40, 50), (41, 51)], '#5c2a10')
    s.px([(29, 63), (30, 63), (33, 63), (34, 63), (29, 64), (34, 64)], '#fff6b0')
    s.render('colosse')

def assassin():
    s = Sprite()
    CLOTH = ('#8f7ad8', '#5e4c94', '#2e2454')
    DARK = ('#5e4c94', '#3a2f6b', '#1e1838')
    PINK = ('#ff9ccc', '#ff3d96', '#a8165c')
    STEEL = ('#ffffff', '#c9c9d6', '#6c6a80')
    # cape derrière
    s.add(DARK, lambda d: d.polygon([(22, 26), (42, 26), (52, 84), (12, 84)], 1))
    # jambes fines
    s.add(DARK, lambda d: d.rectangle((24, 62, 30, 90), 1))
    s.add(DARK, lambda d: d.rectangle((34, 62, 40, 90), 1))
    s.add(CLOTH, lambda d: d.rectangle((21, 87, 31, 93), 1))
    s.add(CLOTH, lambda d: d.rectangle((33, 87, 44, 93), 1))
    # lames (derrière les mains)
    s.add(STEEL, lambda d: d.polygon([(10, 56), (13, 56), (6, 82), (4, 82)], 1))
    s.add(STEEL, lambda d: d.polygon([(51, 44), (54, 44), (62, 20), (60, 20)], 1))
    # bras
    s.add(CLOTH, lambda d: d.polygon([(20, 30), (25, 32), (16, 58), (10, 56)], 1))
    s.add(CLOTH, lambda d: d.polygon([(39, 32), (44, 30), (55, 46), (50, 49)], 1))
    # torse
    s.add(CLOTH, lambda d: d.polygon([(21, 28), (43, 28), (41, 64), (23, 64)], 1))
    s.add(PINK, lambda d: d.rectangle((23, 56, 41, 59), 1))
    # mains
    s.add(DARK, lambda d: d.ellipse((8, 53, 16, 61), 1))
    s.add(DARK, lambda d: d.ellipse((48, 42, 56, 50), 1))
    # écharpe
    s.add(PINK, lambda d: d.polygon([(21, 24), (43, 24), (44, 31), (20, 31)], 1))
    s.add(PINK, lambda d: d.polygon([(38, 30), (43, 30), (50, 44), (45, 45)], 1))
    # capuche
    s.add(CLOTH, lambda d: d.polygon([(32, 0), (45, 14), (45, 26), (19, 26), (19, 14)], 1))
    s.add(('#2e2454', '#14101f', '#14101f'), lambda d: d.polygon([(24, 13), (40, 13), (40, 23), (24, 23)], 1))
    s.px([(27, 17), (28, 17), (35, 17), (36, 17)], '#ff3d96')
    s.px([(27, 16), (36, 16)], '#ff9ccc')
    s.render('assassin')

def druide():
    s = Sprite()
    ROBE = ('#d8a26a', '#9a6438', '#5a3418')
    LEAF = ('#a8f5c0', '#2fd27a', '#16824a')
    WOOD = ('#b07a4a', '#6b4128', '#3a2010')
    SKIN = ('#ffe2c0', '#f6cfa2', '#c08a5a')
    BEARD = ('#ffffff', '#e6e2f0', '#a09cb8')
    # bâton (derrière la main)
    s.add(WOOD, lambda d: d.rectangle((52, 14, 55, 93), 1))
    s.add(LEAF, lambda d: d.ellipse((46, 4, 61, 20), 1))
    # robe évasée
    s.add(ROBE, lambda d: d.polygon([(22, 30), (42, 30), (52, 92), (12, 92)], 1))
    s.add(LEAF, lambda d: d.polygon([(14, 84), (50, 84), (52, 92), (12, 92)], 1))
    s.add(LEAF, lambda d: d.rectangle((21, 56, 43, 59), 1))
    # bras
    s.add(ROBE, lambda d: d.polygon([(20, 32), (26, 34), (20, 62), (13, 60)], 1))
    s.add(ROBE, lambda d: d.polygon([(38, 34), (44, 32), (54, 50), (48, 53)], 1))
    s.add(SKIN, lambda d: d.ellipse((13, 58, 21, 66), 1))
    s.add(SKIN, lambda d: d.ellipse((48, 46, 57, 54), 1))
    # tête, barbe, bois de cerf feuillus
    s.add(SKIN, lambda d: d.ellipse((23, 10, 41, 30), 1))
    s.add(BEARD, lambda d: d.polygon([(23, 22), (41, 22), (36, 42), (32, 46), (28, 42)], 1))
    s.add(LEAF, lambda d: d.polygon([(20, 14), (44, 14), (40, 8), (24, 8)], 1))
    s.add(WOOD, lambda d: (d.line((24, 9, 16, 1), 1, 2), d.line((19, 5, 12, 6), 1, 2)))
    s.add(WOOD, lambda d: (d.line((40, 9, 48, 1), 1, 2), d.line((45, 5, 52, 6), 1, 2)))
    s.add(LEAF, lambda d: d.ellipse((9, 2, 15, 8), 1))
    s.add(LEAF, lambda d: d.ellipse((49, 2, 55, 8), 1))
    s.px([(28, 18), (29, 18), (35, 18), (36, 18)], INK)
    s.px([(28, 17), (35, 17)], '#16824a')
    s.render('druide')

colosse(); assassin(); druide()
