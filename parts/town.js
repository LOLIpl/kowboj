/* =====================================================================
   The village of Suchy Potok on the main road: buildings and props modelled in Blender
   (blender/skrypty/wioska.py -> assets/models/w_*.bin), their light baked into the corners.
   Building frame: +x = front (towards the street), +y = up, +z = right, floor at y = 0.
   ===================================================================== */
const TOWN = { x: TOWN_AT.x, z: TOWN_AT.z, i0: 121, R: 62, models: {}, list: [], rooms: [], wings: [], near: false, glow: { value: 1 }, name: 'Suchy Potok' };
SITE.town = { x: TOWN.x, z: TOWN.z, r: 56, yaw: 0 }; SITES.push(SITE.town);
const townDist = (x, z) => Math.hypot(x - TOWN.x, z - TOWN.z);
/* a point of the street: s metres along the road from the middle, d metres to the right of it; a = the road's direction there */
const ST = { x: 0, z: 0, a: 0 };
function street(s, d = 0) {
  const u = clamp(TOWN.i0 + s / 3, 1, TRAIL.length - 3), i = Math.floor(u), f = u - i, p = k => TRAIL[clamp(k, 0, TRAIL.length - 1)], x = lerp(p(i)[0], p(i + 1)[0], f), z = lerp(p(i)[1], p(i + 1)[1], f), dx = p(i + 4)[0] - p(i - 3)[0], dz = p(i + 4)[1] - p(i - 3)[1], l = Math.hypot(dx, dz);
  ST.a = Math.atan2(-dz, dx); ST.x = x - dz / l * d; ST.z = z + dx / l * d; return ST;
}
/* model, place along the street, side (-1 north, 1 south), distance of its middle from the road, paint swaps */
const LOTS = [
  { m: 'bron', s: -17, d: -13.4, kind: 'guns' }, { m: 'saloon', s: -1.5, d: -15.0, kind: 'bar' }, { m: 'dom1', s: 13.5, d: -14.2 }, { m: 'kosciol', s: 35, d: -18.5 }, { m: 'dom2', s: -33, d: -16.5, paint: { '#cbb27c': '#b9c2c4', '#a8905c': '#8d9aa0', '#38513c': '#6d2c22' } },
  { m: 'stajnia', s: -27.5, d: 15.5, kind: 'stable' }, { m: 'kupiec', s: -10.5, d: 15.2, kind: 'trade' }, { m: 'bank', s: 6.5, d: 14.0, kind: 'bank' }, { m: 'dom3', s: 20.5, d: 13.2 }, { m: 'dom2', s: 35, d: 15.8 }, { m: 'sklep', s: 48, d: 14.4, kind: 'clothes' }, { m: 'dom1', s: -43.5, d: 14.6, paint: { '#9db0ac': '#c9a08a', '#3f5a58': '#5a3a30', '#7c2d20': '#2f4a5a' } }, { m: 'dom3', s: 22, d: -33, yaw: 0.5 }, { m: 'wieza', s: -43, d: -26, yaw: 0.3 },
];

async function unpackTown() { // reads every w_* model: positions, normals, colours, baked light, colliders
  if (typeof DecompressionStream === 'undefined') return;
  for (const key in BAKED) {
    if (!key.startsWith('w_')) continue; const raw = Uint8Array.from(atob(BAKED[key]), c => c.charCodeAt(0)), b = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const u = new Uint8Array(b), d = new DataView(b), n = d.getUint32(4, true), nT = d.getUint32(8, true), nJ = d.getUint32(12, true), bb = [0, 1, 2, 3, 4, 5].map(i => d.getFloat32(16 + i * 4, true)), meta = JSON.parse(new TextDecoder().decode(u.subarray(40, 40 + nJ))); let at = 40 + nJ;
    const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), inf = new Uint8Array(n * 4), idx = new Uint32Array(nT * 3);
    for (let c = 0; c < 3; c++) { let a = 0; for (let v = 0; v < n; v++) { a = (a + (u[at + v] | u[at + n + v] << 8)) & 0xffff; pos[v * 3 + c] = bb[c] + (bb[c + 3] - bb[c]) * a / 65535; } at += n * 2; }
    for (let c = 0; c < 10; c++) { let a = 0; for (let v = 0; v < n; v++) { a = (a + u[at + v]) & 255; if (c < 3) nor[v * 4 + c] = a - 128; else if (c < 6) col[v * 4 + c - 3] = a; else inf[v * 4 + c - 6] = a; } at += n; }
    { let a = 0; const N = nT * 3; for (let i = 0; i < N; i++) { const z = u[at + i] | u[at + N + i] << 8 | u[at + 2 * N + i] << 16; a += z & 1 ? -(z + 1 >> 1) : z >> 1; idx[i] = a; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('aT', new THREE.BufferAttribute(inf, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const G = meta.glass * 3; g.addGroup(0, nT * 3 - G, 0); if (G) g.addGroup(nT * 3 - G, G, 1); g.computeBoundingSphere(); TOWN.models[key.slice(2)] = { meta, geo: g, bb };
  }
  for (const L of LOTS) { // where everything stands; needed before the light is patched into the shaders
    const M = TOWN.models[L.m]; if (!M) continue; const q = street(L.s, L.d), side = Math.sign(L.d), yaw = q.a + (side > 0 ? Math.PI / 2 : -Math.PI / 2) + (L.yaw || 0), b = M.meta.boxes, R = Math.max(...b.map(k => Math.hypot(Math.max(-k[0], k[1]), Math.max(-k[4], k[5]))), 3) + 0.6;
    const B = { ...L, x: q.x, z: q.z, yaw, c: Math.cos(yaw), s1: Math.sin(yaw), cy: heightAt(q.x, q.z) + 0.35, R, boxes: b, floors: M.meta.floors, panes: M.meta.panes.map(p => ({ b: p, ok: true })), meta: M.meta, M }; for (const p of B.panes) p.town = B; TOWN.list.push(B); if (M.meta.inside) TOWN.rooms.push(B);
  }
}
function townBare(x, z) { if (townDist(x, z) > TOWN.R) return false; for (const B of TOWN.list) { const l = toLot(B, x, z), b = B.M.bb; if (l.x > b[0] + 0.2 && l.x < b[3] + 0.1 && l.z > b[2] - 0.1 && l.z < b[5] + 0.1) return true; } return false; } // nothing grows under a floor
const _tl = { x: 0, z: 0 };
const toLot = (B, x, z) => { const dx = x - B.x, dz = z - B.z; _tl.x = dx * B.c - dz * B.s1; _tl.z = dx * B.s1 + dz * B.c; return _tl; };
const fromLot = (B, x, z) => [B.x + x * B.c + z * B.s1, B.z - x * B.s1 + z * B.c];
const lotOf = kind => TOWN.list.find(B => B.kind === kind);
function roomAt(x, z, y) { if (townDist(x, z) > TOWN.R) return null; for (const B of TOWN.rooms) { const l = toLot(B, x, z), r = B.meta.inside; if (l.x > r[0] && l.x < r[1] && l.z > r[2] && l.z < r[3] && (y === undefined || y < B.cy + r[4])) return B; } return null; }
const indoorsAt = (x, z, m = 0) => inHouse(x, z, m) || !!roomAt(x, z);

/* ---------------- standing, bumping and shooting ---------------- */
function townGround(x, z, y, h) { if (townDist(x, z) > TOWN.R) return h; for (const B of TOWN.list) { const dx = x - B.x, dz = z - B.z; if (dx * dx + dz * dz > B.R * B.R) continue; const l = toLot(B, x, z); for (const f of B.floors) { const t = B.cy + f[4]; if (t > h && y > t - 0.42 && l.x > f[0] && l.x < f[1] && l.z > f[2] && l.z < f[3]) h = t; } } return h; }
function townCollide(p, r, feet, head) { // bit 1: bodies; bit 8: only the horse and the cart (the edge of a boardwalk)
  if (townDist(p.x, p.z) > TOWN.R + 3) return false; let any = false; const mask = head > 2.4 ? 9 : 1;
  for (const B of TOWN.list) {
    const dx = p.x - B.x, dz = p.z - B.z; if (dx * dx + dz * dz > (B.R + r) ** 2) continue; const l = toLot(B, p.x, p.z); let x = l.x, z = l.z, hit = false; const y = feet - B.cy;
    for (let it = 0; it < 2; it++) for (const b of B.boxes) {
      if (!(b[6] & mask) || y > b[3] - 0.12 || y + head < b[2]) continue; const cx = clamp(x, b[0], b[1]), cz = clamp(z, b[4], b[5]), ex = x - cx, ez = z - cz, d = Math.hypot(ex, ez); if (d >= r) continue; hit = true;
      if (d > 1e-5) { x += ex / d * (r - d); z += ez / d * (r - d); } else { const a = [x - b[0], b[1] - x, z - b[4], b[5] - z], k = a.indexOf(Math.min(...a)); if (k === 0) x = b[0] - r; else if (k === 1) x = b[1] + r; else if (k === 2) z = b[4] - r; else z = b[5] + r; }
    }
    if (hit) { const q = fromLot(B, x, z); p.x = q[0]; p.z = q[1]; any = true; }
  }
  return any;
}
function townRay(o, d, max, bullet) { // nearest hit on a building; bullets go through glass, the camera stops at it
  { const ox = o.x - TOWN.x, oz = o.z - TOWN.z, dl = d.x * d.x + d.z * d.z, c2 = ox * ox + oz * oz, R = TOWN.R + 4; if (c2 > R * R) { const t = -(ox * d.x + oz * d.z); if (t < 0 || c2 - t * t / Math.max(1e-9, dl) > R * R || t / Math.max(1e-9, dl) - R > max) return null; } }
  let best = max, res = null; const mask = bullet ? 2 : 6;
  for (const B of TOWN.list) {
    { const ox = o.x - B.x, oz = o.z - B.z, dl = d.x * d.x + d.z * d.z, c2 = ox * ox + oz * oz; if (c2 > B.R * B.R) { const t = -(ox * d.x + oz * d.z); if (t < 0 || c2 - t * t / Math.max(1e-9, dl) > B.R * B.R) continue; } }
    const l = toLot(B, o.x, o.z), O = [l.x, o.y - B.cy, l.z], V = [d.x * B.c - d.z * B.s1, d.y, d.x * B.s1 + d.z * B.c], world = n => new V3(n[0] * B.c + n[2] * B.s1, n[1], -n[0] * B.s1 + n[2] * B.c);
    const hitBox = b => { let t0 = -1e9, t1 = 1e9, ax = 0; for (let i = 0; i < 3; i++) { const lo = b[i * 2], hi = b[i * 2 + 1]; if (Math.abs(V[i]) < 1e-9) { if (O[i] < lo || O[i] > hi) return -1; continue; } let a = (lo - O[i]) / V[i], c = (hi - O[i]) / V[i]; if (a > c) [a, c] = [c, a]; if (a > t0) { t0 = a; ax = i; } t1 = Math.min(t1, c); } if (t0 > t1 || t0 < 1e-4) return -1; hitBox.ax = ax; return t0; };
    for (const b of B.boxes) { if (!(b[6] & mask)) continue; const t = hitBox(b); if (t < 0 || t >= best) continue; const n = [0, 0, 0]; n[hitBox.ax] = -Math.sign(V[hitBox.ax]); best = t; res = { t, n: world(n), mat: b[7] }; }
    if (bullet) for (const p of B.panes) { if (!p.ok) continue; const t = hitBox(p.b); if (t < 0 || t >= best) continue; const n = [0, 0, 0]; n[hitBox.ax] = -Math.sign(V[hitBox.ax]); best = t; res = { t, n: world(n), mat: 'pane', pane: p }; }
  }
  return res;
}
function breakTownPane(p, d) { // the glass is four corners of the building's mesh: they fold into one point
  const B = p.town, P = B.mesh.geometry.attributes.position, b = p.b; p.ok = false; p.save = P.array.slice(b[6] * 3, b[6] * 3 + 12); for (let i = 1; i < 4; i++) P.setXYZ(b[6] + i, P.getX(b[6]), P.getY(b[6]), P.getZ(b[6])); P.needsUpdate = true; p.back = 90;
  const c = fromLot(B, (b[0] + b[1]) / 2, (b[4] + b[5]) / 2), q = new V3(c[0], B.cy + (b[2] + b[3]) / 2, c[1]); for (let i = 0; i < 8; i++) chips(_v1.copy(q).add(_v2.set(rnd(0.35), rnd(0.4), rnd(0.35))), d, 7, '#c4d6d4', 0.06, 2.4); glassSound(q); scareFolk(q, 25);
}

/* ---------------- one material for all of it; the vertex says what it is made of ---------------- */
const TOWN_GLSL = `
float hs(float a) { return fract(sin(a * 127.1 + 3.7) * 43758.5453); }
vec3 wallUV(vec3 P, vec3 N) { return abs(N.y) > 0.8 ? vec3(P.x, P.z, 0.0) : abs(N.x) > abs(N.z) ? vec3(P.z, P.y, 0.0) : vec3(P.x, P.y, 0.0); }
float grainT(vec3 G, float f, out float g2) { vec3 gp = vec3(G.x * 0.06, G.y, G.z) + nz(G, 2.0) * 0.02; g2 = nz(gp, 48.0 * f); return nz(gp, 170.0 * f); }`;
const TOWN_BODY = `
  int tg = int(vT.x + 0.5); float rn = vT.y / 255.0, fw = length(fwidth(P)), near = 1.0 - smoothstep(0.004, 0.030, fw), g2, g; vec3 base = pow(max(vC, vec3(0.0)), vec3(2.2)), N0 = normalize(vN0), U = wallUV(P, N0); float b = fbm3(P, 2.6), low = smoothstep(0.55, -0.35, P.y);
  if (tg >= 1 && tg <= 3) { vec3 G = (tg == 1 ? P : tg == 2 ? P.yxz : P.zyx) + rn * 9.0; g = grainT(G, 1.0, g2); base *= mix(0.86, 1.14, rn); base = mix(base, vec3(dot(base, vec3(0.4))) * vec3(1.12, 1.04, 0.95), 0.35 * b); diffuseColor.rgb = base * mix(0.68, 1.18, g2) * mix(0.82, 1.14, g); gH = g2 * 0.003 + g * 0.0010; gR = (g - 0.5) * 0.12; }
  else if (tg == 0) { // lapped boards under old paint
    float v = P.y / 0.132, row = floor(v), t = v - row, sh = smoothstep(0.0, 0.16, t), h = hs(row + floor(rn * 31.0)); vec3 G = vec3(U.x, P.y, 0.0) + h * 7.0; g = grainT(G, 1.0, g2); float worn = smoothstep(0.60, 0.74, fbm3(vec3(U.x * 0.5, P.y * 2.4, rn * 9.0 + N0.x * 3.0 + N0.z), 2.3) + low * 0.16 + (g2 - 0.5) * 0.22);
    vec3 pt = base * mix(0.90, 1.08, h) * mix(0.90, 1.05, b), wd = vec3(0.255, 0.215, 0.170) * mix(0.6, 1.15, g2); diffuseColor.rgb = mix(pt, wd, worn * 0.75) * mix(1.0, mix(0.42, 1.0, sh), near * 0.9 + 0.1); gH = (-t * 0.013 * near + g2 * 0.0010 * worn + g * 0.0004); gR = worn * 0.12 - 0.12; }
  else if (tg == 4) { g = grainT(P.yxz + rn * 9.0, 1.0, g2); float worn = smoothstep(0.66, 0.78, fbm3(P + rn * 5.0, 5.0) + low * 0.12 + (g2 - 0.5) * 0.2); diffuseColor.rgb = mix(base * mix(0.92, 1.05, b), vec3(0.24, 0.20, 0.155) * mix(0.6, 1.1, g2), worn * 0.65); gH = g2 * 0.0007; gR = -0.22 + worn * 0.2; }
  else if (tg == 5 || tg == 6) { // boards laid side by side: 5 floor and ceiling, 6 upright
    float w = tg == 5 ? 0.145 : 0.118, u = (tg == 5 ? P.z : U.x) / w, id = floor(u), f = u - id, gp = smoothstep(0.0, 0.05, f) * smoothstep(1.0, 0.95, f), h = hs(id + (tg == 6 ? N0.x * 5.0 : 0.0)); vec3 G = (tg == 5 ? P : vec3(P.y, U.x, 0.0)) + h * 11.0; g = grainT(G, 1.0, g2);
    base *= mix(0.80, 1.16, h); diffuseColor.rgb = base * mix(0.70, 1.15, g2) * mix(0.84, 1.12, g) * mix(1.0, mix(0.25, 1.0, gp), near) * (tg == 5 ? mix(0.86, 1.1, b) : mix(0.78, 1.0, 1.0 - low * 0.5)); gH = gp * 0.004 * near + g2 * 0.0018; gR = (g - 0.5) * 0.1 - (tg == 5 ? 0.06 : 0.0); }
  else if (tg == 7) { // shingles
    float sl = max(0.25, length(N0.xz)), u = abs(N0.x) > abs(N0.z) ? P.z : P.x, v = P.y / sl / 0.165, row = floor(v), t = v - row, c = (u + hs(row) * 0.13) / 0.135, id = floor(c), f = c - id, h = hs(id * 3.1 + row * 17.3), gp = smoothstep(0.0, 0.07, f) * smoothstep(1.0, 0.93, f), n7 = 1.0 - smoothstep(0.010, 0.055, fw); g2 = nz(vec3(u, P.y * 0.08, id * 0.3), 70.0);
    diffuseColor.rgb = base * mix(1.0, mix(0.55, 1.35, h), 0.35 + 0.65 * n7) * mix(0.7, 1.15, g2) * mix(0.82, 1.12, b) * mix(1.0, mix(0.35, 1.0, gp) * mix(0.40, 1.0, smoothstep(0.0, 0.13, t + (h - 0.5) * 0.10)), n7); gH = (-t * 0.016 + gp * 0.006 + h * 0.004) * n7; gR = 0.1; }
  else if (tg == 8) { // brick
    float v = U.y / 0.076, row = floor(v), t = v - row, c = (U.x + mod(row, 2.0) * 0.11) / 0.22, id = floor(c), f = c - id, h = hs(id * 5.3 + row * 1.7), m = smoothstep(0.02, 0.08, f) * smoothstep(0.98, 0.92, f) * smoothstep(0.04, 0.16, t) * smoothstep(0.98, 0.86, t), n7 = 1.0 - smoothstep(0.006, 0.035, fw); g2 = nz(P, 60.0);
    diffuseColor.rgb = mix(vec3(0.40, 0.35, 0.28) * mix(0.7, 1.1, g2), base * mix(0.66, 1.30, h) * mix(0.75, 1.2, g2), mix(0.86, m, n7)) * mix(0.84, 1.08, b); gH = (m * 0.005 + g2 * 0.0015) * n7; gR = 0.05; }
  else if (tg == 9) { // dressed stone
    float v = (U.y + 0.07) / 0.31, row = floor(v), t = v - row, c = (U.x + hs(row) * 0.4) / 0.56, id = floor(c), f = c - id, h = hs(id * 3.3 + row * 7.9), m = smoothstep(0.0, 0.035, f) * smoothstep(1.0, 0.965, f) * smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.94, t); g2 = fbm3(P, 22.0); diffuseColor.rgb = base * mix(0.82, 1.14, h) * mix(0.72, 1.18, g2) * mix(1.0, mix(0.5, 1.0, m), near) * mix(0.75, 1.05, b); gH = (m * 0.005 + g2 * 0.007) * near; gR = 0.05; }
  else if (tg == 10) { float st = smoothstep(0.30, 0.34, abs(fract(U.x / 0.13) - 0.5)); g2 = fbm3(P, 14.0); diffuseColor.rgb = base * mix(0.88, 1.06, st * near + 0.5 * (1.0 - near)) * mix(0.88, 1.08, g2) * mix(0.85, 1.08, b); gR = 0.1; }
  else if (tg == 11) { g2 = fbm3(P, 24.0); float ru = smoothstep(0.55, 0.75, fbm3(P + rn, 9.0)); diffuseColor.rgb = mix(base * mix(0.75, 1.2, g2), vec3(0.16, 0.075, 0.035) * mix(0.6, 1.2, g2), ru * 0.6); gM = 0.75 - ru * 0.5; gR = -0.42 + ru * 0.3; gH = g2 * 0.0015; }
  else if (tg == 12) { g2 = fbm3(P, 18.0); diffuseColor.rgb = base * mix(0.65, 1.15, g2); gM = 1.0; gR = -0.62 + g2 * 0.25; }
  else if (tg == 13) { diffuseColor.rgb = base * mix(0.85, 1.1, b); gR = -0.82; }
  else if (tg == 14) { float w1 = sin(U.x * 900.0), w2 = sin(U.y * 900.0); g2 = fbm3(P, 8.0); diffuseColor.rgb = base * mix(0.76, 1.12, g2) * (1.0 + w1 * w2 * 0.08 * near); gR = 0.12; gH = g2 * 0.004; }
  else if (tg == 15) { diffuseColor.rgb = vec3(0.0); gE = base * 9.0; }
  else if (tg == 16) { g2 = fbm3(P, 30.0); diffuseColor.rgb = base * mix(0.82, 1.08, g2); gR = 0.02; }
  else if (tg == 17) { g2 = fbm3(P, 26.0); diffuseColor.rgb = base * mix(0.65, 1.2, g2) * mix(0.8, 1.1, b); gR = -0.12; gH = g2 * 0.003; }
  else if (tg == 18) { float s1 = nz(P * vec3(0.15, 1.0, 1.0) + nz(P, 9.0) * 0.1, 150.0), s2 = nz(P * vec3(1.0, 1.0, 0.15), 110.0); diffuseColor.rgb = base * mix(0.45, 1.45, smoothstep(0.30, 0.70, s1 * 0.6 + s2 * 0.4)) * mix(0.75, 1.1, b); gR = 0.15; gH = (s1 + s2) * 0.010; }
  else if (tg == 19) { g2 = fbm3(P, 9.0); float g3 = nz(P, 40.0), ck = smoothstep(0.035, 0.0, abs(fbm3(P + 7.0, 1.3) - 0.5)) * smoothstep(0.45, 0.7, b); diffuseColor.rgb = base * mix(0.74, 1.14, g2) * mix(0.88, 1.08, g3) * (1.0 - ck * 0.35 * near) * mix(1.0, 0.72, low); gR = 0.15; gH = g2 * 0.018 + g3 * 0.002 - ck * 0.004; }
  else { g2 = fbm3(P, 12.0); float ru = smoothstep(0.52, 0.72, fbm3(P + 3.0, 4.0)); diffuseColor.rgb = mix(base * mix(0.8, 1.12, g2), vec3(0.22, 0.105, 0.05), ru * 0.7); gM = 0.7 - ru * 0.5; gR = -0.35 + ru * 0.35; }`;
function townMaterials() {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0 }); mat.defines = { ...mat.defines, TOWN_BAKED: 1 };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uN3 = { value: N3 }; sh.uniforms.uGlow = TOWN.glow;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC, aT; varying vec3 vRest, vC, vN0; varying vec4 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vC = aC.rgb; vT = aT; vN0 = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest, vC, vN0; varying vec4 vT; uniform float uGlow; ${NOISE_GLSL} ${TOWN_GLSL} float gR = 0.0, gH = 0.0, gM = 0.0; vec3 gE = vec3(0.0);`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 P = vRest; ${TOWN_BODY} }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + gR, 0.05, 1.0);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = gM;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumpN(normal, -vViewPosition, gH);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gE * uGlow;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n{ float sk = max(vT.z, 0.0) / 255.0, lm = max(vT.w, 0.0) / 255.0; sk = pow(sk, 1.45); lm *= lm * 8.0; reflectedLight.indirectDiffuse *= sk; reflectedLight.indirectSpecular *= min(1.0, sk * 1.25 + lm * 0.10); reflectedLight.indirectDiffuse += material.diffuseColor * RECIPROCAL_PI * vec3(3.1, 2.20, 1.35) * lm * uGlow; }`);
  };
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x4a5a58, roughness: 0.04, transparent: true, opacity: 0.18, specularIntensity: 1, side: THREE.DoubleSide, depthWrite: false }); TOWN.mat = [mat, glass]; return TOWN.mat;
}
/* People, guns and the cart inside a shop: the sky reaches them through the front, the lamps from above (the walls carry their light with them) */
function townLightGLSL() {
  if (!TOWN.rooms.length) return ''; const f = v => v.toFixed(3);
  return `
#if defined( RE_IndirectDiffuse ) && defined( USE_FOG ) && !defined( TOWN_BAKED )
{ vec3 wq = cameraPosition + geometryPosition * mat3(viewMatrix); vec2 tq = wq.xz - vec2(${f(TOWN.x)}, ${f(TOWN.z)});
  if (dot(tq, tq) < ${f(TOWN.R * TOWN.R)}) { vec3 wn = geometryNormal * mat3(viewMatrix), q, N, L, irr = vec3(0.0); float d2, sky = -1.0;
  ${TOWN.rooms.map(B => { const r = B.meta.inside; return `q = wq - vec3(${f(B.x)}, ${f(B.cy)}, ${f(B.z)}); q = vec3(q.x * ${f(B.c)} - q.z * ${f(B.s1)}, q.y, q.x * ${f(B.s1)} + q.z * ${f(B.c)});
  if (q.x > ${f(r[0])} && q.x < ${f(r[1])} && q.z > ${f(r[2])} && q.z < ${f(r[3])} && q.y > -0.5 && q.y < ${f(r[4])}) { N = vec3(wn.x * ${f(B.c)} - wn.z * ${f(B.s1)}, wn.y, wn.x * ${f(B.s1)} + wn.z * ${f(B.c)}); sky = 0.11 + (0.08 + 0.42 * max(0.0, N.x * 0.6 + 0.4)) * exp((q.x - ${f(r[1])}) * 0.42);
    ${B.meta.lamps.filter(l => l[0] < r[1]).map(l => `L = vec3(${f(l[0])}, ${f(l[1])}, ${f(l[2])}) - q; d2 = dot(L, L) + 0.25; irr += ${f(l[3])} * (max(dot(N, L) * inversesqrt(d2) * 0.75 + 0.25, 0.0) / d2 + 0.03);`).join(' ')} }`; }).join('\n  ')}
  if (sky >= 0.0) { reflectedLight.indirectDiffuse *= sky; reflectedLight.indirectSpecular *= min(1.0, sky * 1.5); reflectedLight.indirectDiffuse += material.diffuseColor * RECIPROCAL_PI * vec3(3.1, 2.20, 1.35) * irr;
    #ifdef USE_SHEEN
    sheenSpecularIndirect *= sky;
    #endif
  } }
}
#endif`;
}

/* ---------------- putting it up ---------------- */
function paintedGeo(geo, swap) { // the same house in other colours
  const g = geo.clone(), C0 = g.attributes.aC.array, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), S = Object.entries(swap).map(([a, b]) => [hex(a), hex(b)]);
  for (let i = 0; i < C0.length; i += 4) for (const [a, b] of S) { const k = C0[i] / Math.max(1, a[0]); if (Math.abs(C0[i + 1] - a[1] * k) < 4 && Math.abs(C0[i + 2] - a[2] * k) < 4 && k > 0.85 && k < 1.12) { for (let c = 0; c < 3; c++) C0[i + c] = Math.min(255, b[c] * k); break; } } return g;
}
function signText(text, w, h, col) { const m = letters(text, w, h); m.material.color.set(col); m.material.polygonOffsetFactor = -4; return m; }
function townProps() { // [model, street position, side distance, turn relative to the street]
  const L = [], put = (m, s, d, turn = 0, y = 0) => { const q = street(s, d); L.push({ m, x: q.x, z: q.z, yaw: q.a + turn, y }); return q; }, P2 = Math.PI / 2, T = 'wood', top = (q, h) => heightAt(q.x, q.z) + h, seg = (s, d, s1, d1, r, h, rails) => { const a = { ...street(s, d) }, b = { ...street(s1, d1) }; COL.seg(a.x, a.z, b.x, b.z, r, top(a, h), T, rails && rails.map(v => top(a, v))); };
  const rail = (s, d) => { put('belka', s, d, P2); seg(s - 1.5, d, s + 1.5, d, 0.09, 1.0); }, trough = (s, d) => { put('koryto', s, d); seg(s - 0.75, d, s + 0.75, d, 0.32, 0.62); }, round = (m, s, d, r, h, turn) => { const q = put(m, s, d, turn); COL.circle(q.x, q.z, r, top(q, h), T); };
  rail(-5.5, -6.2); rail(2.6, -6.2); trough(-9, -6.2); rail(-20.5, -5.9); rail(-15.6, 6.2); trough(-12, 6.2); rail(10.6, 6.3); rail(-33, 8.2); trough(-23, 8.6); rail(18, 7.2);
  for (const [s, d] of [[-24.5, -6.4], [-11.2, -6.6], [8.5, -6.8], [26, -7], [-18.3, 6.8], [-1.5, 6.8], [14, 6.8], [28, 7], [-38, 6.8], [-38, -7]]) { const q = put('latarnia', s, d, d < 0 ? -P2 : P2); COL.circle(q.x, q.z, 0.12, top(q, 2.5), T); }
  round('beczka', -23.2, -7.6, 0.3, 0.92); round('beczka', -22.5, -7.3, 0.3, 0.92); round('skrzynia', -9.6, -8.2, 0.36, 0.46, 0.3); round('skrzynia', -33.4, 9.4, 0.36, 0.46, 1.2); round('beczka', 1.6, 8.4, 0.3, 0.92); round('worek', -21.6, 9.0, 0.22, 0.5); round('siano', -22.4, 10.6, 0.5, 0.42, 0.4); round('siano', -22.0, 11.6, 0.5, 0.42, 1.1); put('siano', -22.2, 11.1, 0.2, 0.42); round('beczka', 14.4, 9.2, 0.3, 0.92);
  { const q = put('studnia', 24.5, -10.5, 0.4); COL.circle(q.x, q.z, 1.0, top(q, 0.86), 'rock'); COL.circle(q.x, q.z, 0.1, top(q, 2.6), T); } for (const [s, d, t] of [[27.6, -9.6, 2.6], [10.4, 7.4, -P2], [40.5, -9.5, P2]]) { const q = put('lawka', s, d, t); COL.circle(q.x, q.z, 0.4, top(q, 0.46), T); }
  const fence = (s0, d0, s1, d1) => { const n = Math.max(1, Math.round(Math.hypot(s1 - s0, d1 - d0) / 2.4)), along = Math.abs(s1 - s0) > Math.abs(d1 - d0); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; put('plotek', lerp(s0, s1, t), lerp(d0, d1, t), along ? (d0 > 0 ? P2 : -P2) : 0); } seg(s0, d0, s1, d1, 0.06, 0.94); }; // picket fences round the gardens
  fence(8.9, -8.0, 11.8, -8.0); fence(15.2, -8.0, 18.4, -8.0); fence(18.4, -8.0, 18.4, -19); fence(29.6, 8.8, 33.4, 8.8); fence(36.6, 8.8, 40.6, 8.8); fence(29.6, 8.8, 29.6, 20); fence(40.6, 8.8, 40.6, 20); fence(-38.6, -9.4, -34.8, -9.4); fence(-31.2, -9.4, -27.6, -9.4); fence(-38.6, -9.4, -38.6, -21); fence(-48.6, 8.4, -45.4, 8.4); fence(-41.6, 8.4, -38.4, 8.4); fence(-38.4, 8.4, -38.4, 18);
  return L;
}
/* LOD: far away each building is a cheap box and a gable roof in its average colour */
function gableGeo(x0, x1, z0, z1, base, h) {
  const P = [], tri = (a, b, c) => P.push(...a, ...b, ...c), quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); }, w = x1 - x0, d = z1 - z0;
  const A = [x0, base, z0], B = [x1, base, z0], C = [x1, base, z1], D = [x0, base, z1];
  if (w >= d) {
    const zc = (z0 + z1) / 2, R0 = [x0, base + h, zc], R1 = [x1, base + h, zc];
    quad(A, B, R1, R0); quad(D, C, R1, R0); tri(A, D, R0); tri(C, B, R1);
  } else {
    const xc = (x0 + x1) / 2, R0 = [xc, base + h, z0], R1 = [xc, base + h, z1];
    quad(A, D, R1, R0); quad(C, B, R0, R1); tri(B, A, R0); tri(D, C, R1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
function townLodProxy(B) {
  const b = B.M.bb, x0 = b[0], y0 = b[1], z0 = b[2], x1 = b[3], y1 = b[4], z1 = b[5], w = x1 - x0, dp = z1 - z0, H = y1 - y0;
  if (!(w > 0.3 && dp > 0.3 && H > 0.3)) return null;
  const at = B.mesh.geometry.attributes.aC, a = at && at.array; let r = 0, g = 0, bc = 0, n = 0;
  if (a) { const step = Math.max(4, Math.floor(a.length / 4 / 1500)); for (let i = 0; i < a.length; i += step * 4) { r += a[i]; g += a[i + 1]; bc += a[i + 2]; n++; } }
  if (!n) { r = g = bc = 150; n = 1; }
  const col = new THREE.Color().setRGB(Math.pow(r / n / 255, 2.2), Math.pow(g / n / 255, 2.2), Math.pow(bc / n / 255, 2.2));
  const wall = new THREE.MeshStandardMaterial({ color: col, roughness: 0.92, metalness: 0, side: THREE.DoubleSide }), roof = new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.36), roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
  const grp = new THREE.Group(), eave = y0 + H * 0.68, body = new THREE.Mesh(new THREE.BoxGeometry(w, eave - y0, dp), wall); body.position.set((x0 + x1) / 2, (y0 + eave) / 2, (z0 + z1) / 2); grp.add(body);
  grp.add(new THREE.Mesh(gableGeo(x0 - 0.12, x1 + 0.12, z0 - 0.12, z1 + 0.12, eave, Math.max(0.6, y1 - eave + 0.12)), roof));
  return grp;
}
async function buildTown() {
  if (!TOWN.list.length) return; const mats = townMaterials(), up = new V3(0, 1, 0), G = new THREE.Group(); TOWN.group = G; TOWN.props = []; scene.add(G);
  for (const B of TOWN.list) {
    const g = new THREE.Group(), geo = B.paint ? paintedGeo(B.M.geo, B.paint) : B.M.geo, m = B.mesh = new THREE.Mesh(geo, B.meta.glass ? mats : mats[0]); if (geo === B.M.geo && TOWN.list.some(o => o !== B && o.M === B.M)) { m.geometry = geo.clone(); } // windows break one house at a time
    m.castShadow = m.receiveShadow = true; g.add(m); g.position.set(B.x, B.cy, B.z); g.rotation.y = B.yaw; G.add(g); B.g = g;
    const pr = townLodProxy(B); if (pr) { pr.position.set(B.x, B.cy, B.z); pr.rotation.y = B.yaw; pr.visible = false; G.add(pr); B.proxy = pr; }
    for (const s of B.meta.signs) { const t = signText(s.t, s.w, s.h, s.c); t.position.set(...s.p); t.rotation.y = { 'x+': Math.PI / 2, 'x-': -Math.PI / 2, 'z+': 0, 'z-': Math.PI }[s.side]; g.add(t); }
    for (const [id, x, y, z, ry, rx] of B.meta.guns) { const a = id === 'colt' ? makeRevolver() : MAKE[id](); a.position.set(x, y, z); a.rotation.set(rx, ry, 0, 'YXZ'); a.traverse(o => { o.castShadow = false; }); g.add(a); (B.guns = B.guns || []).push(a); }
    if (B.kind === 'bar') for (const s of [1, -1]) { const w = new THREE.Mesh(TOWN.models.wahadlo.geo, mats[0]), p = new THREE.Group(); w.castShadow = w.receiveShadow = true; p.add(w); p.position.set(B.meta.spots.hinge[0], 0, s * B.meta.spots.hinge[1]); p.rotation.y = s < 0 ? Math.PI : 0; g.add(p); TOWN.wings.push({ B, g: p, s, a: 0, w: 0 }); }
    await nextFrame();
  }
  const by = new Map(); for (const p of townProps()) { if (!TOWN.models[p.m]) continue; if (!by.has(p.m)) by.set(p.m, []); by.get(p.m).push(p); }
  for (const [m, l] of by) { const M = TOWN.models[m], im = new THREE.InstancedMesh(M.geo, M.meta.glass ? mats : mats[0], l.length); l.forEach((p, i) => im.setMatrixAt(i, _mx.compose(_v1.set(p.x, heightAt(p.x, p.z) + p.y, p.z), _q1.setFromAxisAngle(up, p.yaw), _v2.set(1, 1, 1)))); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); G.add(im); TOWN.props.push(im); }
  const entry = (s, d) => { const q = street(s, d); return [q.x, q.z]; }; signpost(...entry(-58, 3.4), [['SUCHY POTOK', TOWN.x, TOWN.z], ['CHATA', CABIN.x, CABIN.z]]);
}
function updateTown(dt, t) {
  const c = camera.position, d = townDist(c.x, c.z); if (!TOWN.group) return; TOWN.group.visible = d < 1100; TOWN.near = townDist(CW.pos.x, CW.pos.z) < 85;
  { const lod = Q.townLod ?? 185, showProps = d < lod * 1.35; if (showProps !== TOWN.pv) { TOWN.pv = showProps; for (const im of TOWN.props) im.visible = showProps; }
    for (const B of TOWN.list) { const near = Math.hypot(c.x - B.x, c.z - B.z) < lod; if (near !== B.lod) { B.lod = near; B.g.visible = near; if (B.proxy) B.proxy.visible = !near; } } }
  if (d > 160) return; TOWN.glow.value = 0.94 + 0.06 * wob(t * 5, 3);
  for (const B of TOWN.list) { for (const p of B.panes) if (!p.ok && (p.back -= dt) < 0 && Math.hypot(c.x - B.x, c.z - B.z) > 30) { p.ok = true; const P = B.mesh.geometry.attributes.position; P.array.set(p.save, p.b[6] * 3); P.needsUpdate = true; } if (B.guns) { const v = Math.hypot(c.x - B.x, c.z - B.z) < 32; if (v !== B.gv) { B.gv = v; for (const g of B.guns) g.visible = v; } } }
  for (const W of TOWN.wings) { // swinging doors: pushed by whoever walks through, they swing back and forth afterwards
    const B = W.B; let want = 0; for (const p of doorUsers(B)) { const l = toLot(B, p.x, p.z), dx = l.x - B.meta.spots.hinge[0]; if (Math.abs(l.z) > 0.95 || Math.abs(dx) > 0.85) { if (p.side !== undefined && Math.abs(dx) > 0.85) p.side = undefined; continue; } if (p.side === undefined) p.side = Math.sign(dx) || 1; want = p.side * 1.45 * smoothstep(0.85, 0.30, p.side * dx > 0 ? Math.abs(dx) : Math.abs(dx) * 0.8); }
    const k = want ? 160 : 22, a0 = W.a; W.w += ((want - W.a) * k - W.w * (want ? 18 : 1.5)) * dt; W.a = clamp(W.a + W.w * dt, -1.6, 1.6); W.g.rotation.y = (W.s < 0 ? Math.PI : 0) + W.a * W.s; if (want && Math.abs(a0) < 0.1 && Math.abs(W.a) >= 0.1) creakSound(W.g.getWorldPosition(new V3()), 0.5);
  }
  if (d < 120) { TOWN.smoke = (TOWN.smoke || 0) - dt; if (TOWN.smoke < 0) { TOWN.smoke = 0.55; for (const [B, x, y, z] of TOWN.chim || (TOWN.chim = TOWN.list.filter(B => B.m === 'dom1' || B.m === 'bank').map(B => B.m === 'bank' ? [B, -2.5, 5.7, -2.6] : [B, -1.2, 6.0, 1.2]))) { const q = fromLot(B, x, z); puff(q[0] + rnd(0.1), B.cy + y, q[1] + rnd(0.1), 0.25, 0.8, 0.1, { T: 4.5, s0: 0.22, s1: 1.8, c: [0.50, 0.49, 0.49], a: 0.15, drag: 0.35 }); } } }
}
const _du = { x: 0, z: 0 }; function doorUsers() { _du.x = CW.pos.x; _du.z = CW.pos.z; return [_du, ...FOLK.list.filter(F => F.near)]; }
