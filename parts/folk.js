/* =====================================================================
   The people of Suchy Potok: one light body (blender/skrypty/ludzie.py -> assets/models/ludzie.bin) on the cowboy's skeleton,
   dressed, coloured and shaped per person; shopkeepers, walkers, one on a porch, a pair talking by the well.
   ===================================================================== */
const FOLK = { list: [], shots: 0, self: null };
/* where: clerk = behind the counter of a shop, sit = on the porch of the pink house, at = [s, d, turned to s, d] on the street,
   walk = list of [s, d, pause in seconds], in = [shop, x, z, yaw] in the shop's own frame */
const FOLK_LIST = [
  { name: 'Rusznikarz Amos', voice: { f0: 92, pace: 0.92, tract: 1.05, rough: 0.35 }, clerk: 'guns', shirt: '#b9ab8d', vest: '#3b2a1c', pants: '#4a3c30', hair: '#4a3a2c', stache: 1, apron: '#4d3019', lines: ['Sharps bije najdalej, ale ma jeden nabój. Strzelaj rozważnie.', 'Do zajęcy wystarczy dubeltówka. Na bizona bierz coś cięższego.'] },
  { name: 'Bankier Whitmore', voice: { f0: 124, pace: 0.95, lively: 0.8 }, clerk: 'bank', shirt: '#e6e0d2', vest: '#22242c', pants: '#22242c', hair: '#8d8a84', stache: 1, fat: 1, tie: '#5a1418', lines: ['Gotówka w kieszeni lubi ginąć, kiedy człowiek leży nieprzytomny.', 'Odsetki dopisujemy sami. Wystarczy poczekać.'] },
  { name: 'Barman Hank', voice: { f0: 104, pace: 1.05, tract: 1.03, rough: 0.2, lively: 1.15 }, clerk: 'bar', shirt: '#e3dccb', vest: '#5c1f1a', pants: '#2c2723', hair: '#1f1712', stache: 1, apron: '#d8d0bd', lines: ['Gulasz stawia na nogi lepiej niż doktor.', 'Za ćwierć dolara powiem ci, gdzie widziano zwierzynę.'] },
  { name: 'Kupcowa Ruth', voice: { f0: 188, pace: 1.02, tract: 0.88, breath: 0.35 }, clerk: 'trade', woman: true, shirt: '#6d7f8c', skirt: '#56646f', hair: '#6a4426', apron: '#e2dac8', lines: ['Im mniej dziur w skórze, tym więcej płacę.', 'Podjedź wozem pod sklep. Policzę wszystko, co na nim leży.'] },
  { name: 'Krawcowa Marta', voice: { f0: 202, pace: 1.06, tract: 0.87, breath: 0.35, lively: 1.15 }, clerk: 'clothes', woman: true, shirt: '#d9c8b0', skirt: '#5d4a6a', hair: '#4a2c1c', shawl: '#7a3f4c', apron: '#e6dcc8', lines: ['Kapelusz robi człowieka. Reszta to dodatki.', 'Nowe koszule, kamizelki i chusty przywieźliśmy wczoraj. Przymierz, zanim kupisz.'] },
  { name: 'Szeryf Dawson', voice: { f0: 84, pace: 0.88, tract: 1.07, rough: 0.3, lively: 0.75 }, walk: [[-19, -4.7, 6], [10, -4.7, 9], [12, 4.5, 4], [-14, 4.6, 8]], shirt: '#c9bfa6', vest: '#2a2320', pants: '#2f3038', hat: 'cowboy', hatC: '#2b2420', hair: '#5d554c', stache: 1, scarf: '#26303c', star: true, lines: ['Broń trzymaj w kaburze, póki jesteś w miasteczku.', 'Podobno w lesie na północy łazi coś wielkiego na dwóch nogach. Ja w to nie wierzę.'] },
  { name: 'Stajenny Caleb', voice: { f0: 152, pace: 1.15, tract: 0.95, lively: 1.3 }, walk: [[-28, 6.2, 8], [-21, 5.2, 7], [-35, 5.2, 5]], shirt: '#a58a66', braces: '#3b2616', pants: '#54616e', hat: 'straw', hatC: '#c9a765', hair: '#a8743c', lines: ['Na wóz wchodzi osiem sztuk. Podejdź do dyszli i zaprzęgnij konia.', 'Z wozem koń nie pójdzie cwałem. I nie każ mu skakać.'] },
  { name: 'Stary Jeb', voice: { f0: 110, pace: 0.80, tract: 1.02, rough: 0.8, breath: 0.6 }, sit: true, shirt: '#9a8f7c', vest: '#5b4a35', pants: '#4b4a46', hat: 'cowboy', hatC: '#7a6348', hair: '#b9b4aa', beard: 1.3, lines: ['Siedzę tu od świtu. Najlepsza robota w całym miasteczku.', 'W starej kopalni na pustyni nie ma już złota. Sprawdzałem.'] },
  { name: 'Pani Clara', voice: { f0: 226, pace: 1.08, tract: 0.85, breath: 0.3, lively: 1.2 }, walk: [[31, 4.9, 6], [8, 4.8, 8], [26, -5.2, 9]], woman: true, shirt: '#8c4a4a', skirt: '#7a3d3f', hair: '#3a261a', hat: 'bonnet', hatC: '#e6dcc6', lines: ['Dzień dobry! W niedzielę proszę wytrzeć buty przed kościołem.', 'Ruth skupuje zwierzynę, a u Hanka można coś zjeść.'] },
  { name: 'Farmer Tom', voice: { f0: 98, pace: 0.96, tract: 1.04, rough: 0.25 }, at: [22.6, -9.4, 24.0, -8.2], shirt: '#7a8468', braces: '#2f2118', pants: '#4b5867', hat: 'straw', hatC: '#bd9b5c', hair: '#4a3323', beard: 0.8, fat: 0.6, lines: ['Jelenie wychodzą na trawę bliżej stawu.', 'Deszczu nie było od miesięcy, a studnia ciągle daje wodę.'] },
  { name: 'Rosa', voice: { f0: 205, pace: 1.0, tract: 0.86, breath: 0.45, lively: 1.1 }, at: [24.0, -8.2, 22.6, -9.4], woman: true, shirt: '#d8c9a8', skirt: '#8d6a3a', hair: '#20150f', shawl: '#a23b2a', lines: ['Mój dom to ten z gliny. Latem w środku jest chłodno.', 'Tom potrafi gadać o pogodzie do wieczora.'] },
  { name: 'Wędrowiec', voice: { f0: 90, pace: 0.86, rough: 0.5, breath: 0.4, lively: 0.8 }, in: ['bar', 1.3, -2.72, Math.PI / 2], shirt: '#7d7467', vest: '#4a3626', pants: '#51483c', hat: 'cowboy', hatC: '#5a452f', hair: '#33241a', beard: 0.6, scarf: '#6e2a20', lines: ['Jadę na zachód. Albo na wschód. Zależy, ile tu jeszcze wypiję.', 'Skórę bizona zawsze ktoś kupi.'] },
];
let folkMat = null;

/* ---------------- dressing ---------------- */
function folkBody(M, o) { // one mesh: the chosen pieces of the body, then hat, skirt, apron, eyes
  const P = [], K = [], Cc = [], SI = [], SW = [], I = [], n0 = M.nV, tint = new THREE.Color(), use = [1, o.vest, !o.skirt, 1, 1, 1, o.scarf];
  const col = { skin: C(o.woman ? '#c08a68' : '#a9704e'), hair: C(o.hair), shirt: C(o.shirt), vest: C(o.vest || '#000'), pants: C(o.pants || '#333'), boot: C('#3a2417'), scarf: C(o.scarf || '#000'), lips: C('#8a4438'), tie: C(o.tie || '#000') };
  if (!M.nor) { const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.BufferAttribute(M.pos, 3)); g0.setIndex(new THREE.BufferAttribute(M.idx, 1)); g0.computeVertexNormals(); M.nor = g0.attributes.normal.array; }
  for (let v = 0; v < n0; v++) {
    let x = M.pos[v * 3], y = M.pos[v * 3 + 1], z = M.pos[v * 3 + 2], kind = 0, lift = 0; const part = M.tag[v] >> 2, sub = M.tag[v] & 3, az = Math.abs(z), nx = M.nor[v * 3], ny = M.nor[v * 3 + 1], nz = M.nor[v * 3 + 2];
    if (part === 0) { tint.copy(col.shirt); if ((o.vest || o.shawl) && y > 0.95 && az < 0.17) lift = -0.007; if (o.tie && x > 0.05 && az < 0.016 && y > 1.2 && y < 1.5) { tint.copy(col.tie); lift = 0.004; } }
    else if (part === 1) { tint.copy(col.vest); lift = 0.006; if (sub === 1) tint.multiplyScalar(1.6); }
    else if (part === 2) { tint.copy(col.pants); kind = 4; }
    else if (part === 3) { tint.copy(col.boot); kind = 2; if (sub) tint.multiplyScalar(0.5); }
    else if (part === 4) { tint.copy(col.skin); kind = 1; lift = -0.0025; }                // the gloves without their thickness
    else if (part === 6) tint.copy(col.scarf);
    else { // the head: lips, brows, beard, hair
      tint.copy(col.skin); kind = 1; const h0 = hairLine(x, y, az) * 1, hw = o.woman ? y - 1.744 + 0.85 * Math.max(0, az - 0.028) : -1, hl = Math.max(h0, hw * (az > 0.078 && y < 1.715 ? 0 : 1)), jaw = smoothstep(1.646, 1.622, y - 0.22 * Math.max(0, az - 0.030)) * smoothstep(1.525, 1.570, y) * smoothstep(-0.022, 0.0, x);
      const lip = smoothstep(0.042, 0.026, az) * smoothstep(1.650, 1.642, y + az * 0.22) * smoothstep(1.619, 1.630, y + az * 0.30) * smoothstep(0.07, 0.08, x), mouth = smoothstep(0.094, 0.099, x) * smoothstep(0.027, 0.021, az) * smoothstep(0.014, 0.006, Math.abs(y - 1.618));
      const brow = smoothstep(0.0075, 0.003, Math.abs(y - 1.7215 + 2.2 * Math.max(0, az - 0.04) ** 1.2)) * smoothstep(0.012, 0.018, az) * smoothstep(0.060, 0.050, az) * (x > 0.05 ? 1 : 0); tint.lerp(col.lips, mouth * 0.6); tint.lerp(col.hair, brow * 0.8);
      const b = Math.max(o.beard ? jaw * (1 - mouth) : 0, o.stache || o.beard ? lip : 0);
      if (b > 0.05) { tint.lerp(col.hair, Math.min(1, b * 1.2)); lift = b * (o.beard ? 0.010 * o.beard + (y < 1.60 ? 0.012 * o.beard : 0) : 0.0045); if (b > 0.5) kind = 3; } else if (!o.woman) tint.multiplyScalar(1 - 0.16 * Math.max(jaw, lip));
      if (hl > 0) { tint.lerp(col.hair, smoothstep(0, 0.006, hl)); lift = smoothstep(0, 0.02, hl) * (o.woman ? 0.021 : 0.010); if (hl > 0.004) kind = 3; }
      if (o.woman) { const q = smoothstep(1.66, 1.58, y) * smoothstep(1.52, 1.56, y); z *= 1 - 0.10 * q; x -= 0.006 * q * smoothstep(0.05, 0.1, x); }
    }
    x += nx * lift; y += ny * lift; z += nz * lift;
    if (part < 3) {
      if (o.fat && x > -0.02) x += 0.085 * o.fat * Math.exp(-(((y - 1.07) / 0.13) ** 2)) * smoothstep(-0.02, 0.07, x) * (1 - smoothstep(0.10, 0.18, az) * 0.6);
      if (o.woman && y > 0.9) { const w = Math.exp(-(((y - 1.13) / 0.085) ** 2)); if (az < 0.2) { z *= 1 - 0.17 * w; x *= 1 - 0.12 * w; } x += 0.034 * Math.exp(-(((y - 1.315) / 0.05) ** 2) - (((az - 0.070) / 0.048) ** 2)) * smoothstep(0.04, 0.09, x); }
    }
    const k = 0.40 + 0.60 * M.ao[v]; P.push(x, y, z); Cc.push(tint.r * k, tint.g * k, tint.b * k); K.push(kind); for (let j = 0; j < 4; j++) { SI.push(M.si[v * 4 + j]); SW.push(M.sw[v * 4 + j]); }
  }
  for (let i = 0; i < M.idx.length; i += 3) if (use[M.tag[M.idx[i]] >> 2]) I.push(M.idx[i], M.idx[i + 1], M.idx[i + 2]);
  const add = (g, color, kind, w) => { // another piece: colour and bone weights may depend on the place
    const p = g.attributes.position, at = P.length / 3, c = typeof color === 'string' ? C(color) : null, ix = g.index ? g.index.array : [...Array(p.count).keys()];
    for (let v = 0; v < p.count; v++) {
      const x = p.getX(v), y = p.getY(v), z = p.getZ(v), q = c || color(x, y, z, v), L = typeof w === 'string' ? [[w, 1]] : w(x, y, z); let s = 0; for (const [, a] of L) s += a;
      P.push(x, y, z); Cc.push(q.r, q.g, q.b); K.push(kind); for (let j = 0; j < 4; j++) { SI.push(L[j] ? COW_BI[L[j][0]] : 0); SW.push(L[j] ? L[j][1] / s : 0); }
    }
    for (const i of ix) I.push(at + i);
  };
  const reach = (a, y, dy = 0.045) => { // how far the clothes stick out at height y in direction a
    let r = 0.02; const ca = Math.cos(a), sa = Math.sin(a); for (let v = 0; v < n0; v++) { const p = M.tag[v] >> 2; if (p > 2 || !use[p] || Math.abs(P[v * 3 + 1] - y) > dy) continue; const x = P[v * 3], z = P[v * 3 + 2]; if (Math.hypot(x, z) > 0.24) continue; const d = x * ca + z * sa; if (d > r && Math.abs(x * sa - z * ca) < 0.07) r = d; } return r;
  };
  const cloth = (u0, u1, U, V, at) => { // a sheet round the body: angle u0..u1, t = 0 at the top
    const g = new THREE.BufferGeometry(), p = [], ix = []; for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) p.push(...at(lerp(u0, u1, i / U), j / V));
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const q = j * (U + 1) + i; ix.push(q, q + 1, q + U + 1, q + 1, q + U + 2, q + U + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
  };
  const hang = (x, y, z) => { // a skirt follows the hips at the top and the thighs at the bottom
    if (y > 1.0) return [['spine', smoothstep(1.0, 1.12, y)], ['hips', 1 - smoothstep(1.0, 1.12, y) * 0.9], ['chest', smoothstep(1.15, 1.30, y) * 2]];
    const k = clamp((1.0 - y) / 0.8, 0, 1) * 0.62, r = smoothstep(-0.10, 0.10, z); return [['hips', 1 - k], ['thighL', k * (1 - r) + 1e-4], ['thighR', k * r + 1e-4]];
  };
  const skirtR = t => { const b = Math.pow(clamp(t, 0, 1), 0.62); return [lerp(0.107, 0.285, b), lerp(0.132, 0.300, b)]; }, fold = a => 0.5 + 0.5 * Math.sin(a * 13 + Math.sin(a * 5) * 1.2);
  if (o.skirt) { const c = C(o.skirt); add(cloth(0, TAU, 78, 14, (a, t) => { const k = 1 + (fold(a) - 0.5) * 0.16 * Math.pow(t, 0.7), [rx, rz] = skirtR(t); return [Math.cos(a) * rx * k, lerp(1.085, 0.085, t), Math.sin(a) * rz * k]; }), (x, y, z) => c.clone().multiplyScalar(0.55 + 0.45 * fold(Math.atan2(z, x))), 0, hang); }
  if (o.apron) {
    const bib = o.woman ? 1.05 : 1.33, memo = new Map(), rr = (a, y) => { if (o.skirt && y < 1.06) { const t = 1.085 - y, [rx, rz] = skirtR(t); return Math.hypot(Math.cos(a) * rx, Math.sin(a) * rz) * (1 + 0.09 * Math.pow(t, 0.7)) + 0.008; } const k = a.toFixed(2) + '|' + y.toFixed(2); if (!memo.has(k)) memo.set(k, reach(a, Math.max(y, 0.80)) + 0.012); return memo.get(k); };
    add(cloth(-1, 1, 22, 18, (u, t) => { const y = lerp(bib, o.woman ? 0.42 : 0.56, t), a = u * (y > 1.08 ? lerp(0.95, 0.62, smoothstep(1.08, bib, y)) : 1.25), r = (rr(a - 0.12, y) + rr(a, y) * 2 + rr(a + 0.12, y)) / 4; return [Math.cos(a) * r, y, Math.sin(a) * r]; }), o.apron, 0, hang);
  }
  if (o.shawl) add(cloth(-Math.PI, Math.PI, 48, 9, (a, t) => { const y = lerp(1.505, 1.235 - 0.07 * Math.cos(a), t), sh = lerp(0.085, 0.300, Math.pow(t, 0.45)), r = Math.max(reach(a, y, 0.03), reach(a, y + 0.05, 0.03) * 0.98, Math.hypot(Math.cos(a) * lerp(0.088, 0.120, t), Math.sin(a) * sh) * 0.98) + 0.020 + 0.008 * t * Math.sin(a * 9); return [Math.cos(a) * r, y, Math.sin(a) * r]; }), o.shawl, 0, (x, y, z) => { const s = smoothstep(0.15, 0.26, Math.abs(z)) * 0.5; return [['chest', 1 - s], [z < 0 ? 'uarmL' : 'uarmR', s + 1e-4]]; });
  if (o.braces) for (const s of [-1, 1]) for (const b of [-1, 1]) add(cloth(-1, 1, 1, 14, (u, t) => { const y = lerp(1.475, 1.0, t), z = s * (0.078 - (b < 0 ? 0.03 * t : 0)) + u * 0.015, a = Math.atan2(z, b * 0.11), r = reach(a, Math.min(y, 1.44), 0.03); return [(t < 0.02 ? -0.01 : Math.cos(a) * r + b * 0.007), y + (t < 0.02 ? 0.012 : 0), z]; }), o.braces, 2, (x, y) => y > 1.2 ? [['chest', 1]] : [['spine', 1], ['hips', smoothstep(1.12, 1.0, y) * 2]]);
  if (o.star) { const s = new THREE.Shape(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = i % 2 ? 0.013 : 0.027; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(r, 0); } add(new THREE.ShapeGeometry(s).rotateY(Math.PI / 2).translate(reach(-0.55, 1.36) * Math.cos(0.55) + 0.016, 1.36, -0.078), '#d9b04a', 5, 'chest'); }
  for (const s of [-1, 1]) { const e = EYE_C(s), ring = [C('#050505'), C(o.woman ? '#4a3018' : '#3f4a4a'), C('#b9aea2')]; add(new THREE.SphereGeometry(EYE_R * 0.99, 16, 14).rotateZ(-Math.PI / 2).translate(...e), x => { const a = Math.acos(clamp((x - e[0]) / EYE_R, -1, 1)); return ring[a < 0.26 ? 0 : a < 0.52 ? 1 : 2]; }, 5, 'head'); }
  if (o.woman && o.hat !== 'bonnet') add(new THREE.SphereGeometry(0.042, 16, 12).scale(0.85, 1, 1.05).translate(-0.126, 1.715, 0), o.hair, 3, 'head');
  if (o.hat === 'bonnet') { const g = new THREE.SphereGeometry(1, 72, 22, 0, TAU, Math.PI * 0.30, Math.PI * 0.70).rotateZ(-Math.PI / 2), p = g.attributes.position; for (let v = 0; v < p.count; v++) { const x = p.getX(v), k = smoothstep(0.35, 0.60, x), y = p.getY(v), z = p.getZ(v), a = Math.atan2(z, y), band = smoothstep(0.16, 0.24, x) * smoothstep(0.40, 0.30, x), r = (1 + 0.020 * Math.sin(a * 18) * smoothstep(-0.95, -0.2, x) * (1 - band)) * (1 - 0.05 * band) * lerp(1, 1.24, k); p.setXYZ(v, x * 0.130 - 0.022 + 0.022 * k + 0.012 * k * Math.max(0, y), y * 0.128 * r * (y < 0 ? 0.94 : 1) + 1.718, z * 0.111 * r); /* gathered cloth, a ribbon, a brim */ } add(g, o.hatC, 0, 'head'); }
  else if (o.hat) { // turned on a lathe, then creased and curled
    const st = o.hat === 'straw', bw = 0.087, H = st ? 0.098 : 0.120, prof = [[0.001, H], [0.045, H], [0.072, H - 0.004], [0.086, H - 0.016], [0.092, H - 0.04], [0.1015, 0.030], [0.1045, 0.029], [0.1045, 0.006], [0.104, 0.003], [0.125, 0.001], [0.15, 0], [0.104 + bw, 0], [0.105 + bw, -0.002], [0.104 + bw, -0.0045], [0.15, -0.0045], [0.099, -0.004]].map(([a, b]) => new THREE.Vector2(a, b));
    const g = new THREE.LatheGeometry(prof, 48), p = g.attributes.position, band = C('#2a180d'), hc = C(o.hatC);
    for (let v = 0; v < p.count; v++) { const x = p.getX(v), r = Math.hypot(x, p.getZ(v)), sa = Math.abs(p.getZ(v)) / Math.max(r, 1e-4), k = clamp((r - 0.105) / bw, 0, 1), z = p.getZ(v) * lerp(0.825, 0.90, k); let y = p.getY(v); y += (st ? 0.012 : 0.056) * Math.pow(sa, 1.6) * k * k - 0.014 * (1 - sa) * k * k; if (!st && y > 0.07 && k === 0) y -= 0.032 * Math.exp(-((z / 0.02) ** 2)) * smoothstep(0.07, 0.11, y); p.setXYZ(v, x - 0.012, y + 1.752, z); }
    add(g, (x, y, z, v) => { const i = v % prof.length; return i >= 5 && i <= 8 ? band : hc; }, st ? 6 : 7, 'head');
  }
  const g = new THREE.BufferGeometry(), F32 = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', F32(P, 3)); g.setAttribute('color', F32(Cc, 3)); g.setAttribute('aK', F32(K, 1)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', F32(SW, 4)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function folkMaterial() { // aK: 0 cloth, 1 skin, 2 leather, 3 hair, 4 denim, 5 eyes and metal, 6 straw, 7 felt
  const m = noisy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }), `int k = int(vK + 0.5); float a = nz(P, 700.0), b = fbm3(P, 9.0), w = sin(P.y * 2600.0) * sin((P.x + P.z) * 2600.0), nr = 1.0 - smoothstep(0.0006, 0.003, length(fwidth(P)));
    if (k == 0) { diffuseColor.rgb *= mix(0.80, 1.12, b) * (1.0 + 0.10 * w * nr); gH = b * 0.004 + w * 0.00012 * nr; }
    else if (k == 4) { diffuseColor.rgb *= mix(0.72, 1.2, b) * (1.0 + 0.16 * sin((P.x * 0.7 + P.y + P.z * 0.7) * 3000.0) * nr); gH = b * 0.005; }
    else if (k == 1) { diffuseColor.rgb *= mix(0.92, 1.07, fbm3(P, 60.0)); gR = -0.36; gH = a * 0.00012 * nr; }
    else if (k == 2) { diffuseColor.rgb *= mix(0.65, 1.25, fbm3(P, 28.0)); gR = -0.36; gH = b * 0.002; }
    else if (k == 3) { float h = nz(vec3(P.x, P.y * 0.25, P.z), 900.0); diffuseColor.rgb *= mix(0.55, 1.5, h); gR = -0.22; gH = h * 0.0008 * nr; }
    else if (k == 5) gR = -0.8;
    else if (k == 6) { float s = sin(atan(P.z, P.x) * 160.0) * sin(length(P.xz) * 1500.0 + P.y * 1500.0); diffuseColor.rgb *= 1.0 + 0.25 * s * nr; }
    else diffuseColor.rgb *= mix(0.82, 1.12, b) * mix(0.93, 1.07, a);`), f = m.onBeforeCompile;
  m.onBeforeCompile = sh => { f(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK; varying float vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = aK;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vK;'); }; return m;
}
async function buildFolk() {
  if (!TOWN.list.length) return; const M = await bakedModel('ludzie'); if (!M) return; folkMat = folkMaterial();
  for (const o of FOLK_LIST) {
    const F = { ...o, x: 0, z: 0, y: 0, yaw: 0, v: 0, yawV: 0, ph: Math.random(), feet: [{}, {}], hy: 0, hp: 0, health: 1, dead: false, deadT: 0, fleeT: 0, scare: 0, up: 0, duck: 0, talk: 0, n: 0, t0: Math.random() * 50, i: 0, wait: 2 + Math.random() * 5, near: false };
    const put = (B, p) => { const q = fromLot(B, p[0], p[1]); F.x = q[0]; F.z = q[1]; F.y = B.cy; F.yaw = B.yaw + p[2]; };
    if (o.clerk) { const B = lotOf(o.clerk); put(B, B.meta.spots.clerk); } else if (o.in) put(lotOf(o.in[0]), o.in.slice(1)); else if (o.sit) { const B = TOWN.list.find(b => b.m === 'dom1' && b.paint) || TOWN.list.find(b => b.m === 'dom1'); put(B, B.meta.spots.sit); }
    else if (o.at) { const a = { ...street(o.at[0], o.at[1]) }, b = { ...street(o.at[2], o.at[3]) }; F.x = a.x; F.z = a.z; F.yaw = Math.atan2(-(b.z - a.z), b.x - a.x); F.y = groundAt(F.x, F.z); }
    else { F.way = o.walk.map(([s, d, w]) => { const q = street(s, d); return { x: q.x, z: q.z, w }; }); F.x = F.way[0].x; F.z = F.way[0].z; F.y = groundAt(F.x, F.z); }
    F.home = F.yaw; useModel(SHIRT_M); const R = makeBones(), g = new THREE.Group(); g.add(R.bones[0]); g.updateMatrixWorld(true);
    const sk = new THREE.Skeleton(R.bones), m = new THREE.SkinnedMesh(folkBody(M, o), folkMat); m.bind(sk, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(new V3(0, 0.95, 0), 1.35); g.add(m); g.scale.setScalar(o.woman ? 0.94 : 1); scene.add(g);
    F.g = g; F.m = m; F.B = R.by; F.bones = R.bones; F.scale = o.woman ? 0.94 : 1; F.start = { x: F.x, z: F.z, y: F.y, yaw: F.yaw, home: F.home }; FOLK.list.push(F); await nextFrame();
  }
}

/* ---------------- posture and gait: the cowboy's, with less to it ---------------- */
function folkHand(B, S, c) { const s = S === 'L' ? -1 : 1; for (let f = 0; f < 4; f++) { B['f' + f + 'a' + S].rotation.x = s * 1.25 * c; B['f' + f + 'b' + S].rotation.x = s * 1.5 * c; B['f' + f + 'c' + S].rotation.x = s * c; } B['tha' + S].rotation.set(s * 0.4, s * 0.2, -0.15); }
function poseFolk(F, dt, t) {
  const B = F.B, sc = F.g.scale.x, f = fwd(F.yaw), rx = -f.z, rz = f.x, sp = F.v, m = smoothstep(0.05, 0.6, sp), duck = F.duck, up = F.up, T = t + F.t0, duty = 0.61, cad = Math.max(0.62 + 0.27 * sp, 0.85), reach = sp * duty / cad, kk = Math.min(1, reach / 0.9), step = sp > 0.05 || Math.abs(F.yawV) > 0.6;
  resetPose(F.bones); F.g.position.set(F.x, F.y, F.z); F.g.rotation.y = F.yaw;
  { // the head turns to whoever comes close
    const dx = CW.pos.x - F.x, dz = CW.pos.z - F.z, d = Math.hypot(dx, dz), a = angDiff(Math.atan2(-dz, dx), F.yaw), see = d < (F.talk > 0 ? 8 : 5) && Math.abs(a) < 1.7;
    F.hy += ((see ? clamp(a, -1.0, 1.0) : (F.at ? 0.08 : 0.25) * wob(T * 0.5, 2)) - F.hy) * damp(4, dt); F.hp += ((see ? clamp(Math.atan2(CW.y + 1.6 - F.y - (F.sit ? 1.2 : 1.6 * sc), d), -0.5, 0.5) : 0) - F.hp) * damp(4, dt);
  }
  const talk = Math.max(Math.min(1, F.talk * 2), F.at ? smoothstep(0.1, 0.5, Math.sin(T * 0.35 + (F.woman ? Math.PI : 0))) : 0), ges = talk * (0.6 + 0.4 * Math.sin(T * 2.1));
  if (F.sit) {
    B.hips.position.y -= 0.415; B.hips.rotation.z = 0.10; B.spine.rotation.z = -0.02; B.chest.rotation.z = -0.10 + 0.012 * Math.sin(T * 1.5) - duck * 0.5;
    for (const [S, s] of SIDES) { B['thigh' + S].rotation.set(0.10 * s, 0, 1.46); B['shin' + S].rotation.z = s > 0 ? -1.25 : -1.50; B['foot' + S].rotation.z = s > 0 ? -0.22 : -0.06; B['uarm' + S].rotation.set(0.02 * s, 0, 0.46); B['farm' + S].rotation.set(-0.25 * s, 0, 0.80); folkHand(B, S, 0.35); }
  } else {
    if (step) F.ph = F.went ? (F.ph + dt * cad) % 1 : duty + 0.001; F.went = step; const ap = F.ph * TAU, shift = Math.tanh(2 * Math.sin(T * 0.31)) * (1 - m);
    B.hips.position.y += -(0.003 + 0.014 * kk * kk) * m - 0.020 * kk * kk * m * Math.cos((F.ph - 0.025) * TAU * 2) - 0.012 * (1 - m) - 0.46 * duck; B.hips.position.x -= 0.10 * duck; B.hips.position.z += 0.032 * shift;
    B.hips.rotation.set(-0.05 * shift + 0.05 * m * Math.sin(ap + 0.63), -0.08 * m * Math.cos(ap), -0.25 * duck); B.spine.rotation.set(0.055 * shift - 0.05 * m * Math.sin(ap + 0.63), 0.11 * m * Math.cos(ap - 0.12), -0.03 * m - 0.30 * duck); B.chest.rotation.set(0.03 * shift, 0.04 * m * Math.cos(ap - 0.3), -0.02 + 0.012 * Math.sin(T * 1.6) - 0.20 * duck);
    for (const [S, s] of SIDES) {
      const w = 0.34 * m * Math.cos(ap - 0.2) * s; B['uarm' + S].rotation.set(0.07 * s, 0.1 * s, w - 0.05); B['farm' + S].rotation.set(0.05 * s, 0, 0.22 + m * 0.25 * Math.max(0, Math.cos(ap - 0.75) * s)); B['hand' + S].rotation.set(-0.05 * s, 0, 0.05); folkHand(B, S, 0.32);
      if (F.clerk) { B['uarm' + S].rotation.set(-0.10 * s, 0.15 * s, 0.34); B['farm' + S].rotation.set(0.12 * s, 0, 0.92); folkHand(B, S, 0.12); } if (F.in) { B['uarm' + S].rotation.set(-0.12 * s, 0, 0.60); B['farm' + S].rotation.set(0.35 * s, 0, 0.90); }
    }
  }
  if (ges > 0.02 && up < 0.1 && duck < 0.1) { B.uarmR.rotation.z = lerp(B.uarmR.rotation.z, 0.30, ges); B.farmR.rotation.z = lerp(B.farmR.rotation.z, 1.35 + 0.18 * Math.sin(T * 4.4), ges); B.farmR.rotation.x = lerp(B.farmR.rotation.x, 0.35 + 0.2 * Math.sin(T * 3.1), ges); folkHand(B, 'R', 0.18); }
  const hu = Math.max(up, duck); if (hu > 0.01) for (const [S, s] of SIDES) { // hands up, or over the head
    const a = up >= duck, U = B['uarm' + S].rotation, L = B['farm' + S].rotation; U.z = lerp(U.z, a ? 0.25 : 1.7, hu); U.x = lerp(U.x, (a ? -1.35 : -0.45) * s, hu); L.z = lerp(L.z, a ? 0.3 : 2.1, hu); L.x = lerp(L.x, a ? -1.45 * s : 0, hu); folkHand(B, S, 0.08);
  }
  B.neck.rotation.set(0, F.hy * 0.4, F.hp * 0.35 + 0.02 - 0.2 * duck); B.head.rotation.set(0, F.hy * 0.5, F.hp * 0.5 + talk * 0.05 * Math.sin(T * 5.2) - 0.2 * duck); F.g.updateMatrixWorld(true); if (F.sit) return;
  for (let k = 0; k < 2; k++) {
    const [S, s] = SIDES[k], L = F.feet[k], p = (F.ph + (s > 0 ? 0.5 : 0)) % 1, w = 0.105 + duck * 0.05, fo = 0.02 + duck * 0.16 * s, hx = F.x + rx * w * s + f.x * fo, hz = F.z + rz * w * s + f.z * fo; let pitch = 0, lift = 0;
    if (!L.p || Math.hypot(L.p.x - hx, L.p.z - hz) > 1.2) { L.p = new V3(hx, F.y, hz); L.a = L.p.clone(); L.f = L.p.clone(); L.d = true; L.yaw = F.yaw; }
    if (step && p < duty) { L.n = true; if (!L.d) { L.d = true; L.p.copy(L.f); L.p.y = groundAt(L.p.x, L.p.z, F.y + 0.2); } L.f.copy(L.p); pitch = track1(GAIT.walk.pitchSt, p / duty) * DEG * lerp(0.25, 1, kk) * m; }
    else if (step) {
      if (L.d) { L.d = false; L.a.copy(L.f); L.y0 = L.yaw; } const u = (p - duty) / (1 - duty), e = u * u * (3 - 2 * u), W = walkSwing(u, reach, LEG.hip, m), l0 = { ...footRoll(W.pitch, FROLL) }, ax = (W.x - l0.x) * sc, bx = -0.6 * reach, lx = F.x + rx * w * s + f.x * ax, lz = F.z + rz * w * s + f.z * ax; if (L.n !== false) { L.n = false; L.ox = L.f.x - F.x - rx * w * s - f.x * bx; L.oz = L.f.z - F.z - rz * w * s - f.z * bx; }
      L.f.set(lx + L.ox * (1 - e), lerp(L.a.y, groundAt(lx, lz, F.y + 0.2), e), lz + L.oz * (1 - e)); L.yaw = L.y0 + angDiff(F.yaw, L.y0) * e; lift = (W.y - 0.09 - l0.y) * sc; pitch = W.pitch;
    } else { const q = damp(8, dt); L.f.x += (hx - L.f.x) * q; L.f.z += (hz - L.f.z) * q; L.f.y = groundAt(L.f.x, L.f.z, F.y + 0.2); L.p.copy(L.f); L.yaw += angDiff(F.yaw, L.yaw) * q; }
    const ff = fwd(L.yaw), ro = footRoll(pitch, FROLL), tg = new V3(L.f.x + ff.x * ro.x, L.f.y + 0.09 * sc + lift + ro.y, L.f.z + ff.z * ro.x); ik2(B['thigh' + S], B['shin' + S], B['foot' + S], tg, new V3(F.x + f.x * 0.9 + rx * 0.13 * s, F.y + 0.6, F.z + f.z * 0.9 + rz * 0.13 * s));
    _q1.setFromEuler(_e1.set(0, L.yaw - 0.13 * s, pitch, 'YZX')); setWorldQuat(B['foot' + S], _q2.copy(_q1)); B['toe' + S].rotation.z = clamp(-pitch, 0, 0.9) * (L.d ? 0.95 : 0.25);
  }
}

/* ---------------- what they do ---------------- */
function scareFolk(p, r) { for (const F of FOLK.list) if (!F.dead && Math.hypot(F.x - p.x, F.z - p.z) < r) F.scare = Math.max(F.scare, 4 + Math.random() * 3); }
const _fp = { x: 0, z: 0 };
function updateFolk(dt, t) {
  if (!FOLK.list.length) return; const c = camera.position, far = townDist(c.x, c.z) > 320, cf = fwd(CAM.yaw); if (GUN.shots !== FOLK.shots) { FOLK.shots = GUN.shots; scareFolk(CW.pos, 48); }
  const aim = GUN.aimW > 0.5 ? new V3(0, 0, -1).applyQuaternion(camera.quaternion) : null;
  for (const F of FOLK.list) {
    const d = Math.hypot(F.x - c.x, F.z - c.z), vis = !far && d < 190, dx = CW.pos.x - F.x, dz = CW.pos.z - F.z, pd = Math.hypot(dx, dz), facing = Math.atan2(-dz, dx); F.g.visible = vis; F.near = d < 45; if (far) continue;
    if (F.dead) { F.deadT += dt; F.m.castShadow = d < 70; if (vis && F.rag && !F.rag.done) updateRagdoll(F, dt, t); continue; }
    F.scare = Math.max(0, F.scare - dt); F.talk = Math.max(0, F.talk - dt); F.fleeT = Math.max(0, F.fleeT - dt);
    let aimed = false; if (aim && d < 16) { const vx = F.x - c.x, vy = F.y + 1.2 - c.y, vz = F.z - c.z, l = Math.hypot(vx, vy, vz); aimed = (vx * aim.x + vy * aim.y + vz * aim.z) / l > Math.cos(Math.atan2(0.75, l)); } // a gun pointed at somebody
    F.up += ((aimed ? 1 : 0) - F.up) * damp(aimed ? 9 : 4, dt); F.duck += (((F.scare > 0 && !aimed && F.fleeT <= 0) ? 1 : 0) - F.duck) * damp(7, dt);
    let want = F.home, tv = 0;
    if (F.fleeT > 0 && F.way) { const ax = F.x - CW.pos.x, az = F.z - CW.pos.z; want = Math.atan2(-az, ax); tv = 2.6; if (Math.hypot(F.x - F.start.x, F.z - F.start.z) > 26) F.fleeT = 0; } // runs away after a hit
    else if (F.way) {
      const w = F.way[F.i], wx = w.x - F.x, wz = w.z - F.z; want = F.yaw;
      if (F.talk > 0 && pd < 4) want = facing; else if (Math.hypot(wx, wz) < 0.35) { if ((F.wait -= dt) < 0) { F.i = (F.i + 1) % F.way.length; F.wait = F.way[F.i].w; } }
      else { want = Math.atan2(-wz, wx); const f = fwd(F.yaw); if (Math.abs(angDiff(want, F.yaw)) < 0.7 && F.scare <= 0 && F.up < 0.2 && !(pd < 1.3 && dx * f.x + dz * f.z > 0.2)) tv = 1.25; }
    } else if (F.at && F.talk > 0 && pd < 4) want = facing; else if (F.clerk && pd < 4) want = F.home + clamp(angDiff(facing, F.home), -0.6, 0.6);
    const dy = angDiff(want, F.yaw); F.yawV = lerp(F.yawV, Math.abs(dy) < 0.03 ? 0 : clamp(dy * 4, -2.4, 2.4), damp(10, dt)); F.yaw += F.yawV * dt; F.v += clamp(tv - F.v, -3 * dt, (F.fleeT > 0 ? 3.2 : 1.6) * dt);
    if (F.way) { const f = fwd(F.yaw); _fp.x = F.x + f.x * F.v * dt; _fp.z = F.z + f.z * F.v * dt; FOLK.self = F; collide(_fp, 0.26, F.y); FOLK.self = null; F.x = _fp.x; F.z = _fp.z; F.y += (groundAt(F.x, F.z, F.y + 0.3) - F.y) * damp(16, dt); }
    F.lag = (F.lag || 0) + dt; if (vis && (d < 60 || F.lag > 0.06) && (d < 8 || (F.x - c.x) * cf.x + (F.z - c.z) * cf.z > 0)) { poseFolk(F, Math.min(F.lag, 0.1), t); F.lag = 0; } F.m.castShadow = d < 55;
  }
}
function folkCollide(p, r, feet, head) {
  if (!FOLK.list.length || townDist(p.x, p.z) > 70) return false; let hit = false;
  for (const F of FOLK.list) { if (F.dead || F === FOLK.self || feet > F.y + 1.6 || feet + head < F.y) continue; const dx = p.x - F.x, dz = p.z - F.z, d = Math.hypot(dx, dz), m = r + 0.25; if (d < m && d > 1e-5) { p.x += dx / d * (m - d); p.z += dz / d * (m - d); hit = true; } } return hit;
}
function folkUse(act) { // a word with whoever stands in front of him
  if (CW.mode !== 'foot' || !TOWN.near || GAME.carry) return ''; let best = null, bd = 2.1; const f = fwd(CW.yaw);
  for (const F of FOLK.list) { if (F.dead) continue; const dx = F.x - CW.pos.x, dz = F.z - CW.pos.z, d = Math.hypot(dx, dz); if (d < bd && Math.abs(F.y - CW.y) < 0.8 && (dx * f.x + dz * f.z) / Math.max(d, 0.01) > 0.2) { bd = d; best = F; } }
  if (!best) return ''; if (act) { best.talk = 5; const q = questTalk(best), line = q ? q.line : best.lines[best.n++ % best.lines.length]; toast(best.name + ': „' + line + '”'); speak(best, line); } return 'porozmawiaj: ' + best.name;
}

/* ---------------- shot townsfolk: rays against the body, wounds, death and a small ragdoll ---------------- */
const REST_OF = Object.fromEntries(COW_BONES.map(d => [d[0], d[2]]));
const RAG_P = [ // bone joint, radius, mass
  ['pelvis', 0, 0.97, 0, 'hips', 0.125, 1.4], ['spine', 0, 1.12, 0, 'spine', 0.115, 1.2], ['chest', 0, 1.30, 0, 'chest', 0.135, 1.6],
  ['neck', -0.012, 1.50, 0, 'neck', 0.060, 0.5], ['head', 0, 1.70, 0, 'head', 0.130, 1.0],
  ['shL', -0.012, 1.425, -0.182, 'uarmL', 0.062, 0.5], ['elL', -0.012, 1.15, -0.262, 'farmL', 0.050, 0.4], ['wrL', 0.02, 0.905, -0.318, 'handL', 0.048, 0.35],
  ['shR', -0.012, 1.425, 0.182, 'uarmR', 0.062, 0.5], ['elR', -0.012, 1.15, 0.262, 'farmR', 0.050, 0.4], ['wrR', 0.02, 0.905, 0.318, 'handR', 0.048, 0.35],
  ['hipL', 0, 0.94, -0.095, 'thighL', 0.085, 0.9], ['knL', 0.02, 0.51, -0.105, 'shinL', 0.065, 0.7], ['anL', 0, 0.09, -0.11, 'footL', 0.052, 0.4], ['toL', 0.115, 0.03, -0.114, 'toeL', 0.042, 0.3],
  ['hipR', 0, 0.94, 0.095, 'thighR', 0.085, 0.9], ['knR', 0.02, 0.51, 0.105, 'shinR', 0.065, 0.7], ['anR', 0, 0.09, 0.11, 'footR', 0.052, 0.4], ['toR', 0.115, 0.03, 0.114, 'toeR', 0.042, 0.3],
];
const RAG_I = Object.fromEntries(RAG_P.map((d, i) => [d[0], i])), RAG_RP = RAG_P.map(d => new V3(d[1], d[2], d[3]));
// [a, b, stiffness] keeps the distance; [a, b, 0, fraction] keeps it at least that long (elbows and knees do not fold flat)
const RAG_C = [
  ['pelvis', 'spine', 1], ['spine', 'chest', 1], ['chest', 'neck', 1], ['neck', 'head', 1], ['pelvis', 'chest', 0.55], ['spine', 'neck', 0.55],
  ['chest', 'shL', 1], ['chest', 'shR', 1], ['shL', 'shR', 0.7], ['shL', 'elL', 1], ['elL', 'wrL', 1], ['shR', 'elR', 1], ['elR', 'wrR', 1], ['shL', 'wrL', 0, 0.62], ['shR', 'wrR', 0, 0.62],
  ['pelvis', 'hipL', 1], ['pelvis', 'hipR', 1], ['hipL', 'hipR', 0.7], ['hipL', 'knL', 1], ['knL', 'anL', 1], ['anL', 'toL', 1], ['hipR', 'knR', 1], ['knR', 'anR', 1], ['anR', 'toR', 1], ['hipL', 'anL', 0, 0.58], ['hipR', 'anR', 0, 0.58],
];
const _r1 = new V3(), _r2 = new V3(), _r3 = new V3(), _r4 = new V3(), _r5 = new V3(), _r6 = new V3(), _rv0 = new V3(), _rv1 = new V3(), _rz = new V3();
const _rq1 = new Q4(), _rq2 = new Q4(), _rq3 = new Q4(), _rid = new Q4();
const _fa = new V3(), _fb = new V3(), _fc = new V3(), _fe = new V3();
function ragQ(out, a, b, pa, pb) { // rotation taking the rest direction a -> b onto the current one
  _rv0.subVectors(RAG_RP[b], RAG_RP[a]).normalize(); _rv1.set(pb.x - pa.x, pb.y - pa.y, pb.z - pa.z); if (_rv1.lengthSq() < 1e-10) _rv1.set(0, 1, 0); else _rv1.normalize(); return out.setFromUnitVectors(_rv0, _rv1);
}
function traceFolk(o, d, best) { // capsules along the limbs and trunk, a ball for the head
  for (const F of FOLK.list) {
    if (F.dead || !F.g.visible) continue; const s = F.scale; _fa.set(F.x - o.x, F.y + 0.95 * s - o.y, F.z - o.z); const tc = _fa.dot(d); if (tc < -1.3 || tc > best.t + 1.3 || _fa.lengthSq() - tc * tc > 1.69) continue;
    const B = F.B, W = (n, out) => B[n].getWorldPosition(out);
    const cap = (a, b, r, zone) => {
      const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, wx = o.x - a.x, wy = o.y - a.y, wz = o.z - a.z, aa = ux * ux + uy * uy + uz * uz, bb = ux * d.x + uy * d.y + uz * d.z, c = ux * wx + uy * wy + uz * wz, e = d.x * wx + d.y * wy + d.z * wz, D = aa - bb * bb;
      let v = D > 1e-9 ? clamp((c - bb * e) / D, 0, 1) : 0; const t = v * bb - e; if (t < 0) return;
      _fe.set(a.x + ux * v - o.x - d.x * t, a.y + uy * v - o.y - d.y * t, a.z + uz * v - o.z - d.z * t); const q = _fe.length(); if (q > r) return;
      const tt = Math.max(0, t - Math.sqrt(r * r - q * q)); if (tt < best.t) best = { t: tt, hit: true, mat: 'folk', folk: F, zone, n: d.clone().negate() };
    };
    W('hips', _fa); W('chest', _fb); cap(_fa, _fb, 0.16 * s, 'body'); W('neck', _fa); cap(_fb, _fa, 0.07 * s, 'body');
    B.head.localToWorld(_fa.set(0.005, 0.09, 0)); _fc.subVectors(_fa, o); const t0 = _fc.dot(d);
    if (t0 > -0.2) { const q2 = _fc.lengthSq() - t0 * t0, r = 0.135 * s; if (q2 < r * r) { const t = Math.max(0, t0 - Math.sqrt(r * r - q2)); if (t < best.t) best = { t, hit: true, mat: 'folk', folk: F, zone: 'head', n: d.clone().negate() }; } }
    for (const S of ['L', 'R']) { W('uarm' + S, _fa); W('farm' + S, _fb); cap(_fa, _fb, 0.062 * s, 'limb'); W('hand' + S, _fa); cap(_fb, _fa, 0.052 * s, 'limb'); }
    for (const S of ['L', 'R']) { W('thigh' + S, _fa); W('shin' + S, _fb); cap(_fa, _fb, 0.085 * s, 'limb'); W('foot' + S, _fa); cap(_fb, _fa, 0.068 * s, 'limb'); W('toe' + S, _fb); cap(_fa, _fb, 0.05 * s, 'limb'); }
  }
  return best;
}
function hitFolk(h, d, dmg = 1, few = false) {
  const F = h.folk, p = h.p; if (!F || F.dead) return;
  bloodSpray(p, d, (few ? 0.4 : 0.95) * Math.max(0.6, dmg));
  for (let i = 0; i < (few ? 1 : 3); i++) puff(p.x, p.y, p.z, -d.x * Math.random() * 1.2 + rnd(0.6), Math.random() * 0.8, -d.z * Math.random() * 1.2 + rnd(0.6), { T: 0.6, s0: 0.03, s1: 0.22, c: [0.36, 0.30, 0.24], a: 0.3, drag: 3 });
  if (!few) { thudSound(p, 0, 0.8); hitMark(); }
  F.health -= dmg * (h.zone === 'head' ? 3 : h.zone === 'limb' ? 0.55 : 1);
  if (F.health <= 0) { killFolk(F, d, p, dmg); return; }
  F.scare = 8; F.fleeT = F.way ? 6 + Math.random() * 3 : 0; F.talk = 0; F.up = 0; F.yawV += rnd(0.8);
}
function killFolk(F, d, p, dmg = 1) {
  if (F.dead) return; F.dead = true; F.deadT = 0; F.health = 0; F.talk = 0; F.scare = F.up = F.duck = F.fleeT = 0;
  const fvx = Math.cos(F.yaw) * F.v, fvz = -Math.sin(F.yaw) * F.v; F.v = F.yawV = 0; if (SPEECH.who === F) hush();
  ragStart(F, p.x, p.y, p.z, d, dmg, fvx, fvz);
  for (const O of FOLK.list) if (O !== F && !O.dead && Math.hypot(O.x - F.x, O.z - F.z) < 16) { O.scare = Math.max(O.scare, 6); if (O.way) O.fleeT = Math.max(O.fleeT, 4 + Math.random() * 2); }
}
function ragStart(F, hx, hy, hz, d, dmg, fvx, fvz) {
  const s = F.scale, B = F.B, R = { p: [], c: [], wp: {}, wq: {}, t: 0, calm: 0, done: false, pool: null }; F.g.updateMatrixWorld(true);
  for (const d0 of RAG_P) { // every joint where it is right now, in the pose he was hit in
    const rb = REST_OF[d0[4]]; _r1.set(d0[1] - rb[0], d0[2] - rb[1], d0[3] - rb[2]).applyMatrix4(B[d0[4]].matrixWorld);
    R.p.push({ x: _r1.x, y: _r1.y, z: _r1.z, ox: _r1.x, oy: _r1.y, oz: _r1.z, vx: fvx, vy: 0, vz: fvz, gy: 0, ct: false, im: 1 / d0[6], r: d0[5] * s });
  }
  for (const c of RAG_C) { const a = RAG_I[c[0]], b = RAG_I[c[1]], len = RAG_RP[a].distanceTo(RAG_RP[b]) * s; R.c.push({ a, b, k: c[2] || 1, min: !c[2], len: c[3] ? len * c[3] : len }); }
  const kick = 2.4 + dmg * 1.5;
  for (const q of R.p) { const w = Math.max(0, 1 - Math.hypot(q.x - hx, q.y - hy, q.z - hz) / 0.85); q.vx += d.x * kick * w; q.vy += d.y * kick * w + 0.5 * w; q.vz += d.z * kick * w; }
  F.rag = R; F.m.frustumCulled = false; F.g.position.set(0, 0, 0); F.g.rotation.set(0, 0, 0); resetPose(F.bones); ragPose(F); // the bones live in world space now, so no culling from the old group bounds
}
function ragPose(F) { // drive the skeleton from the particles: every joint in world space, converted back to local
  const R = F.rag, p = R.p, s = F.scale, B = F.B, wp = R.wp, wq = R.wq, I = RAG_I;
  const put = (name, parent, o, quat) => {
    const b = B[name]; (wp[name] || (wp[name] = new V3())).set(o.x, o.y, o.z); (wq[name] || (wq[name] = new Q4())).copy(quat);
    const pq = parent ? wq[parent] : _rid, pp = parent ? wp[parent] : _rz;
    _rq1.copy(pq).invert(); b.quaternion.copy(_rq1).multiply(quat); _r6.set(o.x, o.y, o.z).sub(pp).applyQuaternion(_rq1).divideScalar(s); b.position.copy(_r6);
  };
  ragQ(_rq3, I.pelvis, I.spine, p[0], p[1]); put('hips', null, p[0], _rq3);
  ragQ(_rq3, I.spine, I.chest, p[1], p[2]); put('spine', 'hips', p[1], _rq3);
  ragQ(_rq3, I.chest, I.neck, p[2], p[3]); put('chest', 'spine', p[2], _rq3);
  ragQ(_rq3, I.neck, I.head, p[3], p[4]); put('neck', 'chest', p[3], _rq3);
  for (const S of ['L', 'R']) { // collarbones stay rigid with the chest
    const rc = REST_OF['clav' + S], r0 = REST_OF.chest; (wp['clav' + S] || (wp['clav' + S] = new V3())).set(rc[0] - r0[0], rc[1] - r0[1], rc[2] - r0[2]).applyQuaternion(wq.chest).multiplyScalar(s).add(wp.chest); (wq['clav' + S] || (wq['clav' + S] = new Q4())).copy(wq.chest);
  }
  const rh = REST_OF.head, rn = REST_OF.neck; _r3.set(rh[0] - rn[0], rh[1] - rn[1], rh[2] - rn[2]).applyQuaternion(wq.neck).multiplyScalar(s).add(wp.neck); // where the head bone sits
  _rv0.set(RAG_RP[I.head].x - rh[0], RAG_RP[I.head].y - rh[1], RAG_RP[I.head].z - rh[2]).normalize(); _r4.set(p[4].x - _r3.x, p[4].y - _r3.y, p[4].z - _r3.z);
  if (_r4.lengthSq() < 1e-10) _r4.set(0, 1, 0); else _r4.normalize(); _rq2.setFromUnitVectors(_rv0, _r4); put('head', 'neck', _r3, _rq2);
  for (const S of ['L', 'R']) {
    ragQ(_rq3, I['sh' + S], I['el' + S], p[I['sh' + S]], p[I['el' + S]]); put('uarm' + S, 'clav' + S, p[I['sh' + S]], _rq3);
    ragQ(_rq3, I['el' + S], I['wr' + S], p[I['el' + S]], p[I['wr' + S]]); put('farm' + S, 'uarm' + S, p[I['el' + S]], _rq3); put('hand' + S, 'farm' + S, p[I['wr' + S]], _rq3);
    ragQ(_rq3, I['hip' + S], I['kn' + S], p[I['hip' + S]], p[I['kn' + S]]); put('thigh' + S, 'hips', p[I['hip' + S]], _rq3);
    ragQ(_rq3, I['kn' + S], I['an' + S], p[I['kn' + S]], p[I['an' + S]]); put('shin' + S, 'thigh' + S, p[I['kn' + S]], _rq3);
    ragQ(_rq3, I['an' + S], I['to' + S], p[I['an' + S]], p[I['to' + S]]); put('foot' + S, 'shin' + S, p[I['an' + S]], _rq3);
  }
  folkHand(B, 'L', 0.35); folkHand(B, 'R', 0.35); F.g.updateMatrixWorld(true);
}
function updateRagdoll(F, dt, t) {
  const R = F.rag, p = R.p, s = F.scale, total = Math.min(dt, 0.045), n = clamp(Math.ceil(total / 0.011), 1, 4), h = total / n; let maxV = 0;
  for (let k = 0; k < n; k++) {
    for (const q of p) { q.ox = q.x; q.oy = q.y; q.oz = q.z; q.vy -= GRAV * h; q.x += q.vx * h; q.y += q.vy * h; q.z += q.vz * h; q.ct = false; }
    for (const q of p) q.gy = groundAt(q.x, q.z, q.y + 0.4) + q.r * 0.82;
    for (let it = 0; it < 7; it++) {
      for (const c of R.c) {
        const a = p[c.a], b = p[c.b], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < 1e-10) continue; const d = Math.sqrt(d2);
        if (c.min) { if (d >= c.len) continue; const f = (c.len - d) / d * 0.5; a.x -= dx * f; a.y -= dy * f; a.z -= dz * f; b.x += dx * f; b.y += dy * f; b.z += dz * f; continue; }
        const f = (d - c.len) / d * c.k, wa = a.im / (a.im + b.im), wb = 1 - wa;
        a.x += dx * f * wa; a.y += dy * f * wa; a.z += dz * f * wa; b.x -= dx * f * wb; b.y -= dy * f * wb; b.z -= dz * f * wb;
      }
      const A = p[0], C = p[2], tx = C.x - A.x, ty = C.y - A.y, tz = C.z - A.z, tl = tx * tx + ty * ty + tz * tz || 1e-9; // arms do not sink into the chest
      for (const i of [5, 6, 7, 8, 9, 10]) {
        const q = p[i], u = clamp(((q.x - A.x) * tx + (q.y - A.y) * ty + (q.z - A.z) * tz) / tl, 0, 1); _r1.set(A.x + tx * u - q.x, A.y + ty * u - q.y, A.z + tz * u - q.z); const dd = _r1.length(), min = 0.125 * s + q.r * 0.7;
        if (dd < min) { if (dd < 1e-5) _r1.set(0, 0, 1); else _r1.divideScalar(dd); const push = (min - dd) * 0.75; q.x -= _r1.x * push; q.y -= _r1.y * push; q.z -= _r1.z * push; }
      }
      for (const q of p) if (q.y < q.gy) { q.y = q.gy; q.ct = true; }
    }
    FOLK.self = F; // walls, trees, furniture: the heavier parts only
    for (const i of [0, 2, 4]) { const q = p[i]; _r2.set(q.x, q.y, q.z); if (collide(_r2, q.r * 0.85, q.y - 0.12, q.r * 2 + 0.2)) { q.x = _r2.x; q.z = _r2.z; } }
    FOLK.self = null;
    for (const q of p) {
      q.vx = (q.x - q.ox) / h * 0.997; q.vy = (q.y - q.oy) / h * 0.997; q.vz = (q.z - q.oz) / h * 0.997;
      if (q.ct) { const fr = Math.max(0, 1 - 13 * h); q.vx *= fr; q.vz *= fr; if (q.vy < 0) q.vy = 0; }
      const sp = Math.hypot(q.vx, q.vy, q.vz); if (sp > maxV) maxV = sp;
    }
  }
  R.t += total; ragPose(F);
  if (!R.pool && R.t > 0.75) { const c = p[0]; R.pool = stain(c.x + rnd(0.08), c.z + rnd(0.08), 0.055 * s, (0.28 + Math.random() * 0.12) * s) || { done: true }; }
  else if (R.pool && R.pool.p && R.pool.s < R.pool.T * 0.99) { R.pool.s += (R.pool.T - R.pool.s) * damp(0.16, total); drawStain(R.pool); }
  if (R.t > 1.4 && maxV < 0.16) R.calm += total; else R.calm = 0;
  if (R.calm > 0.7 || R.t > 14) R.done = true;
}
function folkReviveAll() { // everybody back on their feet after a new game or loading a save
  for (const F of FOLK.list) {
    F.health = 1; F.fleeT = 0; if (!F.dead) continue;
    F.dead = false; F.deadT = 0; F.rag = null; F.talk = 0; F.scare = F.up = F.duck = F.v = F.yawV = 0;
    F.x = F.start.x; F.z = F.start.z; F.y = F.start.y; F.yaw = F.start.yaw; F.home = F.start.home; F.i = 0; F.wait = 2 + Math.random() * 5; F.feet = [{}, {}]; F.lag = 0;
    F.g.position.set(F.x, F.y, F.z); F.g.rotation.set(0, F.yaw, 0); F.g.scale.setScalar(F.scale); F.m.frustumCulled = true; resetPose(F.bones); F.g.updateMatrixWorld(true);
  }
}
