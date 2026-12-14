"""Klocki do budynkow wioski: deski, sciany z oknami, dachy, gzymsy, toczone slupki + wypalanie swiatla i zapis .bin.
Uklad jak w grze: +x = front, +y = gora, +z = prawo, metry; podloga budynku na y = 0, ulica na y = -0.35."""
import numpy as np, math, json, gzip, struct, os, random
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
G = -0.35
# rodzaje materialu (te same numery zna parts/town.js)
SIDING, WX, WY, WZ, PAINT, FLOOR, BEAD, SHINGLE, BRICK, STONE, PLASTER, IRON, BRASS, GLOSS, CLOTH, FLAME, PAPER, LEATHER, STRAW, ADOBE, TIN, GLASS = range(22)


def rgb(h): h = h.lstrip('#'); h = ''.join(c * 2 for c in h) if len(h) == 3 else h; return [int(h[i:i + 2], 16) for i in (0, 2, 4)]
def mul(h, k): c = rgb(h); return '#%02x%02x%02x' % tuple(int(max(0, min(255, v * k))) for v in c)


class B:
    def __init__(s, name, seed=1):
        s.name = name; s.P = []; s.N = []; s.C = []; s.T = []; s.R = []; s.F = []; s.nv = 0; s.rnd = random.Random(seed); s.M = Matrix.Identity(4); s.stack = []
        s.meta = dict(boxes=[], floors=[], lamps=[], signs=[], panes=[], guns=[], spots={}, inside=None)

    def push(s, x=0, y=0, z=0, ry=0, rx=0, rz=0, k=1):
        s.stack.append(s.M); s.M = s.M @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Scale(k, 4); return s

    def pop(s): s.M = s.stack.pop()

    def add(s, P, N, F, tag, col, r=None):
        M = np.array(s.M); P = np.asarray(P, float).reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; N = np.asarray(N, float).reshape(-1, 3) @ M[:3, :3].T; N /= np.linalg.norm(N, axis=1, keepdims=True).clip(1e-9)
        n = len(P); c = rgb(col); r = s.rnd.randrange(256) if r is None else r
        s.P.append(P); s.N.append(N); s.C.append(np.tile(c, (n, 1))); s.T.append(np.full(n, tag)); s.R.append(np.full(n, r)); s.F.append(np.asarray(F, int).reshape(-1, 3) + s.nv); s.nv += n; return s.nv - n, n

    def quad(s, a, b, c, d, tag, col, sub=0.5, n=None, r=None):
        """siatka na czworokacie a-b-c-d; n = strona, w ktora ma patrzec"""
        a, b, c, d = [np.asarray(v, float) for v in (a, b, c, d)]; nr = np.cross(b - a, d - a)
        if np.linalg.norm(nr) < 1e-9: nr = np.cross(c - b, d - b)
        if n is not None and np.dot(nr, n) < 0: b, d = d, b; nr = -nr
        l1 = max(np.linalg.norm(b - a), np.linalg.norm(c - d)); l2 = max(np.linalg.norm(d - a), np.linalg.norm(c - b)); nu = max(1, math.ceil(l1 / sub - 0.01)); nv = max(1, math.ceil(l2 / sub - 0.01))
        if min(l1, l2) < 0.12: nu = max(1, math.ceil(l1 / max(sub, 0.9))); nv = max(1, math.ceil(l2 / max(sub, 0.9)))
        u = np.linspace(0, 1, nu + 1); v = np.linspace(0, 1, nv + 1); U, V = np.meshgrid(u, v); U = U.ravel()[:, None]; V = V.ravel()[:, None]
        P = (a * (1 - U) + b * U) * (1 - V) + (d * (1 - U) + c * U) * V; F = []
        for j in range(nv):
            for i in range(nu): q = j * (nu + 1) + i; F += [[q, q + 1, q + nu + 2], [q, q + nu + 2, q + nu + 1]]
        return s.add(P, np.tile(nr, (len(P), 1)), F, tag, col, r)

    def box(s, x0, x1, y0, y1, z0, z1, tag=None, col='#888888', sub=0.6, skip=''):
        """tag None = deska: sloje wzdluz najdluzszego boku"""
        x0, x1 = min(x0, x1), max(x0, x1); y0, y1 = min(y0, y1), max(y0, y1); z0, z1 = min(z0, z1), max(z0, z1)
        if tag is None: tag = [WX, WY, WZ][int(np.argmax([x1 - x0, y1 - y0, z1 - z0]))]
        r = s.rnd.randrange(256)
        if 'R' not in skip: s.quad((x1, y0, z0), (x1, y0, z1), (x1, y1, z1), (x1, y1, z0), tag, col, sub, (1, 0, 0), r)
        if 'L' not in skip: s.quad((x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0), tag, col, sub, (-1, 0, 0), r)
        if 'T' not in skip: s.quad((x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1), tag, col, sub, (0, 1, 0), r)
        if 'D' not in skip: s.quad((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), tag, col, sub, (0, -1, 0), r)
        if 'F' not in skip: s.quad((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1), tag, col, sub, (0, 0, 1), r)
        if 'B' not in skip: s.quad((x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), tag, col, sub, (0, 0, -1), r)

    def cbox(s, w, h, d, x=0, y=0, z=0, tag=None, col='#888888', rx=0, ry=0, rz=0, sub=0.6):
        s.push(x, y, z, ry, rx, rz); s.box(-w / 2, w / 2, -h / 2, h / 2, -d / 2, d / 2, tag, col, sub); s.pop()

    def lathe(s, prof, x=0, y=0, z=0, n=10, tag=WY, col='#888888', sharp=0.6):
        """prof: [(promien, y)...] od dolu; ostre zalamania dostaja osobne normalne"""
        r = s.rnd.randrange(256); A = np.arange(n + 1) / n * 2 * math.pi; ca, sa = np.cos(A), np.sin(A); seg = [(np.array(prof[i], float), np.array(prof[i + 1], float)) for i in range(len(prof) - 1) if np.hypot(prof[i][0] - prof[i + 1][0], prof[i][1] - prof[i + 1][1]) > 1e-6]
        nn = [np.array([b[1] - a[1], a[0] - b[0]]) / np.hypot(*(b - a)) for a, b in seg]
        for i, (a, b) in enumerate(seg):
            na = nn[i]; n0 = na if i == 0 or np.dot(na, nn[i - 1]) < sharp else na + nn[i - 1]; n1 = na if i == len(seg) - 1 or np.dot(na, nn[i + 1]) < sharp else na + nn[i + 1]
            P = np.concatenate([np.stack([ca * a[0] + x, np.full(n + 1, a[1] + y), sa * a[0] + z], 1), np.stack([ca * b[0] + x, np.full(n + 1, b[1] + y), sa * b[0] + z], 1)])
            N = np.concatenate([np.stack([ca * n0[0], np.full(n + 1, n0[1]), sa * n0[0]], 1), np.stack([ca * n1[0], np.full(n + 1, n1[1]), sa * n1[0]], 1)]); F = []
            for k in range(n): F += [[k, k + n + 1, k + 1], [k + 1, k + n + 1, k + n + 2]]
            s.add(P, N, F, tag, col, r)

    def cyl(s, a, b, r0, r1=None, n=10, tag=None, col='#888888', caps=True):
        a = Vector(a); b = Vector(b); d = b - a; L = d.length; r1 = r0 if r1 is None else r1
        if tag is None: tag = [WX, WY, WZ][int(np.argmax(np.abs(np.array(d))))]
        q = Vector((0, 1, 0)).rotation_difference(d.normalized()).to_matrix().to_4x4(); s.stack.append(s.M); s.M = s.M @ Matrix.Translation(a) @ q
        s.lathe(([(0, 0)] if caps else []) + [(r0, 0), (r1, L)] + ([(0, L)] if caps else []), n=n, tag=tag, col=col); s.pop()

    def ball(s, r, x, y, z, n=10, m=6, tag=GLOSS, col='#888888', sy=1): s.lathe([(r * math.sin(math.pi * i / m), -r * sy * math.cos(math.pi * i / m)) for i in range(m + 1)], x, y, z, n, tag, col, -1)

    def torus(s, R, r, x, y, z, n=20, m=6, tag=IRON, col='#333333', axis='y', arc=2 * math.pi):
        s.push(x, y, z, rx=math.pi / 2 if axis == 'z' else 0, rz=math.pi / 2 if axis == 'x' else 0); P = []; N = []; F = []
        for i in range(n + 1):
            a = arc * i / n
            for j in range(m + 1): b = 2 * math.pi * j / m; c = math.cos(b); P.append([(R + r * c) * math.cos(a), r * math.sin(b), (R + r * c) * math.sin(a)]); N.append([c * math.cos(a), math.sin(b), c * math.sin(a)])
        for i in range(n):
            for j in range(m): q = i * (m + 1) + j; F += [[q, q + 1, q + m + 2], [q, q + m + 2, q + m + 1]]
        s.add(P, N, F, tag, col); s.pop()

    def mould(s, prof, a, b, out, tag=PAINT, col='#dddddd', caps=True, sub=1.2):
        """listwa: profil [(wysuniecie, y)...] od dolu do gory przeciagniety od a do b"""
        a = np.array(a, float); b = np.array(b, float); o = np.array(out, float); r = s.rnd.randrange(256)
        pt = lambda e, q: e + o * q[0] + np.array([0, q[1], 0])
        for p, q in zip(prof[:-1], prof[1:]): n = o * (q[1] - p[1]) + np.array([0, p[0] - q[0], 0]); s.quad(pt(a, p), pt(b, p), pt(b, q), pt(a, q), tag, col, sub, n, r)
        if caps:
            d = (b - a) / np.linalg.norm(b - a)
            for e, n in ((a, -d), (b, d)):
                for p, q in zip(prof[:-1], prof[1:]): s.quad(pt(e, (0, p[1])), pt(e, p), pt(e, q), pt(e, (0, q[1])), tag, col, sub, n, r)

    # ---- dane dla gry ----
    def solid(s, x0, x1, y0, y1, z0, z1, who=3, mat='wood'): s.meta['boxes'].append([round(float(v), 3) for v in (min(x0, x1), max(x0, x1), y0, y1, min(z0, z1), max(z0, z1))] + [who, mat])
    def floor(s, x0, x1, z0, z1, y=0): s.meta['floors'].append([round(float(v), 3) for v in (x0, x1, z0, z1, y)])
    def lamp(s, x, y, z, I=1.0): s.meta['lamps'].append([x, y, z, I])
    def sign(s, text, x, y, z, w, h, side='x+', col='#e8d9b0'): s.meta['signs'].append(dict(t=text, p=[round(float(v), 3) for v in (x, y, z)], w=w, h=h, side=side, c=col))


class Wall:
    """sciana: u wzdluz, y w gore, n na zewnatrz (n = 0 to lico zewnetrzne)"""
    def __init__(s, b, side, D, W):
        s.b = b; s.side = side; s.L = W if side in 'FB' else D
        s.map = {'F': lambda u, y, n: (D / 2 + n, y, u), 'B': lambda u, y, n: (-D / 2 - n, y, u), 'R': lambda u, y, n: (u, y, W / 2 + n), 'L': lambda u, y, n: (u, y, -W / 2 - n)}[side]
        s.N = {'F': (1, 0, 0), 'B': (-1, 0, 0), 'R': (0, 0, 1), 'L': (0, 0, -1)}[side]

    def box(s, u0, u1, y0, y1, n0, n1, tag=None, col='#888888', sub=0.6): a = s.map(u0, y0, n0); c = s.map(u1, y1, n1); s.b.box(a[0], c[0], a[1], c[1], a[2], c[2], tag, col, sub)
    def solid(s, u0, u1, y0, y1, n0, n1, who=3, mat='wood'): a = s.map(u0, y0, n0); c = s.map(u1, y1, n1); s.b.solid(a[0], c[0], a[1], c[1], a[2], c[2], who, mat)

    def panel(s, y0, y1, n, tag, col, holes=(), out=True, u0=None, u1=None, sub=0.45):
        u0 = -s.L / 2 if u0 is None else u0; u1 = s.L / 2 if u1 is None else u1
        us = sorted({u0, u1, *[v for h in holes for v in h[:2] if u0 < v < u1]}); ys = sorted({y0, y1, *[v for h in holes for v in h[2:4] if y0 < v < y1]}); nn = np.array(s.N) * (1 if out else -1); r = s.b.rnd.randrange(256)
        for a, c in zip(us[:-1], us[1:]):
            for p, q in zip(ys[:-1], ys[1:]):
                if any(h[0] <= (a + c) / 2 <= h[1] and h[2] <= (p + q) / 2 <= h[3] for h in holes): continue
                s.b.quad(s.map(a, p, n), s.map(c, p, n), s.map(c, q, n), s.map(a, q, n), tag, col, sub, nn, r)

    def build(s, H, holes=(), T=0.16, out=(SIDING, '#cccccc'), ins=((BEAD, '#6b4a30', 0, 1.0), (PLASTER, '#b9ab8d', 1.0, 9)), y0=G - 0.4, inner=True, mat='wood'):
        hs = [h['r'] for h in holes]; s.panel(y0, H, 0, out[0], out[1], hs)
        if inner:
            e = s.L / 2 - T
            for tag, col, a, c in ins:
                if a < H: s.panel(a, min(c, H), -T, tag, col, hs, False, -e, e)
        rc = '#5b4630'; b = s.b; m = s.map
        for a, c, p, q in hs: # oscieza
            du = np.array(m(1, 0, 0)) - np.array(m(0, 0, 0))
            b.quad(m(a, p, 0), m(a, p, -T), m(a, q, -T), m(a, q, 0), WY, rc, 0.5, du); b.quad(m(c, p, 0), m(c, p, -T), m(c, q, -T), m(c, q, 0), WY, rc, 0.5, -du)
            b.quad(m(a, q, 0), m(c, q, 0), m(c, q, -T), m(a, q, -T), WX, rc, 0.5, (0, -1, 0)); b.quad(m(a, p, 0), m(c, p, 0), m(c, p, -T), m(a, p, -T), WX, rc, 0.5, (0, 1, 0))
        u = -s.L / 2 # kolizje: pasy miedzy otworami, szyba zatrzymuje ciala i kamere
        for x in sorted({h[0] for h in hs}):
            col_ = sorted([h for h in hs if h[0] == x], key=lambda h: h[2]); a, c = x, max(h[1] for h in col_)
            if a > u: s.solid(u, a, y0, H, -T, 0, 3, mat)
            y = y0
            for h in col_:
                if h[2] > y + 0.2: s.solid(a, c, y, h[2], -T, 0, 3, mat)
                if h[2] > 0.2: s.solid(a, c, h[2], h[3], -T, 0, 5)
                y = h[3]
            if H > y: s.solid(a, c, y, H, -T, 0, 3, mat)
            u = max(u, c)
        if u < s.L / 2: s.solid(u, s.L / 2, y0, H, -T, 0, 3, mat)
        for h in holes: h['f'](s, h, T)


def window(u, y, w, h, trim='#e9e2cf', grid=(2, 2), curtain=None, shutter=None, dark=False, head='flat', inner=True):
    def f(W, o, T):
        a, c, p, q = o['r']; b = W.b; t = 0.10; g = -0.055
        W.box(a - t, a, p - 0.02, q + 0.02, 0, 0.035, PAINT, trim); W.box(c, c + t, p - 0.02, q + 0.02, 0, 0.035, PAINT, trim); W.box(a - t - 0.04, c + t + 0.04, p - 0.09, p, 0, 0.09, PAINT, trim)
        n = np.array(W.N, float); m = (a + c) / 2
        if head == 'flat': W.box(a - t - 0.02, c + t + 0.02, q, q + 0.13, 0, 0.04, PAINT, trim); W.box(a - t - 0.07, c + t + 0.07, q + 0.13, q + 0.17, 0, 0.10, PAINT, trim)
        elif head == 'gable': # trojkatny naczolek
            W.box(a - t - 0.02, c + t + 0.02, q, q + 0.11, 0, 0.04, PAINT, trim)
            for k in (-1, 1):
                e0 = np.array(W.map(m + k * (w / 2 + t + 0.08), q + 0.11, 0)); e1 = np.array(W.map(m, q + 0.11 + (w / 2 + t + 0.08) * 0.42, 0)); up = np.array([0, 0.05, 0]); mid = np.array(W.map(m, q + 0.11, 0.02))
                b.quad(e0, e1, e1 + n * 0.10, e0 + n * 0.10, PAINT, trim, 1, (0, -1, 0)); b.quad(e0 + up, e1 + up, e1 + up + n * 0.10, e0 + up + n * 0.10, PAINT, trim, 1, (0, 1, 0)); b.quad(e0 + n * 0.10, e1 + n * 0.10, e1 + up + n * 0.10, e0 + up + n * 0.10, PAINT, trim, 1, n); b.quad(e0 + n * 0.02, e1 + n * 0.02, mid, mid, PAINT, trim, 9, n)
        elif head == 'arch': # luk z cegiel nad oknem
            K = 10; R0 = w / 2 / math.cos(math.pi * 0.16); yc = q - R0 * math.sin(math.pi * 0.16); pt = lambda an, r, e: np.array(W.map(m + math.cos(an) * r, yc + math.sin(an) * r, e))
            for i in range(K):
                a0, a1 = [math.pi * (0.16 + 0.68 * (i + j) / K) for j in (0, 1)]
                b.quad(pt(a0, R0, 0.04), pt(a1, R0, 0.04), pt(a1, R0 + 0.17, 0.04), pt(a0, R0 + 0.17, 0.04), PAINT, mul(trim, 0.9 + 0.2 * (i % 2)), 1, n); b.quad(pt(a0, R0 + 0.17, 0), pt(a1, R0 + 0.17, 0), pt(a1, R0 + 0.17, 0.04), pt(a0, R0 + 0.17, 0.04), PAINT, trim, 1, (0, 1, 0)); b.quad(pt(a0, R0, 0), pt(a1, R0, 0), pt(a1, R0, 0.04), pt(a0, R0, 0.04), PAINT, trim, 1, (0, -1, 0))
                b.quad(W.map(m + math.cos(a0) * R0, q - 0.001, 0.02), W.map(m + math.cos(a1) * R0, q - 0.001, 0.02), pt(a1, R0, 0.02), pt(a0, R0, 0.02), PAINT, trim, 1, n)
        s = 0.045; sc = trim # skrzydla i szczebliny
        W.box(a, a + s, p, q, g - 0.02, g + 0.02, PAINT, sc); W.box(c - s, c, p, q, g - 0.02, g + 0.02, PAINT, sc); W.box(a, c, p, p + s, g - 0.02, g + 0.02, PAINT, sc); W.box(a, c, q - s, q, g - 0.02, g + 0.02, PAINT, sc)
        nx, ny = grid
        for i in range(1, nx): v = a + (c - a) * i / nx; W.box(v - 0.012, v + 0.012, p, q, g - 0.012, g + 0.012, PAINT, sc)
        for i in range(1, ny): v = p + (q - p) * i / ny; k = 0.022 if i * 2 == ny else 0.012; W.box(a, c, v - k, v + k, g - 0.012, g + 0.012, PAINT, sc)
        v0, _ = b.quad(W.map(a, p, g), W.map(c, p, g), W.map(c, q, g), W.map(a, q, g), GLASS, '#8fa3a0', 9, W.N)
        lo = W.map(a, p, g - 0.01); hi = W.map(c, q, g + 0.01); b.meta['panes'].append([round(float(v), 3) for v in (min(lo[0], hi[0]), max(lo[0], hi[0]), p, q, min(lo[2], hi[2]), max(lo[2], hi[2]))] + [v0])
        if inner and not dark: W.box(a - 0.08, a, p - 0.02, q + 0.08, -T - 0.025, -T, None, '#5d4128'); W.box(c, c + 0.08, p - 0.02, q + 0.08, -T - 0.025, -T, None, '#5d4128'); W.box(a - 0.08, c + 0.08, q, q + 0.08, -T - 0.03, -T, None, '#5d4128'); W.box(a - 0.10, c + 0.10, p - 0.04, p, -T - 0.06, -T, None, '#5d4128')
        if curtain: # marszczone zaslony po bokach i lambrekin
            for k in (-1, 1):
                N = 9; e = a if k < 0 else c
                for i in range(N): u0, u1 = [e - k * (c - a) * 0.30 * (i + j) / N for j in (0, 1)]; d0, d1 = [-T * 0.72 + 0.022 * math.sin((i + j) * 2.2) for j in (0, 1)]; b.quad(W.map(u0, p + 0.02, d0), W.map(u1, p + 0.02, d1), W.map(u1, q - 0.02, d1), W.map(u0, q - 0.02, d0), CLOTH, curtain, 0.5, W.N)
            W.box(a, c, q - 0.24, q, -T * 0.6, -T * 0.6 + 0.01, CLOTH, mul(curtain, 0.92), 0.2)
        if dark: b.quad(W.map(a, p, -T), W.map(c, p, -T), W.map(c, q, -T), W.map(a, q, -T), PAPER, '#17130f', 1, W.N)
        if shutter:
            sw = (c - a) / 2 + 0.02
            for k in (-1, 1):
                e0 = a - t - 0.01 - sw if k < 0 else c + t + 0.01; e1 = e0 + sw; W.box(e0, e0 + 0.06, p, q, 0.01, 0.045, PAINT, shutter); W.box(e1 - 0.06, e1, p, q, 0.01, 0.045, PAINT, shutter)
                for v in (p, (p + q) / 2 - 0.03, q - 0.07): W.box(e0, e1, v, v + 0.07, 0.01, 0.045, PAINT, shutter)
                N = int((q - p - 0.2) / 0.085)
                for i in range(N): v = p + 0.09 + i * (q - p - 0.18) / N; b.quad(W.map(e0 + 0.06, v, 0.040), W.map(e1 - 0.06, v, 0.040), W.map(e1 - 0.06, v + 0.08, 0.016), W.map(e0 + 0.06, v + 0.08, 0.016), PAINT, mul(shutter, 0.92), 1, W.N)
    return dict(r=(u - w / 2, u + w / 2, y, y + h), f=f)


def leaf(b, w, h, col, glass=False, th=0.045):
    """skrzydlo drzwi w plaszczyznie x = 0, od z = 0 do z = w"""
    s = 0.105; k = (-th / 2, th / 2); b.box(*k, 0, h, 0, s, PAINT, col); b.box(*k, 0, h, w - s, w, PAINT, col)
    ys = [0, 0.24, 0.92, 1.06, h - 0.12, h]; b.box(*k, 0, ys[1], s, w - s, PAINT, col); b.box(*k, ys[2], ys[3], s, w - s, PAINT, col); b.box(*k, ys[4], h, s, w - s, PAINT, col); b.box(*k, 0, 1.0 if glass else h, w / 2 - 0.04, w / 2 + 0.04, PAINT, col)
    b.box(-0.012, 0.012, 0.2, 0.95, s, w - s, PAINT, mul(col, 0.88))
    if glass: b.quad((0, 1.06, s), (0, 1.06, w - s), (0, h - 0.12, w - s), (0, h - 0.12, s), GLASS, '#8fa3a0', 9, (1, 0, 0))
    else: b.box(-0.012, 0.012, 1.0, h - 0.1, s, w - s, PAINT, mul(col, 0.88))
    for e in (-1, 1): b.ball(0.028, e * 0.06, 0.98, w - 0.055, 8, 5, BRASS, '#b08a3c'); b.cyl((0, 0.98, w - 0.055), (e * 0.06, 0.98, w - 0.055), 0.010, tag=BRASS, col='#b08a3c', n=6)


def door(u, w, h=2.15, trim='#e9e2cf', col='#5a2e1c', open=False, double=False, glass=False, transom=True, batwing=False):
    H = h + (0.42 if transom else 0)
    def f(W, o, T):
        a, c, p, q = o['r']; b = W.b; t = 0.12; W.box(a - t, a, 0, q, 0, 0.04, PAINT, trim); W.box(c, c + t, 0, q, 0, 0.04, PAINT, trim); W.box(a - t - 0.02, c + t + 0.02, q, q + 0.14, 0, 0.045, PAINT, trim); W.box(a - t - 0.08, c + t + 0.08, q + 0.14, q + 0.19, 0, 0.12, PAINT, trim); W.box(a, c, -0.03, 0.012, -T, 0.02, None, '#6b5238')
        if open or batwing: W.box(a - 0.09, a, 0, q + 0.09, -T - 0.025, -T, None, '#5d4128'); W.box(c, c + 0.09, 0, q + 0.09, -T - 0.025, -T, None, '#5d4128'); W.box(a - 0.09, c + 0.09, q, q + 0.09, -T - 0.025, -T, None, '#5d4128')
        if transom: W.box(a, c, h, h + 0.06, -0.09, -0.03, PAINT, trim); b.quad(W.map(a, h + 0.06, -0.06), W.map(c, h + 0.06, -0.06), W.map(c, q, -0.06), W.map(a, q, -0.06), GLASS, '#8fa3a0', 9, W.N); W.box((a + c) / 2 - 0.012, (a + c) / 2 + 0.012, h, q, -0.07, -0.05, PAINT, trim)
        if batwing: return
        X, _, Z = W.map(a, 0, -0.05); X2, _, Z2 = W.map(c, 0, -0.05); lw = (c - a) / 2 if double else c - a; ry = 0 if W.side in 'FB' else math.pi / 2
        if open: # otwarte do srodka
            b.push(X - T + 0.02, 0.01, Z, ry=-math.radians(100)); leaf(b, lw - 0.01, h - 0.02, col, glass); b.pop(); b.solid(X - T - lw, X - T, 0, h, Z - 0.16, Z - 0.02, 1)
            if double: b.push(X2 - T + 0.02, 0.01, Z2, ry=math.radians(100) + math.pi); leaf(b, lw - 0.01, h - 0.02, col, glass); b.pop(); b.solid(X - T - lw, X - T, 0, h, Z2 + 0.02, Z2 + 0.16, 1)
        else:
            b.push(X, 0.01, Z, ry=ry); leaf(b, lw - 0.004, h - 0.02, col, glass); b.pop()
            if double: b.push(X2, 0.01, Z2, ry=ry + math.pi); leaf(b, lw - 0.004, h - 0.02, col, glass); b.pop()
            W.solid(a, c, 0, q, -T, 0, 3)
            if glass or transom: b.quad(W.map(a, 0, -T), W.map(c, 0, -T), W.map(c, q, -T), W.map(a, q, -T), PAPER, '#17130f', 1, W.N)
    return dict(r=(u - w / 2, u + w / 2, 0, H), f=f)


def corner(b, D, W, H, col, y0=G, w=0.13):
    for sx in (-1, 1):
        for sz in (-1, 1): b.box(sx * (D / 2 - w), sx * (D / 2 + 0.028), y0, H, sz * (W / 2 + 0.028), sz * W / 2, PAINT, col); b.box(sx * D / 2, sx * (D / 2 + 0.028), y0, H, sz * (W / 2 - w), sz * (W / 2 + 0.028), PAINT, col)


def base(b, D, W, col='#8b7f70', tag=STONE):
    b.box(-D / 2 - 0.05, D / 2 + 0.05, G - 0.45, -0.10, -W / 2 - 0.05, W / 2 + 0.05, tag, col, 0.6, 'TD')
    for z in (-1, 1): b.mould([(0.05, -0.10), (0.0, -0.04)], (-D / 2 - 0.05, 0, z * W / 2), (D / 2 + 0.05, 0, z * W / 2), (0, 0, z), tag, col, False)
    for x in (-1, 1): b.mould([(0.05, -0.10), (0.0, -0.04)], (x * D / 2, 0, -W / 2), (x * D / 2, 0, W / 2), (x, 0, 0), tag, col, False)


def inside(b, D, W, H, T=0.16, fl='#7a5b3c', ce='#8a6f52'):
    b.quad((-D / 2 + T, 0, -W / 2 + T), (D / 2, 0, -W / 2 + T), (D / 2, 0, W / 2 - T), (-D / 2 + T, 0, W / 2 - T), FLOOR, fl, 0.4, (0, 1, 0)); b.quad((-D / 2 + T, H, -W / 2 + T), (D / 2 - T, H, -W / 2 + T), (D / 2 - T, H, W / 2 - T), (-D / 2 + T, H, W / 2 - T), FLOOR, ce, 0.55, (0, -1, 0))
    for n in range(int(D / 1.6)): x = -D / 2 + 0.9 + n * 1.6; b.box(x - 0.06, x + 0.06, H - 0.16, H, -W / 2 + T, W / 2 - T, None, mul(ce, 0.8), 0.7, 'T')
    for z in (-1, 1): b.box(-D / 2 + T, D / 2 - T, 0, 0.13, z * (W / 2 - T), z * (W / 2 - T - 0.02), None, '#4d3522', 0.7)
    b.box(-D / 2 + T, -D / 2 + T + 0.02, 0, 0.13, -W / 2 + T, W / 2 - T, None, '#4d3522', 0.7); b.meta['inside'] = [-D / 2 + T, D / 2 - T * 0.5, -W / 2 + T, W / 2 - T, H]; b.floor(-D / 2 + T, D / 2, -W / 2 + T, W / 2 - T); b.solid(-D / 2, D / 2, H, H + 0.12, -W / 2, W / 2, 2)


def gable(b, D, W, H, rise, ov=0.35, axis='x', x0=None, x1=None, col='#6b5a4a', wall=(SIDING, '#cccccc'), ends=(True, True), trim='#e9e2cf', sol=True, deck='#6e5840', tag=SHINGLE, inner=None):
    """dwuspadowy; kalenica wzdluz osi x (albo z)"""
    L, S = (D, W) if axis == 'x' else (W, D); a = -L / 2 - ov if x0 is None else x0; c = L / 2 + ov if x1 is None else x1; m = (lambda l, y, s: (l, y, s)) if axis == 'x' else (lambda l, y, s: (s, y, l)); tn = rise / (S / 2); e = S / 2 + ov; yl = H - ov * tn; yr = H + rise; nl = math.hypot(1, tn); th = 0.07
    for k in (-1, 1):
        n = np.array(m(0, 1 / nl, k * tn / nl)); A, C2, E, F2 = [np.array(m(*q)) for q in ((a, yl, k * e), (c, yl, k * e), (c, yr, 0), (a, yr, 0))]; up = n * th; b.quad(A + up, C2 + up, E + up, F2 + up, tag, col, 0.55, n); b.quad(A, C2, E, F2, FLOOR, deck, 0.7, -n)
        dn = np.array([0, -0.13, 0]); b.quad(A + up, C2 + up, C2 + dn * 0.5, A + dn * 0.5, PAINT, trim, 0.9, np.array(m(0, 0, k)))
        for q0, q1, s in ((A, F2, -1), (C2, E, 1)): o = np.array(m(s * 0.03, 0, 0)); b.quad(q0 + up + o, q1 + up + o, q1 + dn + o, q0 + dn + o, PAINT, trim, 0.9, np.array(m(s, 0, 0))); b.quad(q0 + up + o, q1 + up + o, q1 + up, q0 + up, PAINT, trim, 0.9, n); b.quad(q0 + dn + o, q1 + dn + o, q1 + dn, q0 + dn, PAINT, trim, 0.9, -n)
        if sol:
            for i in range(5): s0, s1 = e * (1 - i / 5), e * (1 - (i + 1) / 5); y = H + rise - s1 * tn; p = m(a, 0, k * s0); q = m(c, 0, k * s1); b.solid(p[0], q[0], y - rise / 5 - 0.10, y, p[2], q[2], 2)
        if tag == SHINGLE: b.quad(m(a, yr + 0.115, 0), m(c, yr + 0.115, 0), m(c, yr + 0.095 - 0.13 * tn, k * 0.13), m(a, yr + 0.095 - 0.13 * tn, k * 0.13), WX if axis == 'x' else WZ, mul(col, 0.8), 0.8, n)
    for k, on in zip((-1, 1), ends): # szczyty
        if not on: continue
        n = np.array(m(k, 0, 0)); N = max(4, int(S / 0.6)); N += N % 2; l = k * L / 2
        for i in range(N): s0, s1 = [-S / 2 + S * (i + j) / N for j in (0, 1)]; y0, y1 = [H + rise - abs(s) * tn for s in (s0, s1)]; b.quad(m(l, H, s0), m(l, H, s1), m(l, y1, s1), m(l, y0, s0), wall[0], wall[1], 0.6, n); _ = inner and b.quad(*[np.array(q) - n * 0.09 for q in (m(l, H, s0), m(l, H, s1), m(l, y1, s1), m(l, y0, s0))], *inner, 0.6, -n)


CORNICE = [(0.02, -0.30), (0.05, -0.30), (0.05, -0.17), (0.10, -0.12), (0.10, -0.08), (0.20, -0.02), (0.24, 0.03), (0.24, 0.07), (0.0, 0.09)]
def brackets(b, x, y, z0, z1, n, col, h=0.34, d=0.18, w=0.075):
    for i in range(n): z = z0 + (z1 - z0) * i / (n - 1); b.box(x, x + d, y - 0.07, y, z - w / 2, z + w / 2, PAINT, col); b.box(x, x + d * 0.62, y - h * 0.62, y - 0.07, z - w / 2, z + w / 2, PAINT, col); b.box(x, x + d * 0.30, y - h, y - h * 0.62, z - w / 2, z + w / 2, PAINT, col)


def false_front(b, D, W, H, HF, wall, trim, shape='flat', ext=0.12, nb=7):
    """wysoka sciana frontowa nad dachem, z gzymsem"""
    x = D / 2; w = W / 2 + ext; top = [(-w, w, HF)]
    if shape == 'step': top = [(-w, -w * 0.56, HF - 0.75), (-w * 0.56, w * 0.56, HF), (w * 0.56, w, HF - 0.75)]
    for z0, z1, y in top:
        for s, n in ((x, 1), (x - 0.14, -1)): b.quad((s, H, z0), (s, H, z1), (s, y, z1), (s, y, z0), *wall, 0.5, (n, 0, 0))
        b.solid(x - 0.14, x, H, y, z0, z1, 2); b.quad((x, y, z0), (x, y, z1), (x - 0.14, y, z1), (x - 0.14, y, z0), PAINT, trim, 0.9, (0, 1, 0)); b.mould(CORNICE, (x, y, z0 - 0.04), (x, y, z1 + 0.04), (1, 0, 0), PAINT, trim); b.mould([(0.0, -0.2), (0.06, 0.0), (0.0, 0.08)], (x - 0.14, y, z0), (x - 0.14, y, z1), (-1, 0, 0), PAINT, trim)
        k = max(2, round(nb * (z1 - z0) / (2 * w))); brackets(b, x + 0.02, y - 0.12, z0 + 0.12, z1 - 0.12, k, trim)
    for z, y in ((-w, top[0][2]), (w, top[-1][2])): b.quad((x, H, z), (x - 0.14, H, z), (x - 0.14, y, z), (x, y, z), PAINT, trim, 0.6, (0, 0, np.sign(z))); b.box(x - 0.16, x + 0.035, H - 0.05, y - 0.25, z - 0.06, z + 0.06, PAINT, trim); b.quad((x, H, z), (x - 0.14, H, z), (x - 0.14, H, np.sign(z) * W / 2), (x, H, np.sign(z) * W / 2), PAINT, trim, 0.6, (0, -1, 0))
    if shape == 'step':
        for z in (-w * 0.56, w * 0.56): b.quad((x, HF - 0.75, z), (x - 0.14, HF - 0.75, z), (x - 0.14, HF, z), (x, HF, z), PAINT, trim, 0.6, (0, 0, np.sign(z)))


POST = [(0.055, 0), (0.055, 0.02), (0.065, 0.05), (0.048, 0.10), (0.048, 0.14), (0.060, 0.30), (0.058, 0.60), (0.042, 1.35), (0.042, 1.42), (0.058, 1.45), (0.058, 1.50), (0.045, 1.54), (0.055, 1.62)]
def post(b, x, z, H, col, y0=0, sq=0.13):
    """toczony slup ganku: kwadratowa stopa i glowica, srodek toczony"""
    h = 0.75 if H > 2 else 0.2; m = H - h - 0.45; b.box(x - sq / 2, x + sq / 2, y0, y0 + h, z - sq / 2, z + sq / 2, PAINT, col); b.box(x - sq / 2 - 0.015, x + sq / 2 + 0.015, y0, y0 + 0.10, z - sq / 2 - 0.015, z + sq / 2 + 0.015, PAINT, col); b.lathe([(r, v / 1.62 * m) for r, v in POST], x, y0 + h, z, 10, PAINT, col); b.box(x - sq / 2, x + sq / 2, y0 + h + m, y0 + H, z - sq / 2, z + sq / 2, PAINT, col)


BAL = [(0.016, 0), (0.030, 0.05), (0.018, 0.10), (0.028, 0.22), (0.034, 0.32), (0.016, 0.52), (0.026, 0.58), (0.016, 0.64)]
def rail(b, a, c, y0, col, h=0.92, turned=True, sol=True):
    a = np.array(a, float); c = np.array(c, float); L = np.linalg.norm(c - a); t = (c - a) / L; al = abs(t[0]) > 0.5; p = lambda s: a + t * s
    for y, w, e in ((y0 + 0.10, 0.05, 0.05), (y0 + h - 0.05, 0.085, 0.06)):
        if al: b.box(a[0], c[0], y, y + e, a[1] - w / 2, a[1] + w / 2, PAINT, col)
        else: b.box(a[0] - w / 2, a[0] + w / 2, y, y + e, a[1], c[1], PAINT, col)
    n = max(2, int(L / 0.17))
    for i in range(n):
        q = p(L * (i + 0.5) / n)
        if turned: b.lathe([(r, v / 0.64 * (h - 0.20)) for r, v in BAL], q[0], y0 + 0.15, q[1], 6, PAINT, col)
        else: b.box(q[0] - 0.018, q[0] + 0.018, y0 + 0.15, y0 + h - 0.05, q[1] - 0.018, q[1] + 0.018, PAINT, col)
    if sol: b.solid(min(a[0], c[0]) - 0.05, max(a[0], c[0]) + 0.05, y0, y0 + h, min(a[1], c[1]) - 0.05, max(a[1], c[1]) + 0.05, 1)


def porch(b, D, W, depth=2.3, H=2.85, posts=4, trim='#e9e2cf', col='#6b5a4a', roof=True, rails=(), step=(-1.2, 1.2), deck='#80674a', rise=0.5, z0=None, z1=None, pp=None):
    x0 = D / 2; x1 = x0 + depth; a = -W / 2 if z0 is None else z0; c = W / 2 if z1 is None else z1; up_ = np.array([0, 0.06, 0])
    b.quad((x0, 0, a), (x1, 0, a), (x1, 0, c), (x0, 0, c), FLOOR, deck, 0.45, (0, 1, 0)); b.box(x1 - 0.04, x1, -0.16, -0.001, a, c, None, mul(deck, 0.8), 0.8, 'T'); b.quad((x1 - 0.03, -0.05, a), (x1 - 0.03, -0.05, c), (x1 - 0.03, G - 0.3, c), (x1 - 0.03, G - 0.3, a), BEAD, mul(deck, 0.62), 0.6, (1, 0, 0))
    for z in (a, c): b.quad((x0, 0, z), (x1, 0, z), (x1, G - 0.3, z), (x0, G - 0.3, z), BEAD, mul(deck, 0.7), 0.6, (0, 0, np.sign(z - (a + c) / 2)))
    b.box(x1, x1 + 0.34, -0.22, -0.17, step[0], step[1], None, deck); b.box(x1 + 0.28, x1 + 0.31, G - 0.2, -0.22, step[0], step[1], None, mul(deck, 0.8)); b.floor(x0 - 0.01, x1, a, c); b.floor(x1, x1 + 0.34, step[0], step[1], -0.17); b.solid(x0, x1, G - 0.4, -0.02, a, c, 8)
    zs = pp or [a + 0.12 + (c - a - 0.24) * i / (posts - 1) for i in range(posts)]; X = x1 - 0.12
    if roof:
        for z in zs: post(b, X, z, H - 0.20, trim); b.solid(X - 0.07, X + 0.07, 0, H, z - 0.07, z + 0.07, 3)
        b.box(X - 0.07, X + 0.07, H - 0.20, H, a, c, PAINT, trim); ov = 0.28; A, C2 = np.array([x0, H + rise, a - 0.15]), np.array([x0, H + rise, c + 0.15]); E, F2 = np.array([x1 + ov, H, c + 0.15]), np.array([x1 + ov, H, a - 0.15]); n = np.array([rise, depth + ov, 0]); n /= np.linalg.norm(n); up = n * 0.06; lo = np.array([0, -0.06, 0])
        b.quad(A + up, C2 + up, E + up, F2 + up, SHINGLE, col, 0.5, n); b.quad(A, C2, E, F2, FLOOR, '#8d7759', 0.5, -n); b.quad(E + up, F2 + up, F2 + lo, E + lo, PAINT, trim, 0.9, (1, 0, 0))
        for p, q, s in ((A, F2, -1), (C2, E, 1)): b.quad(p + up, q + up, q + lo, p + lo, PAINT, trim, 0.9, (0, 0, s)); z = p[2] - s * 0.15; b.quad([x0, H - 0.1, z], [X, H - 0.1, z], [X, H + 0.05, z], [x0, H + rise * 0.95, z], SIDING, trim, 0.6, (0, 0, s))
        l = math.hypot(depth, rise)
        for i in range(int((c - a) / 0.75) + 1): z = a + 0.1 + i * 0.75; b.push(x0 + depth / 2, H + rise * 0.55 - 0.075, z, rz=-math.atan2(rise, depth + ov)); b.box(-l / 2, l / 2, -0.05, 0.05, -0.03, 0.03, WX, '#7d684c', 0.9); b.pop()
        for z in zs: # wyciete wsporniki pod belka
            for k in (-1, 1):
                if not a + 0.2 < z + k * 0.3 < c - 0.2: continue
                R = 0.34; pts = [np.array([X, H - 0.20 - R + R * math.sin(j / 5 * math.pi / 2), z + k * (R - R * math.cos(j / 5 * math.pi / 2) + 0.05)]) for j in range(6)]
                for p0, p1 in zip(pts[:-1], pts[1:]): b.cyl(p0, p1, 0.020, n=6, tag=PAINT, col=trim, caps=False)
        for i in range(3): s0, s1 = [x0 + (depth + ov) * (i + j) / 3 for j in (0, 1)]; y = H + rise * (1 - (i + 0.5) / 3); b.solid(s0, s1, y - 0.08, y + 0.08, a, c, 2)
    for r0, r1 in rails: rail(b, (X, r0), (X, r1), 0, trim)


# ---------------- wypalanie swiatla (niebo + lampy + odbicia) i zapis ----------------
def light(b, rays=96, bounces=4, ground=True, amb=0.0, reach=30.0):
    P = np.concatenate(b.P); N = np.concatenate(b.N); F = np.concatenate(b.F); C = np.concatenate(b.C) / 255.0; T = np.concatenate(b.T); nv = len(P); gl = T[F[:, 0]] == GLASS; FS = F[~gl]; alb = np.clip((C ** 2.2).mean(1) * 1.25, 0.04, 0.8); PG, AG, NG = P, alb, N
    if ground: # ziemia wokol budynku tez jest zacieniona
        k = 24; R = max(np.abs(P[:, [0, 2]]).max() * 1.7, 4.0); u = np.linspace(-R, R, k + 1); X, Z = np.meshgrid(u, u); gp = np.stack([X.ravel(), np.full(X.size, G), Z.ravel()], 1); gi = len(P); q = np.array([[j * (k + 1) + i, j * (k + 1) + i + 1, (j + 1) * (k + 1) + i + 1, (j + 1) * (k + 1) + i] for j in range(k) for i in range(k)]) + gi
        FS = np.concatenate([FS, q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); PG = np.concatenate([P, gp]); AG = np.concatenate([alb, np.full(len(gp), 1.0)]); NG = np.concatenate([N, np.tile([0, 1, 0], (len(gp), 1))])
    tree = BVHTree.FromPolygons([Vector(p) for p in PG], [tuple(int(v) for v in f) for f in FS], epsilon=0.0)
    cen = np.zeros_like(PG); cnt = np.zeros(len(PG)); Fall = np.concatenate([FS, F[gl]]); tc = PG[Fall].mean(1) # punkt probkowania: ciut w strone srodka sciany i nad nia
    for j in range(3): np.add.at(cen, Fall[:, j], tc); np.add.at(cnt, Fall[:, j], 1)
    cen /= cnt.clip(1)[:, None]; d = cen - PG; l = np.linalg.norm(d, axis=1, keepdims=True).clip(1e-6); O = PG + d / l * np.minimum(l * 0.45, 0.07) + NG * 0.012
    i = np.arange(rays); u1 = (i + 0.5) / rays; ph = i * 2.399963; r = np.sqrt(u1); H = np.stack([r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - u1)], 1)
    up = np.where(np.abs(NG[:, 1:2]) < 0.9, [[0.0, 1, 0]], [[1.0, 0, 0]]); t1 = np.cross(up, NG); t1 /= np.linalg.norm(t1, axis=1, keepdims=True).clip(1e-9); t2 = np.cross(NG, t1); n = len(PG); hit = np.full((n, rays), -1, np.int32); cast = tree.ray_cast
    for a in range(n):
        o = Vector(O[a]); D_ = (H[:, :1] * t1[a] + H[:, 1:2] * t2[a] + H[:, 2:] * NG[a]).tolist(); row = hit[a]
        for k in range(rays):
            h = cast(o, Vector(D_[k]), reach)
            if h[2] is not None: row[k] = h[2]
    L = np.zeros(n)
    for x, y, z, I in [(x + dx, y + dy, z + dz, I / 6) for x, y, z, I in b.meta['lamps'] for dx, dy, dz in ((0.2, 0, 0), (-0.2, 0, 0), (0, 0, 0.2), (0, 0, -0.2), (0.1, 0.1, 0.1), (-0.1, -0.1, -0.1))]: # miekkie cienie
        v = np.array([x, y, z]) - O; d2 = (v ** 2).sum(1); dl = np.sqrt(d2); cs = (v * NG).sum(1) / dl; e = np.where(cs > 0, I * cs / (d2 + 0.06), 0)
        for a in np.nonzero(e > 0.002)[0]:
            if dl[a] > 0.3 and cast(Vector(O[a]), Vector(v[a] / dl[a]), float(dl[a] - 0.26))[2] is not None: e[a] = 0
        L += e
    miss = hit < 0; sky0 = miss.mean(1); S = sky0.copy(); Lm = L.copy(); FA = AG[FS].mean(1); H2 = np.where(miss, 0, hit)
    for _ in range(bounces): fs = S[FS].mean(1) * FA; fl = Lm[FS].mean(1) * FA; S = sky0 + np.where(miss, 0, fs[H2]).mean(1); Lm = L + np.where(miss, 0, fl[H2]).mean(1)
    b.S = np.clip(S[:nv] + amb, 0, 1); b.L = Lm[:nv]; b.S[T == GLASS] = 1


def delta(a): a = np.asarray(a).astype(np.int64); return a - np.concatenate([np.zeros((1, a.shape[1]), np.int64), a[:-1]])


def save(b, out, **kw):
    P = np.concatenate(b.P); N = np.concatenate(b.N); F = np.concatenate(b.F); C = np.concatenate(b.C); T = np.concatenate(b.T); R = np.concatenate(b.R); n = len(P); mn, mx = P.min(0), P.max(0); q = np.round((P - mn) / (mx - mn).clip(1e-6) * 65535); N = np.round(N * 127) + 128
    gl = T[F[:, 0]] == GLASS; F = np.concatenate([F[~gl], F[gl]]); sky = np.round(np.sqrt(b.S) * 255); lam = np.round(np.sqrt(np.clip(b.L / 8.0, 0, 1)) * 255); b8 = np.concatenate([N, C, np.stack([T, R, sky, lam], 1)], 1)
    js = json.dumps(dict(b.meta, name=b.name, glass=int(gl.sum()), **kw), separators=(',', ':')).encode(); raw = struct.pack('<4sIII6f', b'WIOS', n, len(F), len(js), *mn, *mx) + js
    z = delta(q) & 0xffff; raw += b''.join((z[:, c] & 255).astype(np.uint8).tobytes() + (z[:, c] >> 8).astype(np.uint8).tobytes() for c in range(3)); z = delta(b8) & 255; raw += b''.join(z[:, c].astype(np.uint8).tobytes() for c in range(10))
    z = delta(F.ravel()[:, None])[:, 0]; z = np.where(z >= 0, 2 * z, -2 * z - 1); raw += b''.join(((z >> s) & 255).astype(np.uint8).tobytes() for s in (0, 8, 16))
    g = gzip.compress(raw, 9, mtime=0); open(os.path.join(out, b.name + '.bin'), 'wb').write(g); print('ZAPIS %-12s %6d wierzch. %6d trojk. %5d KB' % (b.name, n, len(F), len(g) // 1024), flush=True)
