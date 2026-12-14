"""Mieszkancy wioski: lekka wersja ciala kowboja (ok. 9 tys. wierzcholkow) dla postaci pobocznych.

Uruchomienie (w folderze blender):  blender -b kowboj.blend -P skrypty/ludzie.py
Wynik: assets/models/ludzie.bin, ten sam format co w eksport.py. Numer czesci = czesc ciala * 4 + czesc ubrania:
0 koszula, 1 kamizelka, 2 dzinsy, 3 buty, 4 dlonie, 5 glowa, 6 chusta.
"""
import bpy, numpy as np, os, sys, re
from mathutils.kdtree import KDTree
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(HERE, '..', 'eksport.py'), encoding='utf-8').read()
ns = {'__file__': os.path.join(HERE, '..', 'eksport.py')}; exec(src[:src.index('sc = bpy.context.scene')], ns)   # order, planes, pack
PART = [('koszula', 1500), ('kamizelka', 900), ('dzinsy', 1000), ('buty', 1000), ('rekawice', 1700), ('glowa', 4200), ('chusta', 500)]
for a in [o for o in bpy.data.objects if o.type == 'ARMATURE']: a.data.pose_position = 'REST'
P, T, W, A, G = [], [], [], [], []; off = 0
for k, (name, want) in enumerate(PART):
    o = next(o for o in bpy.data.objects if o.type == 'MESH' and o.get('gra') == name); bones = list(o.find_armature().data['kolejnosc']); me = o.data; n = len(me.vertices); M = o.matrix_world
    w = np.zeros((n, len(bones))); gi = {g.index: bones.index(g.name) for g in o.vertex_groups if g.name in bones}
    for v in me.vertices:
        for g in v.groups:
            if g.group in gi: w[v.index, gi[g.group]] = g.weight
    tag = np.zeros(n, np.int32); at = me.attributes.get('czesc'); ao = np.ones(n, np.float32); c = me.color_attributes.get('AO')
    if at: at.data.foreach_get('value', tag)
    if c: r = np.empty(n * 4, np.float32); c.data.foreach_get('color', r); ao = r.reshape(-1, 4)[:, 0]
    tree = KDTree(n)
    for v in me.vertices: tree.insert(v.co, v.index)
    tree.balance(); q = bpy.data.objects.new('lod', me.copy()); bpy.context.scene.collection.objects.link(q); d = q.modifiers.new('d', 'DECIMATE'); d.ratio = want / n
    if name == 'glowa': # wiecej trojkatow na twarzy niz pod kapeluszem
        g = q.vertex_groups.new(name='twarz')
        for v in me.vertices:
            x, y, z = v.co.x, v.co.z, -v.co.y; f = min(1, max(0, (x - 0.02) / 0.05)) * min(1, max(0, (y - 1.58) / 0.02)) * min(1, max(0, (1.74 - y) / 0.02)); g.add([v.index], 1 - 0.85 * f, 'REPLACE')
        d.vertex_group = 'twarz'; d.vertex_group_factor = 1.5
    e = q.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); m = len(e.vertices); near = [tree.find(v.co)[1] for v in e.vertices]
    p = np.empty(m * 3, np.float32); e.vertices.foreach_get('co', p); R = np.array(M); p = p.reshape(-1, 3) @ R[:3, :3].T + R[:3, 3]; t = np.empty(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get('vertices', t)
    P.append(np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1)); T.append(t.reshape(-1, 3) + off); W.append(w[near]); A.append(ao[near]); G.append(tag[near] + k * 4); off += m; print(name, n, '->', m)
p = np.concatenate(P).astype(np.float64); ns['pack'](os.path.join(ns['OUT'], 'ludzie.bin'), p, np.concatenate(T), np.concatenate(W), np.concatenate(A), np.concatenate(G))
