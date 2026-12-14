"""Eksport modeli z Blendera do gry.

Uzycie (po zapisaniu zmian w pliku .blend):
  blender -b kowboj.blend -P eksport.py
  blender -b kon.blend -P eksport.py
a potem w folderze projektu:  npm run build

Eksportowane sa siatki z wlasnoscia "gra" (nazwa pliku w assets/models). Wagi pochodza z grup wierzcholkow
o nazwach kosci z gry, czesc ubrania (podeszwa, obcas, kolnierz...) z atrybutu "czesc". Nie zmieniaj nazw kosci.
"""
import bpy, numpy as np, gzip, struct, os
from collections import deque
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'models')

def order(t, n):
    m = len(t); e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), axis=1); key = e[:, 0].astype(np.int64) * n + e[:, 1]
    tri = np.tile(np.arange(m), 3); s = np.argsort(key, kind='stable'); key = key[s]; tri = tri[s]; nb = [[] for _ in range(m)]
    for i in np.nonzero(key[1:] == key[:-1])[0]: a, b = tri[i], tri[i + 1]; nb[a].append(b); nb[b].append(a)
    seen = np.zeros(m, bool); out = []
    for s0 in range(m):
        if seen[s0]: continue
        q = deque([s0]); seen[s0] = True
        while q:
            x = q.popleft(); out.append(x)
            for y in nb[x]:
                if not seen[y]: seen[y] = True; q.append(y)
    t = t[np.array(out)]; new = -np.ones(n, np.int64); k = 0; seq = []
    for v in t.ravel():
        if new[v] < 0: new[v] = k; k += 1; seq.append(v)
    return new[t], np.array(seq)

def planes(a):
    a = a.astype(np.int64); z = (a - np.concatenate([np.zeros((1, a.shape[1]), np.int64), a[:-1]])) & 0xffff; s = np.where(z < 32768, 2 * z, 2 * (65535 - z) + 1)
    return b''.join((s[:, c] & 255).astype(np.uint8).tobytes() + (s[:, c] >> 8).astype(np.uint8).tobytes() for c in range(a.shape[1]))

def pack(path, p, t, W, ao, tag):
    t, seq = order(np.asarray(t, np.int64), len(p)); p = p[seq]; n = len(p); mn = p.min(0); mx = p.max(0); q = np.round((p - mn) / (mx - mn) * 65535).astype(np.int64)
    hi = 0; code = np.empty(t.size, np.int64)
    for i, v in enumerate(t.ravel()):
        code[i] = hi - v
        if v == hi: hi += 1
    b = struct.pack('<4sIII6f', b'KOWB', n, len(t), 7, *mn, *mx) + planes(q)
    b += (code & 255).astype(np.uint8).tobytes() + ((code >> 8) & 255).astype(np.uint8).tobytes() + (code >> 16).astype(np.uint8).tobytes()
    W = W[seq]; k = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, k, 1); w /= w.sum(1, keepdims=True).clip(1e-9); wq = np.round(w * 255).astype(int); wq[:, 0] = 255 - wq[:, 1:].sum(1); k = np.where(wq > 0, k, 0)
    b += b''.join(k[:, c].astype(np.uint8).tobytes() for c in range(4)) + b''.join(wq[:, c].astype(np.uint8).tobytes() for c in range(4))
    b += np.round(np.clip(ao[seq], 0, 1) * 255).astype(np.uint8).tobytes() + np.asarray(tag)[seq].astype(np.uint8).tobytes()
    z = gzip.compress(b, 9, mtime=0); open(path, 'wb').write(z); print('EKSPORT', os.path.basename(path), n, 'wierzch.', len(t), 'trojk.', len(z) // 1024, 'KB')

sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 64
for a in [o for o in bpy.data.objects if o.type == 'ARMATURE']: a.data.pose_position = 'REST'
for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.get('gra')]:
    bones = list(o.find_armature().data['kolejnosc'])                                # kolejnosc kosci z gry
    sc.world.light_settings.distance = float(o.get('cien', 0.16))
    for x in bpy.data.objects:
        x.select_set(False)
        if x.type == 'MESH': x.hide_render = not x.get('gra')   # dodatki (siodlo, kapelusz) nie rzucaja cienia
    me = o.data; a = me.color_attributes.get('AO') or me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = a
    o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    a = me.color_attributes['AO']; r = np.empty(len(a.data) * 4, np.float32); a.data.foreach_get('color', r); ao = r.reshape(-1, 4)[:, 0]
    n = len(me.vertices); p = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', p); M = np.array(o.matrix_world); p = p.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; p = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1).astype(np.float64)
    me.calc_loop_triangles(); t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', t)
    W = np.zeros((n, len(bones))); gi = {g.index: bones.index(g.name) for g in o.vertex_groups if g.name in bones}
    for v in me.vertices:
        for g in v.groups:
            if g.group in gi: W[v.index, gi[g.group]] = g.weight
    tag = np.zeros(n, np.int32); at = me.attributes.get('czesc')
    if at: at.data.foreach_get('value', tag)
    pack(os.path.join(OUT, o['gra'] + '.bin'), p, t.reshape(-1, 3), W, ao, tag)
