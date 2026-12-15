"""Wioska Suchy Potok: budynki, przedmioty i woz. Uruchomienie (w folderze blender/skrypty):
  blender -b -P wioska.py            # wszystko -> assets/models/w_*.bin i blender/wioska.blend
  blender -b -P wioska.py -- saloon  # tylko wybrane modele (bez zapisu .blend)
potem w folderze projektu: npm run build"""
import bpy, sys, os, math, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import wioska_lib as L
from wioska_lib import *
OUT = os.path.join(HERE, '..', '..', 'assets', 'models'); CREAM = '#e6dcc4'; DARK = '#4a3120'; OAK = '#7b5836'; pi = math.pi


# ---------------- wyposazenie ----------------
def bottle(b, x, y, z, h=0.28, r=0.038, col='#3d5a35'): b.lathe([(0, 0), (r, 0), (r, h * 0.58), (r * 0.45, h * 0.74), (r * 0.36, h * 0.97), (0, h * 0.97)], x, y, z, 8, GLOSS, col); b.lathe([(r * 1.02, h * 0.18), (r * 1.02, h * 0.46)], x, y, z, 8, PAPER, '#cdbb90')
def can(b, x, y, z, h=0.12, r=0.045, col='#a33a24'): b.lathe([(0, 0), (r, 0), (r, h), (0, h)], x, y, z, 10, TIN, '#a9a69c'); b.lathe([(r * 1.015, h * 0.1), (r * 1.015, h * 0.9)], x, y, z, 10, PAPER, col)
def jar(b, x, y, z, col='#b06a2c'): b.lathe([(0, 0), (0.062, 0), (0.07, 0.03), (0.07, 0.15), (0.05, 0.18)], x, y, z, 10, GLOSS, col); b.lathe([(0.054, 0.18), (0.054, 0.21), (0, 0.22)], x, y, z, 10, TIN, '#8d8a80')
def glass(b, x, y, z): b.lathe([(0, 0.004), (0.026, 0), (0.033, 0.095), (0.028, 0.095), (0.024, 0.05), (0, 0.05)], x, y, z, 8, GLOSS, '#a8672a')
def barrel(b, x=0, y=0, z=0, h=0.92, r=0.28, lid=True, col='#73502f'):
    pr = [(r * (0.82 + 0.18 * math.sin(pi * i / 6)), h * i / 6) for i in range(7)]; b.lathe(([] if not lid else []) + pr, x, y, z, 18, BEAD, col, -1); b.lathe([(0, h - 0.03), (pr[-1][0] - 0.02, h - 0.03), (pr[-1][0] - 0.02, h), (pr[-1][0], h)], x, y, z, 18, FLOOR if lid else GLOSS, mul(col, 0.9) if lid else '#1d2626'); b.lathe([(0, 0), (pr[0][0], 0)][::-1], x, y, z, 12, WX, col)
    for k in (0.07, 0.30, 0.70, 0.93): q = r * (0.82 + 0.18 * math.sin(pi * k)) + 0.006; b.lathe([(q, h * k - 0.02), (q + 0.001, h * k + 0.02)], x, y, z, 18, IRON, '#3c3733')
def crate(b, x=0, y=0, z=0, w=0.62, h=0.46, d=0.46, ry=0, col='#9a7448', lid=True):
    b.push(x, y, z, ry); t = 0.02
    for i in range(3):
        q0, q1 = h * i / 3 + 0.006, h * (i + 1) / 3 - 0.004
        for s in (-1, 1): b.box(-w / 2, w / 2, q0, q1, s * d / 2, s * (d / 2 - t), None, col, 1); b.box(s * w / 2, s * (w / 2 - t), q0, q1, -d / 2, d / 2, None, col, 1)
    for s in (-1, 1):
        for e in (-1, 1): b.box(s * (w / 2 - 0.06), s * (w / 2 + 0.001), 0, h, e * d / 2, e * (d / 2 + 0.016), None, mul(col, 0.85), 1)
    for i in range(4): b.box(-w / 2 - 0.01, w / 2 + 0.01, h if lid else 0.02, h + 0.018 if lid else 0.03, -d / 2 + d * i / 4 + 0.004, -d / 2 + d * (i + 1) / 4 - 0.004, None, mul(col, 1.05), 1)
    b.pop()
def sack(b, x=0, y=0, z=0, ry=0, k=1, col='#a38e66'):
    b.push(x, y, z, ry, k=k); P = []; N = []; F = []; n, m = 14, 10
    for j in range(m + 1):
        v = j / m; h = v * 0.62; r = 0.20 * (1 - (2 * v - 0.75) ** 4 * 0.5) if v < 0.82 else lerp_(0.176, 0.06, (v - 0.82) / 0.10) if v < 0.92 else 0.06 + (v - 0.92) * 0.9
        for i in range(n + 1): a = 2 * pi * i / n; q = r * (1 + 0.05 * math.sin(a * 3 + v * 4) + 0.03 * math.sin(a * 5 + 1)); P.append((math.cos(a) * q * 1.25, h, math.sin(a) * q * 0.85))
    P = np.array(P)
    for j in range(m):
        for i in range(n): q = j * (n + 1) + i; F += [[q, q + n + 1, q + 1], [q + 1, q + n + 1, q + n + 2]]
    fn = np.cross(P[np.array(F)[:, 1]] - P[np.array(F)[:, 0]], P[np.array(F)[:, 2]] - P[np.array(F)[:, 0]]); N = np.zeros_like(P)
    for j in range(3): np.add.at(N, np.array(F)[:, j], fn)
    for j in range(m + 1): a = j * (n + 1); s = N[a] + N[a + n]; N[a] = N[a + n] = s
    b.add(P, N, F, CLOTH, col); b.pop()
def lerp_(a, b, t): return a + (b - a) * t
def chair(b, x, z, ry, col='#6a4526'):
    b.push(x, 0, z, ry)
    for sx in (-1, 1):
        for sz in (-1, 1): b.cyl((sx * 0.19, 0, sz * 0.19), (sx * 0.17 - (0.03 if sx < 0 else 0), 0.94 if sx < 0 else 0.45, sz * 0.17), 0.018, 0.015, 7, col=col)
    b.box(-0.21, 0.21, 0.44, 0.475, -0.21, 0.21, None, mul(col, 1.15))
    for y in (0.60, 0.74, 0.87): b.box(-0.215 - y * 0.02, -0.195 - y * 0.02, y - 0.035, y + 0.035, -0.17, 0.17, None, col)
    for y, a in ((0.2, 0.185), (0.28, 0.185)): b.cyl((-a, y, -a), (a, y, -a), 0.010, n=6, col=col); b.cyl((-a, y, a), (a, y, a), 0.010, n=6, col=col); b.cyl((a, y - 0.04, -a), (a, y - 0.04, a), 0.010, n=6, col=col)
    b.pop()
def table(b, x, z, r=0.56, n=4, col='#6f4a29', cards=True):
    b.lathe([(0.24, 0), (0.24, 0.03), (0.07, 0.09), (0.05, 0.2), (0.075, 0.38), (0.05, 0.55), (0.09, 0.70), (0.2, 0.72)], x, 0, z, 12, WY, col); b.lathe([(0, 0.72), (r, 0.72), (r + 0.01, 0.735), (r, 0.76), (0, 0.76)], x, 0, z, 24, WX, col); b.solid(x - r * 0.72, x + r * 0.72, 0, 0.76, z - r * 0.72, z + r * 0.72)
    for i in range(n): a = i / n * 2 * pi + 0.5 + b.rnd.random() * 0.5; d = r + 0.22 + b.rnd.random() * 0.12; chair(b, x + math.cos(a) * d, z + math.sin(a) * d, pi - a)
    if cards:
        for i in range(3): a = b.rnd.random() * 6.28; glass(b, x + math.cos(a) * 0.36, 0.76, z + math.sin(a) * 0.36)
        bottle(b, x + 0.05, 0.76, z - 0.08, col='#5a3a1c')
        for i in range(7): a = b.rnd.random() * 6.28; q = b.rnd.random() * 0.3; b.cbox(0.06, 0.0015, 0.09, x + math.cos(a) * q, 0.7615 + i * 0.0006, z + math.sin(a) * q, PAPER, '#e8e0cc', ry=a)
def oil_lamp(b, x, y, z, I=1.6, wall=None):
    b.lathe([(0, 0), (0.06, 0), (0.06, 0.012), (0.02, 0.03), (0.055, 0.06), (0.06, 0.09), (0.03, 0.115), (0.028, 0.13)], x, y, z, 12, BRASS, '#b08a3c'); b.lathe([(0.012, 0.13), (0.016, 0.16), (0.002, 0.20)], x, y, z, 8, FLAME, '#ffc36a'); b.lathe([(0.030, 0.13), (0.045, 0.17), (0.028, 0.24), (0.024, 0.33)], x, y, z, 12, GLASS, '#d8d8c8')
    if I: b.lamp(x, y + 0.17, z, I)
def hang_lamp(b, x, H, z, y=2.35, I=2.5):
    b.cyl((x, y + 0.34, z), (x, H, z), 0.006, n=5, tag=IRON, col='#2c2825'); b.lathe([(0.03, 0.34), (0.20, 0.20), (0.205, 0.195)], x, y, z, 16, GLOSS, '#e6e2d4'); b.lathe([(0.19, 0.20), (0.028, 0.33)], x, y, z, 16, PAPER, '#fff6df'); b.lathe([(0, -0.02), (0.05, 0), (0.055, 0.04), (0.02, 0.07)], x, y, z, 10, BRASS, '#b08a3c'); b.lathe([(0.012, 0.07), (0.015, 0.10), (0.002, 0.14)], x, y, z, 8, FLAME, '#ffc36a'); b.lamp(x, y + 0.11, z, I)
    for k in range(3): a = k * 2.094; b.cyl((x + math.cos(a) * 0.05, y + 0.03, z + math.sin(a) * 0.05), (x + math.cos(a) * 0.12, y + 0.26, z + math.sin(a) * 0.12), 0.003, n=4, tag=BRASS, col='#a07c34', caps=False)
def shelves(b, x0, x1, z, d, ys, face, col=OAK, goods=None, top=2.3, seed=0, axis='x'):
    """regal przy scianie: plecy na z, polki wystaja o d w strone face (+1/-1); axis z = regal przy tylnej scianie"""
    wall = z
    if axis == 'z': b.push(z, 0, 0, pi / 2); z = 0; x0, x1 = -x1, -x0
    zz = lambda q: z + face * q
    for x in np.linspace(x0, x1, max(2, round((x1 - x0) / 1.1) + 1)): b.box(x - 0.016, x + 0.016, 0, top, zz(0), zz(d), None, col)
    for y in ys: b.box(x0, x1, y - 0.025, y, zz(0), zz(d), None, col)
    b.box(x0 - 0.03, x1 + 0.03, top, top + 0.035, zz(0), zz(d + 0.03), None, mul(col, 1.05)); b.quad((x0, 0.05, zz(0.005)), (x1, 0.05, zz(0.005)), (x1, top, zz(0.005)), (x0, top, zz(0.005)), BEAD, mul(col, 0.7), 0.5, (0, 0, face))
    for y in ys:
        x = x0 + 0.08; hi = (min([q for q in ys if q > y], default=top) - y) - 0.05
        while x < x1 - 0.1:
            k = (goods or ['can', 'box', 'jar', 'bottle'])[b.rnd.randrange(len(goods or 'abcd'))]; w = 0.12
            if k == 'can':
                c = ['#a33a24', '#2f5a3a', '#c09a3a', '#35506b'][b.rnd.randrange(4)]; n = b.rnd.randrange(1, 4); w = 0.105 * n
                for i in range(n):
                    for j in range(2 if hi > 0.26 and b.rnd.random() < 0.6 else 1): can(b, x + 0.05 + i * 0.1, y + j * 0.121, zz(d * 0.55), col=c)
            elif k == 'jar' and hi > 0.23: jar(b, x + 0.07, y, zz(d * 0.5), ['#b06a2c', '#8c2f24', '#c9b27a', '#5a6b35'][b.rnd.randrange(4)]); w = 0.17
            elif k == 'bottle' and hi > 0.28: bottle(b, x + 0.05, y, zz(d * 0.5), 0.26 + b.rnd.random() * 0.03, 0.036, ['#3d5a35', '#5a3a1c', '#2c3f4c', '#8a5a24'][b.rnd.randrange(4)]); w = 0.10
            elif k == 'cloth':
                w = 0.14; n = min(4, int(hi / 0.13))
                for j in range(n): c = ['#7d2f2a', '#3e5470', '#8a7a4a', '#55663f', '#9a8f7c', '#6a3f5a'][b.rnd.randrange(6)]; b.cyl((x + 0.35, y + 0.065 + j * 0.125, zz(d * 0.5)), (x - 0.02, y + 0.065 + j * 0.125, zz(d * 0.5)), 0.062, n=10, tag=CLOTH, col=c)
                w = 0.40
            else: # pudelka
                c = ['#8c6a3c', '#4f5a3a', '#9b3d2a', '#b79a5c', '#6a5440'][b.rnd.randrange(5)]; w = 0.12 + b.rnd.random() * 0.16; h = 0.06 + b.rnd.random() * 0.06; n = max(1, min(int(hi / h), b.rnd.randrange(1, 4)))
                for j in range(n): b.box(x, x + w, y + j * h, y + (j + 1) * h - 0.003, zz(d * 0.18), zz(d * 0.88), PAPER, mul(c, 0.9 + 0.2 * b.rnd.random()), 1); b.box(x + 0.02, x + w - 0.02, y + j * h + 0.015, y + (j + 1) * h - 0.018, zz(d * 0.88), zz(d * 0.88 + 0.001), PAPER, '#d6c79f', 1)
            x += w + 0.015 + b.rnd.random() * 0.06
    if axis == 'z': b.pop(); b.solid(wall, wall + face * d, 0, top, -x1, -x0)
    else: b.solid(x0, x1, 0, top, zz(0), zz(d))
def counter(b, x0, x1, z0, z1, h=1.02, col='#6b4426', top='#7d5532', panel='x+', glass_top=False):
    b.box(x0 + 0.03, x1 - 0.03, 0.08, h - 0.05, z0 + 0.03, z1 - 0.03, BEAD, col, 0.5, 'TD'); b.box(x0 + 0.06, x1 - 0.06, 0, 0.08, z0 + 0.06, z1 - 0.06, None, mul(col, 0.6)); b.box(x0 - 0.04, x1 + 0.04, h - 0.05, h, z0 - 0.04, z1 + 0.04, None, top, 0.45); b.solid(x0, x1, 0, h, z0, z1)
    al = x1 - x0 > z1 - z0; a, c = (x0, x1) if al else (z0, z1); n = max(1, round((c - a) / 0.95)) # plyciny z ramka
    for i in range(n):
        u0, u1 = a + (c - a) * i / n + 0.06, a + (c - a) * (i + 1) / n - 0.06
        for s, (p, q) in ((1, (z1 - 0.03, z1 - 0.005) if al else (x1 - 0.03, x1 - 0.005)), (-1, (z0 + 0.03, z0 + 0.005) if al else (x0 + 0.03, x0 + 0.005))):
            for v0, v1, w0, w1 in ((u0, u1, 0.14, 0.22), (u0, u1, h - 0.17, h - 0.09), (u0, u0 + 0.08, 0.14, h - 0.09), (u1 - 0.08, u1, 0.14, h - 0.09)): (b.box(v0, v1, w0, w1, p, q, None, mul(col, 1.12)) if al else b.box(p, q, w0, w1, v0, v1, None, mul(col, 1.12)))
def stove(b, x, z, H):
    b.lathe([(0, 0.16), (0.24, 0.16), (0.24, 0.20), (0.20, 0.24), (0.26, 0.45), (0.25, 0.62), (0.18, 0.80), (0.21, 0.84), (0.21, 0.88), (0, 0.90)], x, 0, z, 16, IRON, '#2b2826'); b.cyl((x, 0.88, z), (x, H, z), 0.07, n=12, tag=IRON, col='#33302d', caps=False); b.solid(x - 0.25, x + 0.25, 0, 0.9, z - 0.25, z + 0.25)
    for k in range(4): a = k * pi / 2 + pi / 4; b.cyl((x + math.cos(a) * 0.17, 0.2, z + math.sin(a) * 0.17), (x + math.cos(a) * 0.23, 0, z + math.sin(a) * 0.23), 0.02, n=6, tag=IRON, col='#2b2826')
    b.box(x - 0.36, x + 0.36, 0, 0.012, z - 0.36, z + 0.36, TIN, '#55504a')
def picture(b, x, y, z, w, h, face, col='#6d6a4a', frame='#8a6a30'):
    """obraz na scianie bocznej (face z+/z-) albo tylnej/frontowej (x+/x-)"""
    s = 1 if face[1] == '+' else -1
    if face[0] == 'z': b.box(x - w / 2, x + w / 2, y - h / 2, y + h / 2, z, z + s * 0.03, PAINT, frame); b.box(x - w / 2 + 0.05, x + w / 2 - 0.05, y - h / 2 + 0.05, y + h / 2 - 0.05, z + s * 0.03, z + s * 0.032, PAPER, col, 0.2)
    else: b.box(x, x + s * 0.03, y - h / 2, y + h / 2, z - w / 2, z + w / 2, PAINT, frame); b.box(x + s * 0.03, x + s * 0.032, y - h / 2 + 0.05, y + h / 2 - 0.05, z - w / 2 + 0.05, z + w / 2 - 0.05, PAPER, col, 0.2)
def signboard(b, text, x, y, z, w, h, bg='#33281c', fr='#c9a24a', col='#ecdcae', th=0.05): b.box(x, x + th, y - h / 2, y + h / 2, z - w / 2, z + w / 2, PAINT, bg, 0.6); [b.box(x, x + th + 0.02, *q, PAINT, fr, 1) for q in ((y + h / 2 - 0.05, y + h / 2, z - w / 2, z + w / 2), (y - h / 2, y - h / 2 + 0.05, z - w / 2, z + w / 2), (y - h / 2, y + h / 2, z - w / 2, z - w / 2 + 0.05), (y - h / 2, y + h / 2, z + w / 2 - 0.05, z + w / 2))]; b.sign(text, x + th + 0.006, y, z, w - 0.2, h - 0.14, 'x+', col)
def hang_sign(b, text, x, y, z, w=0.9, h=0.42, bg='#33281c', col='#ecdcae'): # szyld prostopadly do ulicy
    b.cyl((x - w / 2 - 0.15, y + h / 2 + 0.12, z), (x + w / 2 + 0.1, y + h / 2 + 0.12, z), 0.014, n=6, tag=IRON, col='#2c2825'); b.box(x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - 0.02, z + 0.02, PAINT, bg)
    for s in (-1, 1): b.cyl((x + s * w * 0.4, y + h / 2, z), (x + s * w * 0.4, y + h / 2 + 0.12, z), 0.005, n=4, tag=IRON, col='#2c2825'); b.sign(text, x, y, z + s * 0.024, w - 0.1, h - 0.08, 'z+' if s > 0 else 'z-', col)
def chimney(b, x, z, y0, y1, w=0.55, d=0.45, col='#7d4836'): b.box(x - w / 2, x + w / 2, y0, y1, z - d / 2, z + d / 2, BRICK, col, 0.5); b.box(x - w / 2 - 0.05, x + w / 2 + 0.05, y1 - 0.14, y1, z - d / 2 - 0.05, z + d / 2 + 0.05, BRICK, mul(col, 0.85)); b.box(x - w / 4, x + w / 4, y1, y1 + 0.02, z - d / 4, z + d / 4, PAPER, '#0c0a09')
def wainscot(top, mid=1.0, low='#5f4229'): return ((BEAD, low, 0, mid), (PLASTER, top, mid, 9))


# ---------------- lokale ----------------
def saloon():
    b = B('w_saloon', 3); D, W, H, H2 = 10.0, 11.0, 3.4, 6.3; wall = (SIDING, '#8c3f2c'); tr = '#e3d6b4'; ins = ((BEAD, '#553722', 0, 1.0), (PLASTER, '#7d3b33', 1.0, H)); base(b, D, W)
    up = [window(u, 4.05, 0.85, 1.75, tr, (2, 2), '#d8cdb4', None, True, 'gable') for u in (-4.0, 4.0)] + [window(u, 3.62, 0.95, 2.15, tr, (2, 3), '#d8cdb4', None, True, 'gable') for u in (-1.45, 1.45)]
    Wall(b, 'F', D, W).build(H2, [window(-3.45, 0.72, 2.3, 1.75, tr, (4, 2), '#7c2420'), door(0, 1.7, 2.2, tr, batwing=True), window(3.45, 0.72, 2.3, 1.75, tr, (4, 2), '#7c2420')] + up, out=wall, ins=ins)
    Wall(b, 'B', D, W).build(H2, [window(2.6, 1.1, 0.9, 1.4, tr), window(-2.6, 4.2, 0.9, 1.5, tr, dark=True), window(2.6, 4.2, 0.9, 1.5, tr, dark=True)], out=wall, ins=ins)
    Wall(b, 'R', D, W).build(H2, [window(1.6, 1.0, 1.0, 1.5, tr, curtain='#7c2420')] + [window(u, 4.1, 0.9, 1.6, tr, dark=True, curtain='#d8cdb4') for u in (-3, 0, 3)], out=wall, ins=ins); Wall(b, 'L', D, W).build(H2, [window(u, 4.1, 0.9, 1.6, tr, dark=True, curtain='#d8cdb4') for u in (-3, 0, 3)], out=wall, ins=ins)
    corner(b, D, W, H2, tr); inside(b, D, W, H, ce='#7a5f45'); gable(b, D, W, H2, 1.35, x1=D / 2 - 0.14, wall=wall, ends=(True, False), trim=tr); false_front(b, D, W, H2, 8.2, wall, tr, 'step', nb=13); signboard(b, 'SALOON', D / 2 + 0.02, 7.12, 0, 5.4, 1.05, '#2b2018', '#d0a648', '#f0d68e'); signboard(b, 'SALOON', D / 2 + 2.4 - 0.06, 3.92, 0, 4.7, 0.92, '#2b2018', '#d0a648', '#f0d68e')
    # dwupoziomowa weranda
    d = 2.4; x1 = D / 2 + d; X = x1 - 0.12; zs = [-5.35, -2.65, 2.65, 5.35]; porch(b, D, W, d, roof=False, step=(-1.5, 1.5)); fy = H + 0.02
    for z in zs: post(b, X, z, H - 0.22, tr); b.solid(X - 0.07, X + 0.07, 0, H, z - 0.07, z + 0.07); post(b, X, z, 2.75, tr, fy)
    b.box(D / 2, x1, H - 0.02, fy, -W / 2, W / 2, FLOOR, '#80674a', 0.5); b.box(X - 0.07, X + 0.07, H - 0.22, H - 0.02, -W / 2, W / 2, PAINT, tr); b.mould([(0, -0.2), (0.03, -0.2), (0.07, -0.05), (0.07, 0.02), (0, 0.03)], (x1, fy, -W / 2 - 0.02), (x1, fy, W / 2 + 0.02), (1, 0, 0), PAINT, tr); b.solid(D / 2, x1, H - 0.1, fy, -W / 2, W / 2, 2)
    for i in range(14): z = -W / 2 + 0.25 + i * (W - 0.5) / 13; b.box(D / 2, X, H - 0.16, H - 0.02, z - 0.035, z + 0.035, None, '#7d684c', 0.8)
    for p, q in zip(zs[:-1], zs[1:]): rail(b, (X, p + 0.07), (X, q - 0.07), fy, tr, 0.95, sol=False)
    for s in (-1, 1): rail(b, (D / 2, s * 5.35), (X - 0.07, s * 5.35), fy, tr, 0.95, sol=False); b.box(D / 2, X, H - 0.22, H - 0.02, s * 5.35 - 0.06, s * 5.35 + 0.06, PAINT, tr)
    for z in zs: # kratownica lukow
        for k in (-1, 1):
            if abs(z + k * 0.4) > 5.3: continue
            R = 0.42; pts = [np.array([X, H - 0.22 - R + R * math.sin(j / 5 * pi / 2), z + k * (R - R * math.cos(j / 5 * pi / 2) + 0.05)]) for j in range(6)]
            for y in (0, fy + 2.75 - H + 0.22):
                for p0, p1 in zip(pts[:-1], pts[1:]): b.cyl(p0 + [0, y, 0], p1 + [0, y, 0], 0.022, n=6, tag=PAINT, col=tr, caps=False)
    y0 = fy + 2.75; b.box(X - 0.07, X + 0.07, y0, y0 + 0.16, -W / 2, W / 2, PAINT, tr); A = [np.array(v) for v in ((D / 2, y0 + 0.62, -W / 2 - 0.12), (D / 2, y0 + 0.62, W / 2 + 0.12), (x1 + 0.22, y0 + 0.14, W / 2 + 0.12), (x1 + 0.22, y0 + 0.14, -W / 2 - 0.12))]; u = np.array([0, 0.06, 0]); b.quad(*[v + u for v in A], SHINGLE, '#5d4f42', 0.55, (0, 1, 0)); b.quad(*A, FLOOR, '#8d7759', 0.55, (0, -1, 0)); b.quad(A[2] + u, A[3] + u, A[3] - u, A[2] - u, PAINT, tr, 0.9, (1, 0, 0))
    for s, (p, q) in ((-1, (0, 3)), (1, (1, 2))): b.quad(A[p] + u, A[q] + u, A[q] - u, A[p] - u, PAINT, tr, 0.9, (0, 0, s))
    b.solid(D / 2, x1, y0 + 0.2, y0 + 0.5, -W / 2, W / 2, 2)
    # bar
    counter(b, -3.7, 2.2, -3.65, -3.05, 1.08, '#5a3219', '#8a5a2e'); b.cyl((-3.7, 0.16, -2.88), (2.2, 0.16, -2.88), 0.022, n=8, tag=BRASS, col='#b08a3c'); zb = -W / 2 + 0.16
    for x in (-3.4, -1.4, 0.5, 2.0): b.cyl((x, 0.16, -2.88), (x, 0.16, -3.05), 0.012, n=6, tag=BRASS, col='#b08a3c')
    b.box(-3.6, 2.0, 0, 0.95, zb, zb + 0.42, BEAD, '#553018', 0.5, 'D'); b.box(-3.65, 2.05, 0.95, 0.99, zb, zb + 0.46, None, '#7d5030'); b.solid(-3.65, 2.05, 0, 2.6, zb, zb + 0.44)
    for x in (-3.55, -1.75, 0.15, 1.95): b.box(x - 0.06, x + 0.06, 0.99, 2.5, zb, zb + 0.22, PAINT, '#5a3219'); b.lathe([(0.05, 0), (0.06, 0.03), (0.04, 0.06), (0.04, 1.3), (0.06, 1.33), (0.06, 1.38)], x, 1.05, zb + 0.28, 10, PAINT, '#6b3d1f')
    b.box(-3.7, 2.1, 2.45, 2.6, zb, zb + 0.36, PAINT, '#5a3219'); b.mould([(0, 0), (0.05, 0.04), (0.12, 0.12), (0, 0.13)], (-3.7, 2.55, zb + 0.36), (2.1, 2.55, zb + 0.36), (0, 0, 1), PAINT, '#6b3d1f')
    b.box(-1.65, 0.05, 1.02, 2.35, zb, zb + 0.03, PAINT, '#8f6f32'); b.quad((-1.57, 1.1, zb + 0.032), (-0.03, 1.1, zb + 0.032), (-0.03, 2.27, zb + 0.032), (-1.57, 2.27, zb + 0.032), GLOSS, '#8fa0a0', 0.6, (0, 0, 1))
    for x0, x1_ in ((-3.45, -1.85), (0.25, 1.85)):
        for y in (1.36, 1.72, 2.08): b.box(x0, x1_, y - 0.02, y, zb, zb + 0.2, None, '#6b3d1f')
        for y in (0.99, 1.36, 1.72, 2.08):
            x = x0 + 0.06
            while x < x1_ - 0.05: bottle(b, x, y, zb + 0.1, 0.25 + b.rnd.random() * 0.06, 0.036, ['#3d5a35', '#5a3a1c', '#2c3f4c', '#8a5a24', '#6d2a1c'][b.rnd.randrange(5)]); x += 0.10 + b.rnd.random() * 0.05
    for x in (-3.1, -2.4, -0.2, 0.6, 1.6): glass(b, x, 1.08, -3.2 - b.rnd.random() * 0.2)
    bottle(b, 0.35, 1.08, -3.3, 0.3, 0.04, '#5a3a1c'); barrel(b, 2.9, 0, -4.9, 0.8, 0.26); barrel(b, 3.5, 0, -4.8, 0.8, 0.26); b.solid(2.6, 3.8, 0, 0.8, -5.2, -4.5)
    table(b, 2.4, 2.9); table(b, -0.6, 3.5); table(b, -2.2, 0.6, n=3)
    # pianino
    b.push(-4.45, 0, 3.2); P_ = '#3a2012'; b.box(-0.32, 0.10, 0, 1.28, -0.75, 0.75, PAINT, P_, 0.4); b.box(0.10, 0.42, 0.62, 0.74, -0.75, 0.75, PAINT, P_); b.box(-0.36, 0.14, 1.28, 1.32, -0.79, 0.79, PAINT, mul(P_, 1.2)); b.box(0.13, 0.40, 0.74, 0.757, -0.66, 0.66, PAPER, '#e4dcc4', 1); b.solid(-4.8, -4.0, 0, 1.3, 2.4, 4.0)
    for i in range(35):
        if i % 7 not in (2, 6): z = -0.66 + (i + 1) * 1.32 / 36; b.box(0.13, 0.30, 0.757, 0.772, z - 0.009, z + 0.009, GLOSS, '#111111', 1)
    for z in (-0.68, 0.68): b.lathe([(0.04, 0), (0.05, 0.05), (0.03, 0.12), (0.045, 0.4), (0.03, 0.6)], 0.36, 0.02, z, 8, PAINT, P_)
    b.pop(); b.lathe([(0.2, 0), (0.04, 0.05), (0.04, 0.48), (0.17, 0.50), (0.17, 0.54), (0, 0.55)], -3.65, 0, 3.2, 12, WY, '#5d3a20'); oil_lamp(b, -4.5, 1.32, 2.75, 1.2)
    stove(b, 3.9, 4.4, H); picture(b, -4.83, 2.0, 0.2, 1.2, 0.8, 'x+', '#5b5f45'); picture(b, -1.5, 2.0, 5.33, 0.9, 0.7, 'z-', '#6d5138'); picture(b, 3.9, 2.0, 5.33, 0.6, 0.8, 'z-', '#8a7a5a')
    # zyrandol z kola
    b.torus(0.62, 0.03, 0.2, 2.62, 1.4, 28, 6, WX, '#5d3f26'); b.torus(0.655, 0.012, 0.2, 2.62, 1.4, 28, 5, IRON, '#2c2825')
    for k in range(6): a = k * pi / 3; b.cyl((0.2, 2.62, 1.4), (0.2 + math.cos(a) * 0.62, 2.62, 1.4 + math.sin(a) * 0.62), 0.018, n=6, col='#5d3f26'); x, z = 0.2 + math.cos(a + 0.5) * 0.62, 1.4 + math.sin(a + 0.5) * 0.62; b.lathe([(0.03, 0.02), (0.035, 0.05), (0.014, 0.05), (0.013, 0.13), (0, 0.13)], x, 2.62, z, 8, PAPER, '#e6dcc0'); b.lathe([(0, 0.13), (0.010, 0.15), (0.001, 0.19)], x, 2.62, z, 6, FLAME, '#ffc36a')
    for k in range(3): a = k * 2.094; b.cyl((0.2 + math.cos(a) * 0.6, 2.64, 1.4 + math.sin(a) * 0.6), (0.2, 3.3, 1.4), 0.006, n=4, tag=IRON, col='#2c2825', caps=False)
    b.lamp(0.2, 2.80, 1.4, 6.5); hang_lamp(b, -2.6, H, -3.9, 2.35, 2.2); hang_lamp(b, 1.1, H, -3.9, 2.35, 2.2); hang_lamp(b, D / 2 + 1.2, H - 0.1, -2.6, 2.4, 0.8)
    b.meta['spots'] = dict(clerk=[-0.6, -4.35, -pi / 2], use=[-0.6, -2.7], hinge=[D / 2 - 0.08, 0.85], bench=[D / 2 + 0.45, 3.9]); return b


def bank():
    b = B('w_bank', 5); D, W, H = 9.0, 8.4, 3.9; wall = (BRICK, '#8b4a35'); tr = '#c9b998'; ins = wainscot('#7f8a6c', 1.1, '#4c2e1a'); base(b, D, W, '#a0937c')
    w = lambda u, **k: window(u, 0.95, 1.05, 2.0, tr, (2, 3), head='arch', **k); Wall(b, 'F', D, W).build(H, [w(-2.65), door(0, 1.9, 2.35, tr, '#4a2413', open=True, double=True, glass=True), w(2.65)], out=wall, ins=ins, T=0.24, mat='rock'); Wall(b, 'B', D, W).build(H, [], out=wall, ins=ins, mat='rock', T=0.24)
    for s in 'LR': Wall(b, s, D, W).build(H, [w(u) for u in (-0.2, 2.6)], out=wall, ins=ins, T=0.24, mat='rock')
    T = 0.24; inside(b, D, W, H, T, '#8a7558', '#b7a98a')
    for z in (-W / 2 - 0.02, -1.45, 1.45, W / 2 + 0.02): # pilastry z kamienia
        b.box(D / 2, D / 2 + 0.09, G - 0.2, 4.5, z - 0.22, z + 0.22, BRICK, mul('#8b4a35', 0.92), 0.5); b.box(D / 2, D / 2 + 0.14, G - 0.2, 0.35, z - 0.27, z + 0.27, STONE, tr); b.box(D / 2, D / 2 + 0.14, 4.18, 4.5, z - 0.27, z + 0.27, STONE, tr); b.box(D / 2, D / 2 + 0.17, 4.42, 4.5, z - 0.30, z + 0.30, STONE, tr)
    for s in (-1, 1): # naroza z ciosow
        for i in range(10): y = G + i * 0.42; k = 0.42 if i % 2 else 0.26; b.box(-D / 2 - 0.03, -D / 2 + k, y, y + 0.38, s * (W / 2 + 0.03), s * W / 2, STONE, tr)
    false_front(b, D, W, H, 5.7, wall, tr, 'flat', ext=0.02, nb=19); b.box(D / 2, D / 2 + 0.10, 4.5, 4.62, -W / 2 - 0.05, W / 2 + 0.05, STONE, tr); signboard(b, 'BANK', D / 2 + 0.03, 5.02, 0, 3.6, 0.62, '#22302a', '#c9a24a', '#f0d68e')
    b.quad((-D / 2 - 0.2, 4.15, -W / 2 - 0.15), (D / 2 - 0.1, 4.75, -W / 2 - 0.15), (D / 2 - 0.1, 4.75, W / 2 + 0.15), (-D / 2 - 0.2, 4.15, W / 2 + 0.15), TIN, '#7d7a72', 0.6, (0, 1, 0)); b.solid(-D / 2, D / 2, 3.95, 4.5, -W / 2, W / 2, 2)
    for s in (-1, 1): n = 8; [b.quad((-D / 2 + D * i / n, H, s * W / 2), (-D / 2 + D * (i + 1) / n, H, s * W / 2), (-D / 2 + D * (i + 1) / n, 4.18 + 0.58 * (i + 1) / n, s * W / 2), (-D / 2 + D * i / n, 4.18 + 0.58 * i / n, s * W / 2), *wall, 0.6, (0, 0, s)) for i in range(n)]
    b.quad((-D / 2, H, -W / 2), (-D / 2, H, W / 2), (-D / 2, 4.18, W / 2), (-D / 2, 4.18, -W / 2), *wall, 0.6, (-1, 0, 0)); chimney(b, -2.5, -2.6, 4.0, 5.6)
    x0 = D / 2; b.box(x0, x0 + 1.7, G - 0.3, 0, -1.9, 1.9, STONE, tr, 0.4, 'D'); b.box(x0 + 1.7, x0 + 2.05, G - 0.3, -0.17, -1.9, 1.9, STONE, tr, 0.4, 'D'); b.floor(x0 - 0.01, x0 + 1.7, -1.9, 1.9); b.floor(x0 + 1.7, x0 + 2.05, -1.9, 1.9, -0.17); b.solid(x0, x0 + 1.7, G - 0.4, -0.02, -1.9, 1.9, 8)
    for s in (-1, 1): # maly portyk
        z = s * 1.62; X = x0 + 1.45; b.box(X - 0.2, X + 0.2, 0, 0.16, z - 0.2, z + 0.2, STONE, tr); b.lathe([(0.17, 0.16), (0.18, 0.20), (0.15, 0.25), (0.145, 0.9), (0.125, 2.72), (0.15, 2.76), (0.15, 2.80), (0.19, 2.90)], X, 0, z, 18, STONE, tr); b.box(X - 0.2, X + 0.2, 2.90, 3.0, z - 0.2, z + 0.2, STONE, tr); b.solid(X - 0.16, X + 0.16, 0, 3, z - 0.16, z + 0.16, 3, 'rock')
    b.box(x0, x0 + 1.66, 3.0, 3.32, -1.85, 1.85, STONE, tr, 0.4); b.mould([(0, 0), (0.06, 0.03), (0.12, 0.12), (0.14, 0.17), (0, 0.18)], (x0 + 1.66, 3.3, -1.99), (x0 + 1.66, 3.3, 1.99), (1, 0, 0), STONE, tr); [b.mould([(0, 0), (0.06, 0.03), (0.12, 0.12), (0.14, 0.17), (0, 0.18)], (x0, 3.3, s * 1.85), (x0 + 1.8, 3.3, s * 1.85), (0, 0, s), STONE, tr) for s in (-1, 1)]; b.quad((x0, 3.48, -1.95), (x0 + 1.78, 3.48, -1.95), (x0 + 1.78, 3.48, 1.95), (x0, 3.48, 1.95), STONE, tr, 0.6, (0, 1, 0)); b.solid(x0, x0 + 1.7, 3.0, 3.4, -1.9, 1.9, 2)
    # okienko kasowe
    e = W / 2 - T; counter(b, -1.15, -0.60, -e, 2.35, 1.05, '#5b341b', '#8c8674'); Y = 1.05
    for i in range(6): z = -e + 0.05 + i * (2.35 + e - 0.1) / 5; b.box(-0.95, -0.80, Y, 2.35, z - 0.05, z + 0.05, PAINT, '#5b341b')
    b.box(-0.97, -0.78, 2.30, 2.46, -e, 2.4, PAINT, '#5b341b'); b.mould([(0, 0), (0.05, 0.04), (0.10, 0.12), (0, 0.13)], (-0.78, 2.42, -e), (-0.78, 2.42, 2.42), (1, 0, 0), PAINT, '#6b4022')
    step = (2.35 + e - 0.1) / 5
    for i in range(5):
        z = -e + 0.05 + i * step; lo = 1.40 if i in (1, 3) else Y + 0.02
        for k in range(1, 12): q = z + step * k / 12; b.cyl((-0.875, lo, q), (-0.875, 2.30, q), 0.007, n=6, tag=BRASS, col='#b08a3c', caps=False)
        for y in (lo, 2.0): b.cyl((-0.875, y, z + 0.05), (-0.875, y, z + step - 0.05), 0.009, n=6, tag=BRASS, col='#b08a3c', caps=False)
    b.solid(-0.95, -0.80, Y, 2.35, -e, 2.35, 3); b.box(-0.93, -0.82, 0, 0.95, 2.45, e, BEAD, '#5b341b', 0.4); b.box(-0.96, -0.79, 0.95, 0.99, 2.40, e, None, '#7d5030'); b.solid(-0.95, -0.80, 0, 1, 2.35, e, 1)
    # skarbiec w tylnej scianie
    X = -D / 2 + T; zv = 1.75; b.box(X, X + 0.12, 0, 2.5, zv - 1.1, zv + 1.1, IRON, '#4b4a48', 0.3); b.push(X + 0.12, 1.22, zv, rz=-pi / 2); b.lathe([(1.0, 0), (1.0, 0.05), (0.92, 0.06), (0.92, 0.13), (0.86, 0.17), (0.5, 0.17), (0.48, 0.20), (0, 0.20)], 0, 0, 0, 40, IRON, '#77746c')
    for k in range(16): a = k * pi / 8; b.lathe([(0.030, 0), (0.030, 0.03), (0, 0.035)], math.cos(a) * 0.96, 0.05, math.sin(a) * 0.96, 8, BRASS, '#9c7a38')
    for k in range(3): a = k * pi / 3; b.cyl((math.cos(a) * 0.34, 0.27, math.sin(a) * 0.34), (-math.cos(a) * 0.34, 0.27, -math.sin(a) * 0.34), 0.016, n=8, tag=BRASS, col='#b08a3c'); [b.ball(0.03, s * math.cos(a) * 0.35, 0.27, s * math.sin(a) * 0.35, 8, 5, BRASS, '#b08a3c') for s in (-1, 1)]
    b.cyl((0, 0.2, 0), (0, 0.30, 0), 0.05, n=12, tag=BRASS, col='#b08a3c'); b.torus(0.24, 0.014, 0, 0.27, 0, 24, 6, BRASS, '#b08a3c'); b.pop(); b.solid(X, X + 0.35, 0, 2.5, zv - 1.1, zv + 1.1, 3, 'rock')
    for y in (0.45, 1.95): b.cyl((X + 0.2, y, zv - 1.06), (X + 0.2, y + 0.22, zv - 1.06), 0.07, n=10, tag=IRON, col='#57544e')
    b.box(X, X + 0.6, 0, 0.85, -3.6, -2.2, None, '#5b341b', 0.5); b.solid(X, X + 0.6, 0, 0.85, -3.6, -2.2); [b.box(X + 0.08, X + 0.5, 0.85 + i * 0.05, 0.895 + i * 0.05, -3.4, -3.1, LEATHER, ['#5a2a20', '#2f4034', '#4a3a20'][i % 3]) for i in range(5)]; oil_lamp(b, X + 0.3, 0.85, -2.5, 1.5)
    for i in range(5): z = -1.9 + (i % 3) * 0.3; b.push(X + 0.3, 0 if i < 3 else 0.28, z + (0.15 if i > 2 else 0)); b.lathe([(0.13, 0), (0.15, 0.08), (0.12, 0.2), (0.05, 0.26), (0.07, 0.31)], 0, 0, 0, 10, CLOTH, '#a8956c', -1); b.pop()
    b.solid(X, X + 0.5, 0, 0.5, -2.1, -1.1, 1)
    # poczekalnia: lawka, biurko, zegar
    b.box(1.2, 3.0, 0.42, 0.47, -e + 0.02, -e + 0.46, None, '#6b4426'); b.box(1.2, 3.0, 0.55, 0.95, -e + 0.02, -e + 0.06, BEAD, '#6b4426'); [b.box(x, x + 0.06, 0, 0.62, -e + 0.04, -e + 0.44, None, '#5b341b') for x in (1.2, 2.94)]; b.solid(1.2, 3.0, 0, 0.6, -e, -e + 0.46)
    b.box(1.0, 2.5, 0.72, 0.76, 2.5, 3.3, None, '#6b4426'); b.box(1.08, 1.5, 0, 0.72, 2.56, 3.24, PAINT, '#5b341b'); b.box(2.0, 2.42, 0, 0.72, 2.56, 3.24, PAINT, '#5b341b'); b.solid(1.0, 2.5, 0, 0.76, 2.5, 3.3); oil_lamp(b, 1.3, 0.76, 3.0, 1.2); b.cbox(0.3, 0.02, 0.22, 1.8, 0.77, 2.85, PAPER, '#e2d9bd', ry=0.2); chair(b, 1.75, 3.65, pi / 2)
    picture(b, 0.95, 2.2, -e, 0.7, 0.9, 'z+', '#70604a'); picture(b, 3.75, 2.2, e, 0.5, 0.7, 'z-', '#5a6250'); b.box(-e * 0, 0.16, 1.75, 2.75, e - 0.14, e, PAINT, '#4a2a16'); b.push(0.08, 2.48, e - 0.14, rx=-pi / 2); b.lathe([(0, 0.0), (0.14, 0.0), (0.15, 0.012), (0, 0.014)], 0, 0, 0, 20, PAPER, '#efe8d2'); b.pop()
    hang_lamp(b, 1.8, H, 0, 2.7, 4.5); hang_lamp(b, -2.4, H, -1.2, 2.6, 4.0); b.meta['spots'] = dict(clerk=[-1.75, -1.02 - 0.66 + 0.4, 0], use=[0.05, -1.3]); return b


def gunshop():
    b = B('w_bron', 7); D, W, H = 8.6, 7.6, 3.3; wall = (SIDING, '#465a47'); tr = '#d8cba8'; ins = wainscot('#a08d68', 1.0, '#5a3c22'); base(b, D, W)
    Wall(b, 'F', D, W).build(H, [window(-2.4, 0.75, 1.9, 1.65, tr, (4, 2)), door(0, 1.15, 2.15, tr, '#6b2a1a', open=True, glass=True), window(2.4, 0.75, 1.9, 1.65, tr, (4, 2))], out=wall, ins=ins); Wall(b, 'B', D, W).build(H, out=wall, ins=ins)
    Wall(b, 'R', D, W).build(H, [window(2.4, 1.1, 0.9, 1.3, tr)], out=wall, ins=ins); Wall(b, 'L', D, W).build(H, [window(-2.4, 1.1, 0.9, 1.3, tr)], out=wall, ins=ins); corner(b, D, W, H, tr); inside(b, D, W, H); gable(b, D, W, H, 1.15, x1=D / 2 - 0.14, wall=wall, ends=(True, False), trim=tr); false_front(b, D, W, H, 5.5, wall, tr, 'step', nb=11)
    signboard(b, 'BROŃ I AMUNICJA', D / 2 + 0.02, 4.48, 0, 4.5, 0.72, '#26201a', '#c9a24a', '#f0d68e'); porch(b, D, W, 2.2, 2.75, 4, tr, '#5f5245', step=(-1.1, 1.1), rise=0.35, pp=[-3.68, -1.3, 1.3, 3.68], rails=[(-3.6, -1.37), (1.37, 3.6)]); hang_sign(b, 'RUSZNIKARZ', D / 2 + 1.0, 2.25, -1.9)
    e = W / 2 - 0.16; X = -D / 2 + 0.16; counter(b, -1.75, -1.2, -e, 1.9, 1.0, '#5f3d22', '#7f5a36')
    # gablota na ladzie
    b.box(-1.72, -1.24, 1.0, 1.02, -1.5, 0.1, CLOTH, '#5c1f1c', 0.3); [b.box(x0, x1, y0, y1, -1.52, 0.12, BRASS, '#a8843a', 1) for x0, x1, y0, y1 in ((-1.74, -1.72, 1.0, 1.02), (-1.24, -1.22, 1.0, 1.02), (-1.74, -1.72, 1.2, 1.22), (-1.24, -1.22, 1.2, 1.22))]; b.quad((-1.73, 1.215, -1.52), (-1.23, 1.215, -1.52), (-1.23, 1.215, 0.12), (-1.73, 1.215, 0.12), GLASS, '#a8b8b4', 9, (0, 1, 0)); b.quad((-1.225, 1.0, -1.52), (-1.225, 1.0, 0.12), (-1.225, 1.215, 0.12), (-1.225, 1.215, -1.52), GLASS, '#a8b8b4', 9, (1, 0, 0)); b.meta['guns'] += [['colt', -1.48, 1.035, z, pi / 2, -pi / 2] for z in (-1.25, -0.75, -0.25)]
    for z0, z1 in ((-3.3, -0.35), (0.35, 3.3)): # stojaki z bronia na tylnej scianie
        b.box(X, X + 0.03, 0.95, 2.75, z0, z1, BEAD, '#6b4a2c', 0.4)
        for z in (z0 + 0.75, z1 - 0.75): b.box(X + 0.03, X + 0.05, 1.0, 2.7, z - 0.05, z + 0.05, None, '#4a2e19')
        for i in range(5):
            y = 1.15 + i * 0.32; b.meta['guns'].append([['lever', 'shot', 'sharps'][(i + (z0 > 0)) % 3], X + 0.11, y, (z0 + z1) / 2 + 0.22, pi / 2, 0])
            for z in (z0 + 0.75, z1 - 0.75): b.box(X + 0.05, X + 0.16, y - 0.06, y - 0.03, z - 0.02, z + 0.02, None, '#4a2e19', 1); b.box(X + 0.145, X + 0.165, y - 0.06, y + 0.02, z - 0.02, z + 0.02, None, '#4a2e19', 1)
        b.box(X, X + 0.42, 0, 0.86, z0, z1, BEAD, '#5f3d22', 0.45, 'D'); b.box(X, X + 0.46, 0.86, 0.90, z0 - 0.02, z1 + 0.02, None, '#7f5a36'); b.solid(X, X + 0.45, 0, 0.9, z0, z1)
        for i in range(9): z = z0 + 0.25 + i * 0.31; h = 0.07 + 0.03 * (i % 2); [b.box(X + 0.08, X + 0.32, 0.90 + j * h, 0.90 + (j + 1) * h - 0.003, z - 0.1, z + 0.1, PAPER, ['#8a2f22', '#3f5a3c', '#a8854a', '#5a4a38'][(i + j) % 4]) for j in range(1 + (i * 7) % 2)]
    shelves(b, -0.9, 3.0, e, 0.34, [0.35, 0.75, 1.15, 1.55, 1.95], -1, goods=['box', 'box', 'can'], top=2.3)
    b.box(-0.6, 1.2, 0.80, 0.86, -e + 0.02, -e + 0.7, None, '#7a5834'); [b.box(x, x + 0.09, 0, 0.8, z, z + 0.09, None, '#5f4226') for x in (-0.56, 1.07) for z in (-e + 0.06, -e + 0.58)]; b.box(-0.5, 1.1, 0.25, 0.28, -e + 0.1, -e + 0.6, None, '#6b4d2e'); b.solid(-0.6, 1.2, 0, 0.86, -e, -e + 0.7) # warsztat z imadlem
    b.box(0.75, 0.95, 0.86, 1.0, -e + 0.5, -e + 0.64, IRON, '#3b3a3a'); b.box(0.75, 0.95, 0.90, 1.0, -e + 0.68, -e + 0.74, IRON, '#3b3a3a'); b.cyl((0.85, 0.93, -e + 0.6), (0.85, 0.93, -e + 0.88), 0.014, n=8, tag=IRON, col='#55524c'); b.cyl((0.75, 0.93, -e + 0.87), (0.95, 0.93, -e + 0.87), 0.007, n=6, tag=IRON, col='#55524c')
    for i in range(6): x = -0.4 + i * 0.16; b.cyl((x, 0.875, -e + 0.2), (x + 0.02, 0.875, -e + 0.42), 0.012, n=6, col='#8a5a2e'); b.cyl((x + 0.02, 0.875, -e + 0.42), (x + 0.03, 0.875, -e + 0.56), 0.006, n=6, tag=IRON, col='#77746c')
    crate(b, 2.6, 0, -2.9, 0.8, 0.5, 0.5, 0.1); crate(b, 2.55, 0.52, -2.95, 0.6, 0.36, 0.42, -0.15); barrel(b, 3.5, 0, -3.1, 0.75, 0.24); b.solid(2.2, 3.8, 0, 0.8, -3.5, -2.6); picture(b, 1.9, 1.95, -e, 0.6, 0.8, 'z+', '#cbb98f', '#6b4a2c')
    hang_lamp(b, 1.3, H, 0.2, 2.3, 4.0); hang_lamp(b, -2.5, H, 0, 2.3, 4.2); b.meta['spots'] = dict(clerk=[-2.35, 0.75, 0], use=[-0.75, 0.75]); return b


def merchant():
    b = B('w_kupiec', 11); D, W, H = 10.0, 9.6, 3.4; wall = (SIDING, '#b08a4e'); tr = '#f0e6cc'; ins = wainscot('#b3a484', 0.9, '#6b4a2e'); base(b, D, W); sh = '#7c2d20'
    Wall(b, 'F', D, W).build(H, [window(-2.9, 0.65, 2.5, 1.8, tr, (5, 2)), door(0, 1.7, 2.2, tr, sh, open=True, double=True, glass=True), window(2.9, 0.65, 2.5, 1.8, tr, (5, 2))], out=wall, ins=ins); Wall(b, 'B', D, W).build(H, [window(-3.2, 1.2, 0.9, 1.2, tr)], out=wall, ins=ins)
    Wall(b, 'R', D, W).build(H, [window(4.0, 1.1, 0.9, 1.3, tr)], out=wall, ins=ins); Wall(b, 'L', D, W).build(H, [window(4.0, 1.1, 0.9, 1.3, tr)], out=wall, ins=ins); corner(b, D, W, H, tr); inside(b, D, W, H); gable(b, D, W, H, 1.5, x1=D / 2 - 0.14, wall=wall, ends=(True, False), trim=tr); false_front(b, D, W, H, 5.7, wall, tr, 'flat', nb=13)
    signboard(b, 'KUPIEC', D / 2 + 0.02, 4.78, 0, 4.6, 0.78, sh, '#e8d7a0', '#fff0c4'); signboard(b, 'SKUP ZWIERZYNY I SKÓR', D / 2 + 0.02, 4.12, 0, 4.2, 0.34, '#3b2d20', '#8a6a40', '#e8d7a8', 0.03); porch(b, D, W, 2.6, 2.8, 5, tr, '#5f5245', step=(-1.5, 1.5), rise=0.42, pp=[-4.68, -1.75, 1.75, 4.68])
    e = W / 2 - 0.16; X = -D / 2 + 0.16; counter(b, -2.7, -2.1, -2.7, 2.7, 1.0, '#6b4426', '#8a6238'); shelves(b, -3.9, 3.2, e, 0.36, [0.3, 0.72, 1.12, 1.50, 1.88], -1, goods=['can', 'jar', 'box', 'bottle'], top=2.25); shelves(b, -3.9, 3.2, -e, 0.40, [0.3, 0.80, 1.30, 1.80], 1, goods=['cloth', 'box', 'cloth', 'can'], top=2.25)
    shelves(b, -3.2, 3.2, X, 0.34, [0.9, 1.3, 1.68, 2.05], 1, goods=['jar', 'can', 'bottle', 'box'], top=2.4, axis='z')
    b.box(-2.55, -2.25, 1.0, 1.06, 1.5, 1.9, IRON, '#3b3330'); b.lathe([(0.02, 0), (0.02, 0.3)], -2.4, 1.06, 1.7, 8, BRASS, '#b08a3c'); b.cyl((-2.4, 1.34, 1.35), (-2.4, 1.34, 2.05), 0.008, n=6, tag=BRASS, col='#b08a3c') # waga
    for z in (1.38, 2.02): b.lathe([(0, 0), (0.08, 0.005), (0.10, 0.025), (0.098, 0.026), (0.07, 0.01), (0, 0.006)], -2.4, 1.13, z, 14, BRASS, '#b08a3c'); [b.cyl((-2.4 + k * 0.09, 1.155, z), (-2.4, 1.34, z), 0.002, n=3, tag=BRASS, col='#b08a3c', caps=False) for k in (-1, 1)]
    for i in range(4): jar(b, -2.4, 1.0, -2.4 + i * 0.2, ['#a3402a', '#c98f2e', '#d8c8a0', '#6a7a3a'][i])
    b.box(-2.62, -2.2, 1.0, 1.28, -0.95, -0.55, BRASS, '#8a6a34', 0.2); b.cyl((-2.28, 1.2, -0.53), (-2.28, 1.3, -0.42), 0.012, n=6, tag=IRON, col='#33302d') # kasa
    # srodek sklepu
    for x, z in ((0.6, -1.7), (1.25, -1.85), (0.85, -2.3)): barrel(b, x, 0, z, 0.78, 0.27, False); [b.ball(0.045, x + 0.16 * math.cos(i * 2.4) * (i / 14) ** 0.5, 0.775 + 0.02 * (i % 3), z + 0.16 * math.sin(i * 2.4) * (i / 14) ** 0.5, 7, 5, GLOSS, ['#a0301f', '#8a9a3a', '#b08040'][int(x * 10) % 3]) for i in range(15)]
    b.solid(0.3, 1.5, 0, 0.8, -2.6, -1.45)
    for i, (x, z, r) in enumerate(((1.0, 2.0, 0.2), (1.55, 2.25, 1.0), (1.1, 2.55, 2.0), (1.35, 2.15, 0.6))): sack(b, x, 0.52 if i == 3 else 0, z, r)
    b.solid(0.75, 1.8, 0, 0.6, 1.75, 2.8); crate(b, -0.4, 0, 2.2, 0.8, 0.45, 0.6, 0.1, lid=False); [b.ball(0.05, -0.65 + (i % 5) * 0.12, 0.40, 2.0 + (i // 5) * 0.12, 7, 5, GLOSS, '#b5772c') for i in range(20)]; b.solid(-0.85, 0.05, 0, 0.46, 1.9, 2.5)
    for i in range(5): z = -1.6 + i * 0.8; b.cyl((1.0, 2.9, z), (1.0, 2.55 - 0.1 * (i % 2), z), 0.004, n=4, tag=IRON, col='#33302d', caps=False); b.lathe([(0, 0), (0.11, 0.02), (0.13, 0.14), (0.125, 0.14), (0.1, 0.03), (0, 0.015)], 1.0, 2.35 - 0.1 * (i % 2), z, 12, TIN if i % 2 else BRASS, '#8f8b82' if i % 2 else '#a8703a')
    b.box(0.97, 1.03, 2.88, 2.94, -2.2, 2.2, None, '#5d4128')
    for s in (-1, 1): # wystawa w oknach
        b.box(4.05, 4.80, 0, 0.6, s * 1.7, s * 4.2, BEAD, '#6b4a2e', 0.5, 'D'); b.solid(4.05, 4.80, 0, 0.6, s * 1.7, s * 4.2)
        for i in range(5): z = s * (2.0 + i * 0.48); [can(b, 4.45, 0.6 + j * 0.121, z + (k - (2 - j) / 2) * 0.1, col=['#a33a24', '#2f5a3a'][i % 2]) for j in range(3) for k in range(3 - j)] if i % 2 == 0 else (jar(b, 4.4, 0.6, z, '#c98f2e'), jar(b, 4.55, 0.6, z + 0.15, '#8c2f24'))
    # ganek: beczki, skrzynie, worki; obok rama z hakami na zwierzyne
    X1 = D / 2; barrel(b, X1 + 0.4, 0, -3.9); barrel(b, X1 + 0.45, 0, -3.25); crate(b, X1 + 0.45, 0, 3.7, 0.5, 0.45, 0.7); crate(b, X1 + 0.42, 0.47, 3.75, 0.42, 0.34, 0.55, 0.15); sack(b, X1 + 0.4, 0, 2.9, 1.4); sack(b, X1 + 0.95, 0, 4.1, 0.4); b.solid(X1, X1 + 0.75, 0, 0.92, -4.2, -2.95); b.solid(X1, X1 + 0.75, 0, 0.8, 2.6, 4.2)
    zf = W / 2 + 1.9; pc = '#6a523a'
    for x in (1.0, 4.2): [b.cyl((x, G - 0.2, zf + s * 0.6), (x, 2.2, zf - s * 0.05), 0.055, 0.045, 8, col=pc) for s in (-1, 1)]; b.solid(x - 0.1, x + 0.1, G, 2.2, zf - 0.5, zf + 0.5)
    b.cyl((0.7, 2.12, zf), (4.5, 2.12, zf), 0.05, n=8, col=pc)
    for i in range(6): x = 1.35 + i * 0.5; b.cyl((x, 2.10, zf), (x, 1.86, zf), 0.006, n=5, tag=IRON, col='#3b3733', caps=False); b.torus(0.035, 0.006, x, 1.825, zf, 10, 5, IRON, '#3b3733', 'z', pi * 1.4)
    for i, (x, c) in enumerate(((1.85, '#7a5230'), (2.85, '#5d4633'), (3.85, '#8c6a42'))): # suszace sie skory
        n, m = 8, 10; P = []; F = []
        for j in range(m + 1):
            for k in range(n + 1): u, v = k / n - 0.5, j / m; w = 0.30 * (1 + 0.35 * math.exp(-((v - 0.12) / 0.1) ** 2) + 0.35 * math.exp(-((v - 0.86) / 0.1) ** 2)); P.append((x + u * 2 * w, 1.84 - v * 1.15, zf + 0.03 * math.sin(u * 7 + v * 4 + i)))
        for j in range(m):
            for k in range(n): q = j * (n + 1) + k; F += [[q, q + 1, q + n + 2], [q, q + n + 2, q + n + 1]]
        for s in (1, -1): b.add(np.array(P) + [0, 0, 0.004 * s], np.tile([0, 0, s], (len(P), 1)), F if s < 0 else [f[::-1] for f in F], LEATHER if s > 0 else CLOTH, c)
    b.sign('SKUP', 2.6, 2.42, zf + 0.03, 0.9, 0.26, 'z+', '#ecdcae'); b.box(2.1, 3.1, 2.26, 2.58, zf - 0.02, zf + 0.02, PAINT, sh)
    hang_lamp(b, 2.4, H, 0, 2.5, 4.2); hang_lamp(b, -1.0, H, 0, 2.5, 4.2); hang_lamp(b, -3.6, H, 0, 2.5, 2.6); b.meta['spots'] = dict(clerk=[-3.35, 0.2, 0], use=[-1.55, 0.2], rack=[2.8, zf]); return b


def hat_display(b, x, y, z, col, crown=0.075, h=0.11, brim=0.15, dome=False):
    """kapelusz na wystawie: rondo + glowa z tasma"""
    prof = [(0, 0), (brim, 0.006), (brim, 0.020), (crown * 1.06, 0.020)]
    if dome: prof += [(crown * 1.02, 0.020 + h * 0.45), (crown * 0.86, 0.020 + h * 0.82), (crown * 0.5, 0.020 + h), (0, 0.020 + h)]
    else: prof += [(crown * 0.98, 0.020 + h * 0.55), (crown * 0.82, 0.020 + h), (crown * 0.36, 0.020 + h * 1.04), (0, 0.020 + h)]
    b.lathe(prof, x, y, z, 20, CLOTH, col, 0.55); b.lathe([(crown * 1.03, 0.028), (crown * 1.03, 0.052)], x, y, z, 20, CLOTH, mul(col, 0.42), 0.9)


def hat_stand(b, x, y, z, col, **k):
    b.lathe([(0.065, 0), (0.065, 0.018), (0.022, 0.035), (0.018, 0.20), (0.040, 0.225), (0.030, 0.245), (0, 0.25)], x, y, z, 12, WY, '#5a3e24', 0.7)
    hat_display(b, x, y + 0.24, z, col, **k)


def clothier():
    b = B('w_sklep', 29); D, W, H = 8.6, 7.6, 3.3; wall = (SIDING, '#5d7484'); tr = '#f0e6cf'; ins = wainscot('#bca98a', 1.0, '#5a3c22'); base(b, D, W, '#8d8377')
    Wall(b, 'F', D, W).build(H, [window(-2.4, 0.75, 1.9, 1.65, tr, (4, 2)), door(0, 1.15, 2.15, tr, '#5b3a52', open=True, glass=True), window(2.4, 0.75, 1.9, 1.65, tr, (4, 2))], out=wall, ins=ins); Wall(b, 'B', D, W).build(H, out=wall, ins=ins)
    Wall(b, 'R', D, W).build(H, [window(-2.4, 1.1, 0.9, 1.3, tr)], out=wall, ins=ins); Wall(b, 'L', D, W).build(H, [window(-2.4, 1.1, 0.9, 1.3, tr)], out=wall, ins=ins); corner(b, D, W, H, tr); inside(b, D, W, H, fl='#83684a', ce='#9a8262'); gable(b, D, W, H, 1.15, x1=D / 2 - 0.14, wall=wall, ends=(True, False), trim=tr); false_front(b, D, W, H, 5.7, wall, tr, 'step', nb=11)
    signboard(b, 'UBRANIA I KAPELUSZE', D / 2 + 0.02, 4.62, 0, 5.0, 0.72, '#33293b', '#d3ad62', '#f4e4c2'); signboard(b, 'SKLEP Z UBRANIAMI', D / 2 + 0.02, 3.96, 0, 3.6, 0.30, '#2c2620', '#8f7448', '#ead7ac', 0.03)
    porch(b, D, W, 2.2, 2.75, 4, tr, '#5f5245', step=(-1.1, 1.1), rise=0.35, pp=[-3.68, -1.3, 1.3, 3.68], rails=[(-3.6, -1.37), (1.37, 3.6)]); hang_sign(b, 'KRAWIEC', D / 2 + 1.0, 2.25, -1.9)
    e = W / 2 - 0.16; X = -D / 2 + 0.16
    counter(b, -1.75, -1.2, -e, 1.9, 1.0, '#5f3d22', '#7f5a36')
    shelves(b, -3.2, 3.2, X, 0.34, [0.9, 1.3, 1.68, 2.05], 1, goods=['cloth', 'cloth', 'box'], top=2.4, axis='z')
    shelves(b, -1.8, 0.3, e, 0.34, [0.32, 0.72, 1.12, 1.52, 1.92], -1, goods=['cloth', 'box', 'cloth', 'can'], top=2.3)
    # lustro na prawej scianie
    b.box(1.55, 2.55, 1.22, 2.42, e - 0.03, e - 0.005, PAINT, '#7a5a2e'); b.quad((1.65, 1.30, e - 0.031), (2.45, 1.30, e - 0.031), (2.45, 2.34, e - 0.031), (1.65, 2.34, e - 0.031), GLASS, '#a7b8b0', 9, (0, 0, -1))
    for k in range(5): b.cyl((1.64 + k * 0.2, 1.26, e - 0.07), (1.64 + k * 0.2, 1.26, e - 0.02), 0.012, n=6, tag=BRASS, col='#b08a3c')
    # na ladzie: kapelusze na stojakach, pudelka, kasa
    hat_stand(b, -1.52, 1.0, -0.9, '#8a6d4c', crown=0.082, h=0.115, brim=0.16); hat_stand(b, -1.45, 1.0, 0.95, '#1c1916', crown=0.074, h=0.112, brim=0.09, dome=True)
    for i, (z, c) in enumerate(((-1.9, '#7d2f2a'), (-1.5, '#3e5470'), (0.2, '#b79a5c'))): b.lathe([(0, 0), (0.17, 0), (0.17, 0.11), (0.18, 0.12), (0, 0.12)], -1.5, 1.0 + (i % 2) * 0.125, z, 14, PAPER, c, 0.8)
    b.box(-1.65, -1.28, 1.0, 1.22, 1.45, 1.82, BRASS, '#8a6a34', 0.2); b.cyl((-1.28, 1.12, 1.40), (-1.18, 1.24, 1.40), 0.012, n=6, tag=IRON, col='#33302d')
    # stojak z gotowymi ubraniami
    for z in (-2.45, -0.65): b.lathe([(0.15, 0), (0.15, 0.04), (0.035, 0.08), (0.028, 1.95), (0.05, 2.02), (0, 2.05)], 1.85, 0, z, 12, WY, '#5d4128', 0.7)
    b.cyl((1.85, 2.0, -2.50), (1.85, 2.0, -0.60), 0.032, n=10, col='#5d4128'); b.solid(1.68, 2.02, 0, 2.0, -2.55, -0.55)
    for i, c in enumerate(('#7d2f2a', '#3e5470', '#8a7a4a', '#55663f', '#9a8f7c', '#6a3f5a')):
        z = -2.32 + i * 0.29; hgt = 0.88 + 0.1 * (i % 2); b.cyl((1.85, 1.985, z), (1.85, 1.80, z), 0.006, n=5, tag=IRON, col='#3b3733', caps=False); b.box(1.82, 1.88, 1.80 - hgt, 1.80, z - 0.085, z + 0.085, CLOTH, c, 0.45)
    # okragly stolik z czapkami i tkaninami
    b.lathe([(0.34, 0), (0.30, 0.03), (0.07, 0.10), (0.06, 0.66), (0.10, 0.72)], 1.55, 0, 1.45, 16, WY, '#6b4a2c'); b.lathe([(0, 0.74), (0.62, 0.74), (0.66, 0.78), (0.62, 0.82), (0, 0.82)], 1.55, 0, 1.45, 24, WX, '#7f5a36'); b.solid(1.05, 2.05, 0, 0.82, 0.95, 1.95)
    hat_stand(b, 1.40, 0.82, 1.27, '#cdbb98', crown=0.086, h=0.13, brim=0.17); hat_stand(b, 1.78, 0.82, 1.60, '#b48a4a', crown=0.085, h=0.15, brim=0.22); hat_stand(b, 1.36, 0.82, 1.68, '#39434f', crown=0.072, h=0.11, brim=0.145)
    b.cyl((1.72, 0.83, 1.18), (1.55, 0.83, 1.18), 0.055, n=10, tag=CLOTH, col='#7a3f4c'); b.cyl((1.95, 0.86, 1.20), (1.75, 0.86, 1.20), 0.050, n=10, tag=CLOTH, col='#3e5470')
    # stol warsztatowy krawca: material, nozyce
    b.box(-0.4, 1.1, 0.78, 0.83, -2.65, -1.9, None, '#7a5834'); [b.box(x - 0.05, x + 0.05, 0, 0.78, z - 0.05, z + 0.05, None, '#5f4226') for x in (-0.3, 1.0) for z in (-2.57, -1.98)]; b.solid(-0.4, 1.1, 0, 0.83, -2.65, -1.9)
    b.box(-0.25, 0.55, 0.835, 0.845, -2.52, -2.02, CLOTH, '#8c5a62', 0.5); b.box(0.35, 0.85, 0.845, 0.855, -2.45, -2.08, CLOTH, '#4a6a6e', 0.5)
    b.box(0.02, 0.26, 0.86, 0.87, -2.20, -2.16, IRON, '#9a9a9a', 9); b.box(0.02, 0.26, 0.86, 0.87, -2.16, -2.12, IRON, '#b4b4b4', 9); b.torus(0.035, 0.008, 0.0, 0.865, -2.20, 12, 5, IRON, '#3b3733'); b.torus(0.035, 0.008, 0.0, 0.865, -2.14, 12, 5, IRON, '#3b3733')
    # wystawa w oknach: kapelusze i zlozone tkaniny
    for s in (-1, 1):
        b.box(3.45, 4.15, 0, 0.55, s * 1.55, s * 3.35, BEAD, '#6b4a2e', 0.5, 'D'); b.solid(3.45, 4.15, 0, 0.55, s * 1.55, s * 3.35)
        hat_stand(b, 3.8, 0.55, s * 2.15, '#8a6d4c' if s < 0 else '#c8a35a', crown=0.08, h=0.12, brim=0.17); hat_stand(b, 3.8, 0.55, s * 2.85, '#b48a4a' if s < 0 else '#cdbb98', crown=0.085, h=0.13, brim=0.19)
        for i in range(3): b.box(3.6, 4.0, 0.55 + i * 0.07, 0.55 + (i + 1) * 0.07 - 0.004, s * 1.8, s * 2.9, CLOTH, ['#7d2f2a', '#3e5470', '#8a7a4a'][i % 3], 0.5)
    hang_lamp(b, 2.4, H, 0, 2.5, 4.2); hang_lamp(b, -1.0, H, 0, 2.5, 4.2); hang_lamp(b, -3.1, H, 0, 2.5, 2.6)
    b.meta['spots'] = dict(clerk=[-2.35, 0.75, 0], use=[-0.75, 0.75]); return b


# ---------------- domy ----------------
def house1():
    b = B('w_dom1', 13); D, W, H, R = 7.4, 6.6, 2.9, 2.3; wall = (SIDING, '#9db0ac'); tr = '#f2ece0'; base(b, D, W); k = dict(trim=tr, dark=True, curtain='#e6dfd0', shutter='#3f5a58')
    Wall(b, 'F', D, W).build(H, [window(-2.0, 0.85, 0.85, 1.45, **k), door(0, 1.0, 2.1, tr, '#7c2d20'), window(2.0, 0.85, 0.85, 1.45, **k)], out=wall, inner=False); Wall(b, 'B', D, W).build(H, [window(0, 0.9, 0.9, 1.4, **k)], out=wall, inner=False)
    for s in 'LR': Wall(b, s, D, W).build(H, [window(u, 0.85, 0.9, 1.45, **k) for u in (-1.7, 1.5)], out=wall, inner=False)
    corner(b, D, W, H, tr); gable(b, D, W, H, R, 0.4, wall=wall, trim=tr, col='#6a5242'); w = Wall(b, 'F', D, W); window(0, 3.45, 0.75, 1.0, tr, dark=True, curtain='#e6dfd0', head='gable')['f'](w, dict(r=(-0.375, 0.375, 3.45, 4.45)), -0.02)
    porch(b, D, W, 1.9, 2.45, 4, tr, '#6a5242', rise=0.40, step=(-0.8, 0.8), pp=[-3.18, -1.0, 1.0, 3.18], rails=[(-3.1, -1.07), (1.07, 3.1)]); chimney(b, -1.2, 1.2, 3.6, 5.9); x = D / 2 + 0.35
    b.box(x, x + 0.42, 0.40, 0.44, 1.7, 2.9, None, '#6b4a2c'); b.box(x - 0.02, x + 0.02, 0.55, 0.9, 1.7, 2.9, None, '#6b4a2c'); [b.box(x + 0.02, x + 0.40, 0, 0.40, z, z + 0.05, None, '#5d3f26') for z in (1.75, 2.8)]; b.solid(x, x + 0.42, 0, 0.5, 1.7, 2.9); b.meta['spots'] = dict(sit=[x + 0.22, 2.3, 0]); return b


def house2():
    b = B('w_dom2', 17); D, W, H, R = 8.2, 7.4, 5.6, 2.6; wall = (SIDING, '#cbb27c'); tr = '#f4eedf'; base(b, D, W, '#86705c', BRICK); k = dict(trim=tr, dark=True, curtain='#efe8d8', shutter='#38513c')
    Wall(b, 'F', D, W).build(H, [window(-2.25, 0.8, 0.95, 1.7, **k), door(0, 1.05, 2.15, tr, '#38513c'), window(2.25, 0.8, 0.95, 1.7, **k)] + [window(u, 3.55, 0.9, 1.5, **k) for u in (-2.25, 0, 2.25)], out=wall, inner=False); Wall(b, 'B', D, W).build(H, [window(u, y, 0.9, 1.4, trim=tr, dark=True) for u in (-1.8, 1.8) for y in (0.9, 3.6)], out=wall, inner=False)
    for s in 'LR': Wall(b, s, D, W).build(H, [window(u, y, 0.9, h, **k) for u in (-2.2, 1.9) for y, h in ((0.8, 1.6), (3.55, 1.5))], out=wall, inner=False)
    corner(b, D, W, H, tr); gable(b, D, W, H, R, 0.45, wall=(SHINGLE, '#a8905c'), trim=tr, col='#4f4a48'); x = D / 2; b.mould([(0, -0.08), (0.03, -0.08), (0.05, 0.05), (0.09, 0.08), (0, 0.10)], (x, H, -W / 2), (x, H, W / 2), (1, 0, 0), PAINT, tr)
    b.push(x, H + 1.05, 0, rz=-pi / 2); b.lathe([(0, 0.01), (0.38, 0.01)][::-1], n=24, tag=GLOSS, col='#2a3436'); b.lathe([(0.50, 0), (0.50, 0.05), (0.38, 0.05), (0.38, 0.0)], n=24, tag=PAINT, col=tr); b.pop(); [b.box(x + 0.02, x + 0.035, *q, PAINT, tr) for q in ((H + 0.67, H + 1.43, -0.015, 0.015), (H + 1.035, H + 1.065, -0.38, 0.38))]
    n = 13; tn = R / (W / 2) # koronka w szczycie
    for s in (-1, 1):
        for i in range(n): u = (i + 0.5) / n; z = s * (W / 2 + 0.45) * (1 - u); y = H + R - abs(z) * tn - 0.13; b.push(x + 0.45, y, z, rz=-pi / 2); b.lathe([(0.0, 0), (0.12, 0), (0.12, 0.03), (0, 0.03)], n=10, tag=PAINT, col=tr); b.pop()
    porch(b, D, W, 2.1, 2.75, 4, tr, '#4f4a48', rise=0.40, step=(-0.9, 0.9), pp=[-3.58, -1.1, 1.1, 3.58], rails=[(-3.5, -1.17), (1.17, 3.5)]); chimney(b, -1.6, -1.6, 6.2, 9.2, 0.65, 0.5, '#7a4030'); chimney(b, 1.8, 1.9, 6.2, 8.9, 0.6, 0.45, '#7a4030'); b.meta['spots'] = dict(sit=[x + 0.5, 2.3, 0]); return b


def adobe():
    b = B('w_dom3', 19); D, W, H = 6.6, 9.0, 3.0; col = '#b98660'; wall = (ADOBE, col); k = dict(trim='#6b4a2e', dark=True, curtain='#b05a34', head='none')
    Wall(b, 'F', D, W).build(H, [window(-2.9, 0.95, 0.85, 1.1, **k), door(-0.6, 1.0, 2.05, '#5d4128', '#2f6a74', transom=False), window(1.7, 0.95, 0.85, 1.1, **k), window(3.4, 0.95, 0.7, 1.1, **k)], T=0.3, out=wall, inner=False, mat='rock'); Wall(b, 'B', D, W).build(H, [window(0, 1.2, 0.7, 0.8, **k)], T=0.3, out=wall, inner=False, mat='rock')
    for s in 'LR': Wall(b, s, D, W).build(H, [window(0.4, 1.0, 0.75, 1.0, **k)], T=0.3, out=wall, inner=False, mat='rock')
    R = 0.16; P = H + 0.55 # zaokraglony parapet
    for s, a, c, n in (('x', D / 2, W / 2, 1), ('x', -D / 2, W / 2, -1), ('z', W / 2, D / 2, 1), ('z', -W / 2, D / 2, -1)):
        m = (lambda o, y, u: (o, y, u)) if s == 'x' else (lambda o, y, u: (u, y, o)); pr = [(0, H), (0, P - R)] + [(-R + R * math.cos(t), P - R + R * math.sin(t)) for t in np.linspace(0, pi, 7)[1:]] + [(-2 * R, H + 0.1)]; q = c
        for (o0, y0), (o1, y1) in zip(pr[:-1], pr[1:]): b.quad(m(a + n * o0, y0, -q), m(a + n * o0, y0, q), m(a + n * o1, y1, q), m(a + n * o1, y1, -q), *wall, 0.5, np.array(m(n * (y1 - y0), o0 - o1, 0)))
    b.quad((-D / 2, H + 0.12, -W / 2), (D / 2, H + 0.12, -W / 2), (D / 2, H + 0.12, W / 2), (-D / 2, H + 0.12, W / 2), ADOBE, mul(col, 0.85), 0.8, (0, 1, 0)); b.solid(-D / 2, D / 2, H, P, -W / 2, W / 2, 2)
    for i in range(10): z = -W / 2 + 0.5 + i * (W - 1) / 9; y = 2.62 + 0.02 * math.sin(i * 5); b.cyl((D / 2 - 0.1, y, z), (D / 2 + 0.42 + 0.06 * math.sin(i * 3), y, z), 0.075, 0.07, 10, col='#6b5138'); b.cyl((-D / 2 + 0.1, y, z), (-D / 2 - 0.35, y, z), 0.07, n=8, col='#6b5138')
    for z, h in ((-W / 2 + 0.1, 1.7), (W / 2 - 0.1, 2.0)): b.quad((D / 2 + 0.55, G - 0.2, z - 0.35), (D / 2 + 0.55, G - 0.2, z + 0.35), (D / 2 + 0.02, h, z + 0.28), (D / 2 + 0.02, h, z - 0.28), *wall, 0.4, (1, 0.3, 0)); [b.quad((D / 2 + 0.55, G - 0.2, z + s * 0.35), (D / 2, G - 0.2, z + s * 0.35), (D / 2, h, z + s * 0.28), (D / 2 + 0.02, h, z + s * 0.28), *wall, 0.4, (0, 0, s)) for s in (-1, 1)]; b.solid(D / 2, D / 2 + 0.4, G, 1.2, z - 0.35, z + 0.35, 3, 'rock')
    x0 = D / 2; b.box(x0, x0 + 1.0, G - 0.2, -0.02, -1.5, 0.4, STONE, '#a08a70', 0.5, 'D'); b.floor(x0 - 0.1, x0 + 1.0, -1.5, 0.4, -0.02); b.solid(x0, x0 + 1, G - 0.3, -0.04, -1.5, 0.4, 8)
    for x, y in ((0.2, 0), (0.75, 0)): b.cyl((x, G, W / 2 + 0.95), (x, 3.75, W / 2 + 0.12), 0.035, n=8, col='#7d6142') # drabina
    for i in range(10): v = (i + 0.7) / 10.5; b.cyl((0.12, G + v * 4.1, W / 2 + 0.95 - 0.83 * v), (0.83, G + v * 4.1, W / 2 + 0.95 - 0.83 * v), 0.02, n=6, col='#7d6142')
    for i, z in enumerate((0.75, 0.95, 4.0)): # sznury papryki, dzban
        if i == 2: b.lathe([(0, 0), (0.16, 0), (0.24, 0.2), (0.22, 0.36), (0.11, 0.46), (0.14, 0.52), (0.12, 0.52), (0.09, 0.46)], x0 + 0.5, G, z - 0.7, 16, ADOBE, '#a0583a', -1); continue
        for j in range(16): a = j * 2.4; b.ball(0.028, x0 + 0.05 + 0.03 * math.cos(a), 2.25 - j * 0.045, z + 0.035 * math.sin(a), 6, 4, GLOSS, '#8c1f14', 1.7)
    b.meta['spots'] = dict(sit=[x0 + 0.5, 2.6, 0]); return b


def church():
    b = B('w_kosciol', 23); D, W, H, R = 11.0, 7.2, 4.0, 3.7; wall = (SIDING, '#e4dfd2'); tr = '#f4f0e4'; base(b, D, W); k = dict(trim=tr, dark=True, head='arch', grid=(2, 4)); T = 2.6; xt = D / 2 - T / 2 + 1.0
    Wall(b, 'F', D, W).build(H, [window(-2.4, 1.0, 0.7, 2.0, **k), window(2.4, 1.0, 0.7, 2.0, **k)], out=wall, inner=False); Wall(b, 'B', D, W).build(H, [window(0, 1.4, 1.0, 2.0, **k)], out=wall, inner=False)
    for s in 'LR': Wall(b, s, D, W).build(H, [window(u, 0.95, 0.8, 2.2, **k) for u in (-3.9, -1.5, 0.9, 3.3)], out=wall, inner=False)
    corner(b, D, W, H, tr); gable(b, D, W, H, R, 0.4, wall=wall, trim=tr, col='#57504a')
    x1 = xt + T / 2; b.push(xt, 0, 0); sub = B.__new__(B); t = Wall(b, 'F', T, T); door(0, 1.5, 2.4, tr, '#5a2e1c', double=True)['f'](t, dict(r=(-0.75, 0.75, 0, 2.82)), 0.06) # wieza
    Wt = {s: Wall(b, s, T, T) for s in 'FBLR'}
    for s, w in Wt.items(): w.panel(G - 0.3, 8.3, 0, *wall, [(-0.75, 0.75, 0, 2.82)] if s == 'F' else [], sub=0.5); w.box(-0.45, 0.45, 6.2, 7.5, 0, 0.03, PAINT, tr); [w.box(-0.36, 0.36, 6.28 + i * 0.12, 6.37 + i * 0.12, 0.03, 0.055 + 0.01 * (i % 2), PAINT, '#8d897c') for i in range(10)]
    corner(b, T, T, 8.3, tr); b.meta['boxes'] = [q for q in b.meta['boxes'] if not (abs(q[0] + T / 2) < 0.2 and q[6] == 3 and q[5] - q[4] < 2)] if False else b.meta['boxes']
    for s, o in (('F', (1, 0, 0)), ('B', (-1, 0, 0)), ('R', (0, 0, 1)), ('L', (0, 0, -1))): w = Wt[s]; b.mould([(0, -0.25), (0.05, -0.25), (0.08, -0.1), (0.20, 0.02), (0.22, 0.08), (0, 0.1)], w.map(-T / 2 - 0.2, 8.3, 0), w.map(T / 2 + 0.2, 8.3, 0), o, PAINT, tr); b.mould([(0, -0.06), (0.06, -0.02), (0.08, 0.04), (0, 0.06)], w.map(-T / 2 - 0.05, 5.6, 0), w.map(T / 2 + 0.05, 5.6, 0), o, PAINT, tr)
    ap = np.array([0, 13.2, 0]); q = T / 2 + 0.24; cs = [(q, 8.38, -q), (q, 8.38, q), (-q, 8.38, q), (-q, 8.38, -q)]
    for i in range(4): a, c = np.array(cs[i]), np.array(cs[(i + 1) % 4]); n = np.cross(c - a, ap - a); n = n if np.dot(n, (a + c) / 2 * [1, 0, 1]) > 0 else -n; m0, m1 = a + (ap - a) * 0.12 * np.array([1.9, 1, 1.9]), c + (ap - c) * 0.12 * np.array([1.9, 1, 1.9]); b.quad(a, c, m1, m0, SHINGLE, '#57504a', 0.5, n); b.quad(m0, m1, ap, ap, SHINGLE, '#57504a', 0.6, n)
    b.box(-0.035, 0.035, 13.0, 14.2, -0.035, 0.035, PAINT, '#d8b45a'); b.box(-0.034, 0.034, 13.75, 13.83, -0.3, 0.3, PAINT, '#d8b45a'); b.pop(); b.solid(xt - T / 2, x1, G - 0.4, 12, -T / 2, T / 2)
    b.box(x1, x1 + 1.2, G - 0.3, 0, -1.3, 1.3, None, '#80674a', 0.5, 'D'); b.box(x1 + 1.2, x1 + 1.52, G - 0.3, -0.17, -1.3, 1.3, None, '#80674a', 0.5, 'D'); b.floor(x1 - 0.1, x1 + 1.2, -1.3, 1.3); b.floor(x1 + 1.2, x1 + 1.52, -1.3, 1.3, -0.17); b.solid(x1, x1 + 1.2, G - 0.4, -0.02, -1.3, 1.3, 8); b.meta['spots'] = {}; return b


def barn():
    b = B('w_stajnia', 29); D, W, H, R = 11.0, 8.8, 3.7, 3.1; col = '#7c3424'; wall = (BEAD, col); tr = '#d9cdb0'; ins = ((BEAD, '#6b5236', G, 9),); y0 = G - 0.3
    hole = lambda u, w, y, h: dict(r=(u - w / 2, u + w / 2, y, y + h), f=lambda *a: None)
    Wall(b, 'F', D, W).build(H, [hole(0, 3.4, G - 0.3, 3.5)], out=wall, ins=ins, y0=y0); Wall(b, 'B', D, W).build(H, [hole(0, 3.0, G - 0.3, 3.3)], out=wall, ins=ins, y0=y0)
    for s in 'LR': Wall(b, s, D, W).build(H, [window(u, 1.1, 0.8, 0.8, tr) for u in (-3.6, 0, 3.6)], out=wall, ins=ins, y0=y0)
    corner(b, D, W, H, tr, y0); gable(b, D, W, H, R, 0.5, wall=wall, trim=tr, col='#4d453e', inner=(BEAD, '#6b5236')); x = D / 2; b.meta['inside'] = [-x + 0.16, x - 0.1, -W / 2 + 0.16, W / 2 - 0.16, H]
    for s in (-1, 1): # wrota odsuniete na bok
        z0, z1 = s * 1.72, s * 3.5; b.box(x + 0.03, x + 0.08, G + 0.05, 3.05, z0, z1, BEAD, mul(col, 1.1), 0.5); [b.box(x + 0.08, x + 0.10, *q, PAINT, tr) for q in ((G + 0.05, G + 0.2, z0, z1), (2.9, 3.05, z0, z1), (G + 0.05, 3.05, z0, z0 + s * 0.14), (G + 0.05, 3.05, z1 - s * 0.14, z1))]
        a, c = np.array([x + 0.102, G + 0.2, z0 + s * 0.14]), np.array([x + 0.102, 2.9, z1 - s * 0.14]); d = np.array([0, 0.16, 0]); b.quad(a, a + d, c, c - d, PAINT, tr, 1, (1, 0, 0)); b.solid(x, x + 0.1, G, 3.05, z0, z1)
    b.box(x + 0.02, x + 0.12, 3.12, 3.2, -3.7, 3.7, IRON, '#3b3733'); b.box(x + 0.01, x + 0.04, H + 0.3, H + 1.9, -0.7, 0.7, BEAD, mul(col, 0.8)); [b.box(x + 0.04, x + 0.06, *q, PAINT, tr) for q in ((H + 0.3, H + 0.42, -0.75, 0.75), (H + 1.78, H + 1.9, -0.75, 0.75), (H + 0.3, H + 1.9, -0.75, -0.63), (H + 0.3, H + 1.9, 0.63, 0.75))]; b.box(x - 0.2, x + 1.1, H + R - 0.55, H + R - 0.37, -0.08, 0.08, None, '#6b5138'); b.cyl((x + 0.95, H + R - 0.55, 0), (x + 0.95, H + 1.0, 0), 0.012, n=5, tag=STRAW, col='#a08c60', caps=False)
    signboard(b, 'STAJNIA I WOZY', x + 0.02, 3.45, 0, 3.3, 0.40, '#3b2d20', '#8a6a40', '#e8d7a8', 0.03); pc = '#6b5236'
    for s in (-1, 1):
        for i, xx in enumerate((-4.6, -2.3, 0.0, 2.3)):
            b.box(xx - 0.07, xx + 0.07, G, H, s * 1.95, s * 2.09, None, pc, 0.7); b.solid(xx - 0.08, xx + 0.08, G, H, s * 1.94, s * 2.1); [b.box(xx - 0.03, xx + 0.03, G + 0.1 + j * 0.3, G + 0.36 + j * 0.3, s * 2.05, s * 4.2, None, mul(pc, 0.9 + 0.1 * (j % 2))) for j in range(5)]; b.solid(xx - 0.05, xx + 0.05, G, 1.2, s * 2.0, s * 4.3)
        b.box(-4.8, 4.8, 2.5, 2.62, s * 1.95, s * 2.09, None, pc, 0.8); b.quad((-5.3, 2.64, s * 2.0), (2.4, 2.64, s * 2.0), (2.4, 2.64, s * 4.24), (-5.3, 2.64, s * 4.24), FLOOR, pc, 0.7, (0, 1, 0)); b.quad((-5.3, 2.62, s * 2.0), (2.4, 2.62, s * 2.0), (2.4, 2.62, s * 4.24), (-5.3, 2.62, s * 4.24), FLOOR, pc, 0.7, (0, -1, 0))
        for i in range(9): haybale(b, -4.7 + (i % 5) * 1.15, 2.66 + (i // 5) * 0.42, s * 3.2, 0.04 * i)
    for i in range(5): haybale(b, 3.4 + (i % 2) * 1.05, G + (i // 2) * 0.42, 3.4, 0.05 * i)
    b.solid(2.9, 5.0, G, 1.0, 2.9, 3.9); barrel(b, 4.9, G, -3.9); crate(b, 4.1, G, -3.9); b.solid(3.7, 5.2, G, 0.6, -4.2, -3.5); hang_lamp(b, 1.2, H + 0.3, 0, 2.6, 4.5); hang_lamp(b, -3.4, H + 0.3, 0, 2.6, 3.5); b.meta['spots'] = dict(cart=[x + 4.5, 0]); return b


def haybale(b, x=0, y=0, z=0, ry=0):
    b.push(x, y, z, ry); b.box(-0.5, 0.5, 0, 0.42, -0.26, 0.26, STRAW, '#b3924f', 0.5); [b.box(s * 0.22 - 0.008, s * 0.22 + 0.008, -0.004, 0.424, -0.264, 0.264, STRAW, '#6b5630', 9) for s in (-1, 1)]; b.pop()
def water_tower():
    b = B('w_wieza', 31); pc = '#6f5a42'; h = 4.6; r = 1.55
    for sx in (-1, 1):
        for sz in (-1, 1): b.cyl((sx * 1.35, G - 0.3, sz * 1.35), (sx * 1.05, h, sz * 1.05), 0.10, 0.09, 8, col=pc); b.solid(sx * 1.35 - 0.14, sx * 1.35 + 0.14, G, 3, sz * 1.35 - 0.14, sz * 1.35 + 0.14)
        for y0, y1, q0, q1 in ((0.1, 2.2, 1.32, 1.2), (2.2, 4.4, 1.2, 1.07)):
            for k in (-1, 1): b.cyl((sx * q0, y0, k * q0), (sx * q1, y1, -k * q1), 0.035, n=6, col=pc); b.cyl((k * q0, y0, sx * q0), (-k * q1, y1, sx * q1), 0.035, n=6, col=pc)
        for y, q in ((0.1, 1.32), (2.2, 1.2)): b.cyl((sx * q, y, -q), (sx * q, y, q), 0.05, n=6, col=pc); b.cyl((-q, y, sx * q), (q, y, sx * q), 0.05, n=6, col=pc)
    [b.box(-1.5, 1.5, h, h + 0.14, z - 0.07, z + 0.07, None, pc) for z in (-1.05, -0.35, 0.35, 1.05)]; b.lathe([(0, h + 0.14), (1.75, h + 0.14), (1.75, h + 0.2), (0, h + 0.2)], n=24, tag=WX, col=pc); b.lathe([(r, h + 0.2), (r * 0.97, h + 2.9)], n=32, tag=BEAD, col='#7d5f42'); b.solid(-1.5, 1.5, h, h + 3, -1.5, 1.5, 2)
    for y in (0.4, 0.9, 1.5, 2.1, 2.65): b.lathe([(r + 0.012 - 0.03 * y / 2.7, h + y), (r + 0.014 - 0.03 * y / 2.7, h + y + 0.06)], n=32, tag=IRON, col='#4a3a30')
    b.lathe([(r + 0.22, h + 2.82), (r + 0.24, h + 2.88), (0.10, h + 4.0), (0, h + 4.05)], n=20, tag=SHINGLE, col='#5f5245', sharp=0.9); b.lathe([(0.1, h + 2.85), (r + 0.22, h + 2.82)], n=20, tag=WX, col='#4a3a2c'); b.ball(0.09, 0, h + 4.1, 0, 10, 6, IRON, '#4a3a30')
    b.cyl((r * 0.6, h + 0.1, 0), (r + 0.4, h - 0.5, 0), 0.07, n=10, tag=IRON, col='#4a3a30'); b.cyl((r + 0.4, h - 0.5, 0), (r + 0.75, h - 1.8, 0), 0.08, 0.10, 10, tag=LEATHER, col='#3a2c20'); [b.cyl((-1.5, G, z), (-1.62, h + 2.9, z), 0.03, n=6, col=pc) for z in (-0.2, 0.2)]; [b.cyl((-1.5 - 0.12 * (i + 1) / 21, G + (i + 1) * 0.36, -0.2), (-1.5 - 0.12 * (i + 1) / 21, G + (i + 1) * 0.36, 0.2), 0.016, n=5, col=pc) for i in range(21)]; return b


# ---------------- drobne przedmioty (podstawa na y = 0) ----------------
def prop(name, f, seed=1):
    def mk(): b = B('w_' + name, seed); f(b); b.meta['prop'] = 1; return b
    return mk
def p_trough(b):
    c = '#6d563c'; [b.box(-1.0, 1.0, 0.18, 0.62, s * 0.30, s * 0.26, BEAD if 0 else None, c) for s in (-1, 1)]; [b.box(s * 1.0, s * 0.95, 0.18, 0.62, -0.30, 0.30, None, c) for s in (-1, 1)]; b.box(-1.0, 1.0, 0.18, 0.22, -0.3, 0.3, None, c); [b.box(s * 0.8 - 0.06, s * 0.8 + 0.06, 0, 0.18, -0.36, 0.36, None, mul(c, 0.85)) for s in (-1, 1)]; b.quad((-0.95, 0.54, -0.26), (0.95, 0.54, -0.26), (0.95, 0.54, 0.26), (-0.95, 0.54, 0.26), GLOSS, '#26302f', 0.5, (0, 1, 0)); [b.box(x - 0.03, x + 0.03, 0.16, 0.64, s * 0.30, s * 0.315, IRON, '#3b3733') for s in (-1, 1) for x in (-0.6, 0.6)]
def p_rail(b): c = '#7a6046'; [(b.cyl((0, -0.3, z), (0, 1.05, z), 0.075, 0.065, 9, col=c), b.ball(0.07, 0, 1.05, z, 9, 5, WY, c, 0.5)) for z in (-1.3, 1.3)]; b.cyl((0, 0.92, -1.65), (0, 0.92, 1.65), 0.055, 0.05, 9, col=mul(c, 1.1)); [b.torus(0.04, 0.007, 0.07, 0.84, z, 12, 5, IRON, '#3b3733', 'z') for z in (-0.6, 0.5)]
def p_lamp(b):
    c = '#3b2d22'; b.box(-0.065, 0.065, -0.3, 2.55, -0.065, 0.065, None, c); b.box(-0.10, 0.10, 0, 0.35, -0.10, 0.10, None, c); b.box(-0.05, 0.55, 2.38, 2.44, -0.03, 0.03, None, c); b.cyl((0.05, 2.08, 0), (0.40, 2.38, 0), 0.02, n=6, col=c); b.cyl((0.46, 2.38, 0), (0.46, 2.25, 0), 0.006, n=4, tag=IRON, col='#26221f'); b.lathe([(0.02, 0.36), (0.10, 0.28), (0.10, 0.26)], 0.46, 1.9, 0, 8, IRON, '#26221f'); b.lathe([(0, 0), (0.09, 0), (0.09, 0.03), (0.075, 0.04)], 0.46, 1.9, 0, 8, IRON, '#26221f'); b.lathe([(0.014, 0.04), (0.018, 0.09), (0.002, 0.15)], 0.46, 1.9, 0, 8, FLAME, '#ffc36a'); b.lathe([(0.075, 0.04), (0.085, 0.27)], 0.46, 1.9, 0, 12, GLASS, '#cfc9b4'); [b.cyl((0.46 + math.cos(a) * 0.085, 1.93, math.sin(a) * 0.085), (0.46 + math.cos(a) * 0.092, 2.17, math.sin(a) * 0.092), 0.005, n=4, tag=IRON, col='#26221f', caps=False) for a in (0.785, 2.356, 3.927, 5.498)]
def p_bench(b): c = '#6f5236'; [b.box(-0.02 - i * 0.14, 0.11 - i * 0.14, 0.42, 0.46, -0.8, 0.8, None, c) for i in range(3)]; [b.box(-0.35, -0.315, y, y + 0.11, -0.8, 0.8, None, c) for y in (0.56, 0.72, 0.88)]; [(b.box(0.0, 0.07, 0, 0.42, z, z + 0.07, None, mul(c, 0.85)), b.box(-0.38, -0.30, 0, 1.0, z, z + 0.07, None, mul(c, 0.85)), b.box(-0.35, 0.07, 0.34, 0.42, z, z + 0.05, None, mul(c, 0.85))) for z in (-0.72, 0.65)]
def p_well(b):
    b.lathe([(0.95, -0.4), (0.92, 0.72), (0.98, 0.74), (0.98, 0.86), (0.66, 0.86), (0.66, -0.3)], n=24, tag=STONE, col='#94836e'); b.lathe([(0.66, 0.1), (0, 0.1)], n=20, tag=GLOSS, col='#141a1a'); c = '#6b5138'; [b.box(-0.06, 0.06, 0.3, 2.3, s * 0.86 - 0.06, s * 0.86 + 0.06, None, c) for s in (-1, 1)]; b.cyl((0, 1.55, -0.95), (0, 1.55, 0.95), 0.07, n=10, col=c); b.cyl((0, 1.55, 0.95), (0, 1.55, 1.12), 0.015, n=6, tag=IRON, col='#3b3733'); b.cyl((0, 1.55, 1.12), (0.22, 1.40, 1.12), 0.015, n=6, tag=IRON, col='#3b3733'); b.cyl((0.22, 1.40, 1.12), (0.22, 1.40, 1.26), 0.018, n=6, col=c); b.cyl((0.075, 1.5, 0.1), (0.075, 1.05, 0.1), 0.012, n=5, tag=STRAW, col='#a08c60', caps=False)
    [b.torus(0.085, 0.012, 0, 1.55, -0.12 + i * 0.026, 10, 5, STRAW, '#a08c60', 'z') for i in range(9)]; gable(b, 1.5, 2.3, 2.25, 0.62, 0.1, 'z', col='#5f5245', ends=(False, False), trim='#6b5138', sol=False); b.lathe([(0, 0.86), (0.10, 0.86), (0.13, 1.08), (0.12, 1.08), (0.095, 0.88)], 0.075, 0, 0.1, 12, BEAD, '#73502f'); b.torus(0.12, 0.006, 0.075, 1.07, 0.1, 10, 4, IRON, '#3b3733', 'z', pi)
def p_fence(b): c = '#e6dfcf'; [b.box(-0.02, 0.02, y, y + 0.07, -1.2, 1.2, PAINT, c) for y in (0.25, 0.68)]; b.box(-0.07, 0.03, -0.2, 1.02, -1.24, -1.14, PAINT, c); [(b.box(0.02, 0.04, 0.04, 0.86, -1.07 + i * 0.16, -0.97 + i * 0.16, PAINT, mul(c, 0.94 + 0.08 * b.rnd.random())), b.quad((0.04, 0.86, -1.07 + i * 0.16), (0.04, 0.86, -0.97 + i * 0.16), (0.04, 0.94, -1.02 + i * 0.16), (0.04, 0.94, -1.02 + i * 0.16), PAINT, c, 9, (1, 0, 0)), b.quad((0.02, 0.86, -1.07 + i * 0.16), (0.02, 0.86, -0.97 + i * 0.16), (0.02, 0.94, -1.02 + i * 0.16), (0.02, 0.94, -1.02 + i * 0.16), PAINT, c, 9, (-1, 0, 0))) for i in range(14)]
def p_batwing(b): # jedno skrzydlo drzwi saloonu, zawias w osi, szerokosc wzdluz -z
    c = '#7a4a28'; w = 0.80; y0, y1 = 0.55, 1.62; k = (-0.02, 0.02); b.box(*k, y0, y1, 0, -0.08, PAINT, c); b.box(*k, y0, y1 - 0.12, -w + 0.08, -w, PAINT, c); [b.box(*k, y, y + 0.09, -0.08, -w + 0.08, PAINT, c) for y in (y0, 1.05)]
    for i in range(6): u0, u1 = i / 6, (i + 1) / 6; a = lambda u: y1 - 0.10 - 0.12 * math.sin(u * pi / 2) + 0.05 * math.sin(u * pi * 2); z0, z1 = [-0.08 - (w - 0.16) * u for u in (u0, u1)]; [b.quad((s * 0.02, a(u0), z0), (s * 0.02, a(u1), z1), (s * 0.02, a(u1) + 0.11, z1), (s * 0.02, a(u0) + 0.11, z0), PAINT, c, 9, (s, 0, 0)) for s in (-1, 1)]; b.quad((-0.02, a(u0) + 0.11, z0), (-0.02, a(u1) + 0.11, z1), (0.02, a(u1) + 0.11, z1), (0.02, a(u0) + 0.11, z0), PAINT, c, 9, (0, 1, 0))
    for p, q in ((y0 + 0.09, 1.05), (1.14, 1.46)): n = int((q - p) / 0.05); [(b.push(0, p + (i + 0.5) * (q - p) / n, -w / 2, rz=0.6), b.box(-0.022, 0.022, -0.004, 0.004, -w / 2 + 0.08, w / 2 - 0.08, PAINT, mul(c, 1.1)), b.pop()) for i in range(n)]
    [b.cyl((0, y, 0.005), (0, y + 0.09, 0.005), 0.014, n=8, tag=BRASS, col='#a8843a') for y in (0.66, 1.40)]


# ---------------- woz dwukolowy: +x w strone konia, os kol w x = 0, ziemia na y = 0 ----------------
def cart():
    b = B('w_woz', 37); c = '#80613c'; c2 = '#6b4e30'; r = '#7a2f22'; W2 = 0.64; y = 0.86; x0, x1 = -1.40, 1.12
    for i in range(7): z = -W2 + (i + 0.5) * 2 * W2 / 7; b.box(x0, x1, y, y + 0.032, z - W2 / 7 + 0.004, z + W2 / 7 - 0.004, None, mul(c, 0.92 + 0.14 * b.rnd.random()), 0.5)
    for s in (-1, 1):
        b.box(x0, x1 + 0.1, y - 0.11, y, s * 0.40 - 0.045, s * 0.40 + 0.045, None, c2) # podluznice
        for x in (x0 + 0.06, x0 + 0.86, x1 - 0.88, x1 - 0.06): b.box(x - 0.035, x + 0.035, y - 0.10, y + 0.60, s * (W2 + 0.03), s * (W2 + 0.075), None, r); b.box(x - 0.012, x + 0.012, y - 0.06, y + 0.56, s * (W2 + 0.075), s * (W2 + 0.082), IRON, '#33302d', 1)
        for j in range(3): b.box(x0, x1, y + 0.05 + j * 0.18, y + 0.19 + j * 0.18, s * (W2 + 0.002), s * (W2 + 0.03), None, mul(c, 0.94 + 0.12 * b.rnd.random()), 0.5)
        b.box(x0 - 0.02, x1 + 0.02, y + 0.57, y + 0.61, s * (W2 - 0.01), s * (W2 + 0.09), None, r)
        pts = [np.array(p) for p in ((x1 - 0.5, y - 0.07, s * 0.46), (x1 + 0.05, y - 0.06, s * 0.47), (x1 + 0.5, y + 0.01, s * 0.475), (x1 + 1.0, y + 0.09, s * 0.46), (x1 + 1.38, y + 0.12, s * 0.425))] # holoble
        for i, (p, q) in enumerate(zip(pts[:-1], pts[1:])): b.cyl(p, q, 0.038 - i * 0.003, 0.035 - i * 0.003, 10, col=r, caps=i == 3)
        b.ball(0.036, *pts[-1], 10, 6, IRON, '#33302d'); b.torus(0.04, 0.008, x1 + 1.12, y + 0.06, s * 0.45, 12, 5, IRON, '#33302d', 'z'); [b.cyl(p, p + np.array([0.06, 0.008, 0]), 0.041, n=10, tag=IRON, col='#33302d', caps=False) for p in pts[1:3]]
        b.box(-0.10, 0.10, y - 0.19, y - 0.11, s * 0.40 - 0.05, s * 0.40 + 0.05, None, c2); [b.cyl((x, y - 0.22, s * 0.40), (x, y - 0.02, s * 0.40), 0.008, n=6, tag=IRON, col='#33302d') for x in (-0.07, 0.07)]
    for x in (x0 + 0.3, x1 - 0.3): b.box(x - 0.05, x + 0.05, y - 0.07, y, -W2, W2, None, c2)
    b.box(x1 - 0.03, x1, y + 0.03, y + 0.52, -W2, W2, BEAD, c, 0.5); [b.box(x1, x1 + 0.03, q, q + 0.08, -W2, W2, None, r) for q in (y + 0.08, y + 0.46)]; b.box(x0 - 0.10, x0 + 0.03, y - 0.02, y + 0.02, -W2 - 0.05, W2 + 0.05, None, r)
    b.box(x0 - 0.02, x0 + 0.01, y - 0.48, y - 0.02, -W2, W2, BEAD, c, 0.5); [b.box(x0 - 0.045, x0 - 0.02, y - 0.46, y - 0.03, z - 0.035, z + 0.035, None, r) for z in (-0.45, 0.45)]; [b.torus(0.05, 0.008, x0 - 0.02, y - 0.02, z, 10, 5, IRON, '#33302d', 'z') for z in (-0.45, 0.45)] # opuszczona klapa
    b.cyl((0, 0.68, -0.80), (0, 0.68, 0.80), 0.042, n=10, tag=IRON, col='#33302d'); b.box(-0.06, 0.06, 0.62, 0.75, -0.62, 0.62, None, c2)
    for x in (-0.35, 0.5): b.box(x - 0.03, x + 0.03, y - 0.16, y - 0.1, -0.5, 0.5, IRON, '#33302d')
    b.cyl((x1 - 0.2, y - 0.15, 0.2), (x1 - 0.2, 0.50, 0.2), 0.02, n=6, tag=IRON, col='#33302d'); b.lathe([(0, 0), (0.09, 0), (0.12, 0.2), (0.11, 0.2)], x1 - 0.2, 0.30, 0.2, 12, BEAD, '#73502f'); b.meta.update(prop=1, bed=[x0, x1 - 0.05, y + 0.032, W2], axle=0.68, track=0.80, tip=[x1 + 1.38, y + 0.12, 0.425]); return b
def cart_wheel():
    b = B('w_kolo', 41); R = 0.68; c = '#7a2f22'; b.push(rx=pi / 2); b.lathe([(R - 0.075, -0.032), (R - 0.010, -0.032), (R - 0.010, 0.032), (R - 0.075, 0.032), (R - 0.075, -0.032)], n=40, tag=PAINT, col=c); b.lathe([(R - 0.011, -0.034), (R, -0.034), (R, 0.034), (R - 0.011, 0.034)], n=40, tag=IRON, col='#4a443e'); b.lathe([(0.05, -0.15), (0.075, -0.15), (0.085, -0.10), (0.105, -0.04), (0.105, 0.04), (0.085, 0.10), (0.075, 0.15), (0.0, 0.16)], n=18, tag=PAINT, col=c); [b.lathe([(q + 0.004, y - 0.014), (q + 0.004, y + 0.014)], n=18, tag=IRON, col='#33302d') for y, q in ((-0.10, 0.085), (0.10, 0.085), (0.135, 0.078))]
    for i in range(14): a = i / 14 * 2 * pi; k = 0.018 * (1 if i % 2 else -1); b.cyl((math.cos(a) * 0.09, k, math.sin(a) * 0.09), (math.cos(a) * (R - 0.06), 0, math.sin(a) * (R - 0.06)), 0.024, 0.018, 8, WY, c, False)
    b.pop(); b.meta['prop'] = 1; return b


MODELS = dict(saloon=saloon, bank=bank, bron=gunshop, sklep=clothier, kupiec=merchant, dom1=house1, dom2=house2, dom3=adobe, kosciol=church, stajnia=barn, wieza=water_tower, beczka=prop('beczka', lambda b: barrel(b)), skrzynia=prop('skrzynia', lambda b: crate(b)), worek=prop('worek', lambda b: sack(b)), koryto=prop('koryto', p_trough), belka=prop('belka', p_rail), latarnia=prop('latarnia', p_lamp), lawka=prop('lawka', p_bench), studnia=prop('studnia', p_well), plotek=prop('plotek', p_fence), siano=prop('siano', lambda b: haybale(b)), wahadlo=prop('wahadlo', p_batwing), woz=cart, kolo=cart_wheel)

if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; fast = 'szybko' in args; names = [a for a in args if a in MODELS] or list(MODELS)
    bpy.ops.wm.read_factory_settings(use_empty=True); mats = {}; off = 0
    for k in names:
        b = MODELS[k](); pr = b.meta.get('prop'); L.light(b, 48 if fast else 128 if not pr else 96, 3, ground=k not in ('wahadlo', 'kolo', 'woz')); save(b, OUT)
        P = np.concatenate(b.P); F = np.concatenate(b.F); C = np.concatenate(b.C) / 255.0; T = np.concatenate(b.T); w = np.abs(P[:, 2]).max() + 1; off += w; me = bpy.data.meshes.new(b.name); me.from_pydata([(p[0], -p[2] - off, p[1]) for p in P], [], F.tolist()); off += w
        ca = me.color_attributes.new('Kolor', 'FLOAT_COLOR', 'POINT'); x = np.ones((len(P), 4), np.float32); x[:, :3] = C ** 2.2; ca.data.foreach_set('color', x.ravel()); at = me.attributes.new('material', 'INT', 'POINT'); at.data.foreach_set('value', T.astype(np.int32)); o = bpy.data.objects.new(b.name, me); bpy.context.scene.collection.objects.link(o)
        if not mats:
            m = bpy.data.materials.new('wioska'); m.use_nodes = True; n = m.node_tree.nodes.new('ShaderNodeVertexColor'); n.layer_name = 'Kolor'; bs = m.node_tree.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value = 0.8; m.node_tree.links.new(n.outputs['Color'], bs.inputs['Base Color']); mats['m'] = m
        me.materials.append(mats['m'])
    if not args: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, '..', 'wioska.blend'), compress=True); print('zapisano wioska.blend')
