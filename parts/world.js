
/* =====================================================================
   The land: height field, trail, water hole, collision
   ===================================================================== */
const WATER = { x: 40, z: -38, R: 17, y: -0.75 };
const CABIN = { x: -30, z: -16, yaw: 0.3 }, CORRAL = { cx: -14, cz: 10, hx: 9, hz: 6 }, RANGE = { x: 7, z: -16 };
const PADS = [{ x: CABIN.x, z: CABIN.z, r0: 7, r1: 15 }, { x: CORRAL.cx, z: CORRAL.cz, r0: 11, r1: 22 }, { x: RANGE.x, z: RANGE.z, r0: 5, r1: 11 }];
function rawHeight(x, z) { // the carved grid plus what is too small for it: tussocks, ruts, gentle hummocks
  const k = landRead(LAND.des || (buildLand(), LAND.des), x, z), n = vnoise(x * 0.011 + 9, 1.4, z * 0.011);
  return landH(x, z) + ((vnoise(x * 0.062, 6.1, z * 0.062) - 0.5) * lerp(0.62, 0.30, k) * (0.35 + n) + (vnoise(x * 0.19, 2.6, z * 0.19) - 0.5) * 0.20) * (1 - 0.88 * townFlat(x, z));
}
function heightAt(x, z) {
  let h = rawHeight(x, z);
  for (const p of PADS) { const dx = x - p.x, dz = z - p.z; if (Math.abs(dx) < p.r1 && Math.abs(dz) < p.r1) { const d = Math.hypot(dx, dz); if (p.h === undefined) { p.h = 0; p.h = rawHeight(p.x, p.z); } h = lerp(p.h, h, smoothstep(p.r0, p.r1, d)); } }
  const wx = x - WATER.x, wz = z - WATER.z;
  if (Math.abs(wx) < 50 && Math.abs(wz) < 50) {
    const an = Math.atan2(wz, wx), R = WATER.R * (1 + 0.14 * Math.sin(an * 2 + 1) + 0.07 * Math.sin(an * 5)), d = Math.hypot(wx, wz) / R;
    if (d < 1) h = WATER.y - 1.5 * Math.pow(1 - d * d, 0.8) + 0.02; else { const b = smoothstep(1, 2.3, d); h = lerp(WATER.y + 0.02 + (d - 1) * 1.6, Math.max(h, lerp(WATER.y + 0.35, h, smoothstep(1.5, 2.25, d))), b); }
  }
  const td = trailDist(x, z); if (td < 8.5) { const n = smoothstep(26, 60, Math.hypot(x, z)); h = lerp(h, TNEAR.h, (1 - smoothstep(1.6, 8.5, td)) * n * 0.92); if (td < 2.6) h -= 0.075 * smoothstep(2.4, 0.7, td) + 0.02 * smoothstep(0.35, 0.1, Math.abs(td - 0.75)); }
  return h;
}
/* man-made floors to stand on: { x, z, hx, hz, yaw, top, step }: reached from at most „step” below */
const FLOORS = [];
function groundAt(x, z, y = 1e9) {
  let h = heightAt(x, z);
  for (const T of FLOORS) { const dx = x - T.x, dz = z - T.z; if (Math.abs(dx) > 5.5 || Math.abs(dz) > 5.5 || y < T.top - T.step || T.top <= h) continue; const c = Math.cos(T.yaw), s = Math.sin(T.yaw); if (Math.abs(dx * c - dz * s) < T.hx && Math.abs(dx * s + dz * c) < T.hz) h = T.top; }
  return townGround(x, z, y, h);
}
function waterDepth(x, z) { const dx = x - WATER.x, dz = z - WATER.z; return dx * dx + dz * dz > 530 ? 0 : Math.max(0, WATER.y - heightAt(x, z)); }
const _n = { x: 0, y: 1, z: 0 };
function normalAt(x, z, e = 0.35) { const a = heightAt(x + e, z) - heightAt(x - e, z), b = heightAt(x, z + e) - heightAt(x, z - e), l = Math.hypot(a, 2 * e, b); return { x: -a / l, y: 2 * e / l, z: -b / l }; }
const TRAIL = [];
{
  const r = mulberry32(5); let x = -24, z = -12, a = 0.33;
  for (let i = 0; i < 360; i++) {
    TRAIL.push([x, z]);
    if (i > 12) a += (r() - 0.5) * 0.2;
    if (Math.hypot(x, z) > 650) a += 0.06;   // keep the trail inside the map
    x += Math.cos(a) * 3; z += Math.sin(a) * 3;
  }
}
const FOREST_TRAIL = []; { // the second road: past the mine and up into the mountains
  const c = crSample([[-13, -8.4], [-12.5, -27], [-30, -45], [-56, -54], [-69, -82], [-100, -112], [-118, -160], [-168, -190], [-196, -250], [-258, -290], [-300, -358], [-378, -398], [-430, -470]], 24); let l = null; for (const p of c) if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 3) FOREST_TRAIL.push(l = p);
}
const TRAILS = [{ p: TRAIL, h: null }, { p: FOREST_TRAIL, h: null }], TCELL = 20, THASH = new Map(), tKey = (a, b) => (a + 500) * 1000 + b + 500, TNEAR = { h: 0 };
for (const T of TRAILS) for (let i = 0; i < T.p.length - 1; i++) {
  const [ax, az] = T.p[i], [bx, bz] = T.p[i + 1];
  for (let cx = Math.floor((Math.min(ax, bx) - 9) / TCELL); cx <= Math.floor((Math.max(ax, bx) + 9) / TCELL); cx++)
    for (let cz = Math.floor((Math.min(az, bz) - 9) / TCELL); cz <= Math.floor((Math.max(az, bz) + 9) / TCELL); cz++) { const k = tKey(cx, cz); if (!THASH.has(k)) THASH.set(k, []); THASH.get(k).push([ax, az, bx - ax, bz - az, T, i]); }
}
function trailDist(x, z) { // how far the nearest road is; TNEAR.h = its height there
  const l = THASH.get(tKey(Math.floor(x / TCELL), Math.floor(z / TCELL))); if (!l) return 99;
  let best = 1e4, S = null, st = 0;
  for (const s of l) { const t = clamp(((x - s[0]) * s[2] + (z - s[1]) * s[3]) / (s[2] * s[2] + s[3] * s[3]), 0, 1), dx = x - s[0] - s[2] * t, dz = z - s[1] - s[3] * t, d = dx * dx + dz * dz; if (d < best) { best = d; S = s; st = t; } }
  if (S[4].h) TNEAR.h = lerp(S[4].h[S[5]], S[4].h[S[5] + 1], st); return Math.sqrt(best);
}
/* Solid things live in a coarse hash grid: upright cylinders and wall / rail segments, each with a top height */
const COL = {
  S: 10, map: new Map(),
  cell(x, z) { return tKey(Math.floor(x / this.S), Math.floor(z / this.S)); },
  put(o, x0, z0, x1, z1) { for (let a = Math.floor(x0 / this.S); a <= Math.floor(x1 / this.S); a++) for (let b = Math.floor(z0 / this.S); b <= Math.floor(z1 / this.S); b++) { const k = tKey(a, b); if (!this.map.has(k)) this.map.set(k, []); this.map.get(k).push(o); } },
  circle(x, z, r, top, mat = 'rock', extra) { const o = { c: 1, x, z, r, top, mat, ...extra }, m = r + 1; this.put(o, x - m, z - m, x + m, z + m); return o; },
  seg(ax, az, bx, bz, r, top, mat = 'wood', rails, bot) { const m = r + 1; this.put({ ax, az, bx, bz, r, top, mat, rails, bot }, Math.min(ax, bx) - m, Math.min(az, bz) - m, Math.max(ax, bx) + m, Math.max(az, bz) + m); },
  ray(o, d, max, circ, seg) { // visit the cells under the ray
    const S = this.S; let cx = Math.floor(o.x / S), cz = Math.floor(o.z / S); const sx = Math.sign(d.x) || 1, sz = Math.sign(d.z) || 1, ix = Math.abs(1 / (d.x || 1e-9)), iz = Math.abs(1 / (d.z || 1e-9));
    let tx = ((sx > 0 ? cx + 1 : cx) * S - o.x) / (d.x || 1e-9 * sx), tz = ((sz > 0 ? cz + 1 : cz) * S - o.z) / (d.z || 1e-9 * sz), t = 0;
    for (let i = 0; i < 80 && t <= max; i++) { const l = this.map.get(tKey(cx, cz)); if (l) for (const e of l) e.c ? circ(e) : seg(e); if (tx < tz) { t = tx; tx += ix * S; cx += sx; } else { t = tz; tz += iz * S; cz += sz; } }
  },
};
function collide(p, r, feet = -1e9, head = 1.8) { // head: how tall the body is; things hanging higher do not stop it
  let hit = false; const l = COL.map.get(COL.cell(p.x, p.z));
  if (l) for (let it = 0; it < 2; it++) for (const c of l) {
    if (feet > c.top - 0.12 || c.bot !== undefined && feet + head < c.bot) continue;
    if (c.c) { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = r + c.r; if (d < m && d > 1e-6) { p.x += dx / d * (m - d); p.z += dz / d * (m - d); hit = true; } }
    else { const dx = c.bx - c.ax, dz = c.bz - c.az, t = clamp(((p.x - c.ax) * dx + (p.z - c.az) * dz) / (dx * dx + dz * dz), 0, 1), ex = p.x - c.ax - dx * t, ez = p.z - c.az - dz * t, d = Math.hypot(ex, ez), m = r + c.r; if (d < m && d > 1e-6) { p.x += ex / d * (m - d); p.z += ez / d * (m - d); hit = true; } }
  }
  if (houseCollide(p, r, feet, head)) hit = true; if (townCollide(p, r, feet, head)) hit = true; if (cartCollide(p, r, feet, head)) hit = true; if (folkCollide(p, r, feet, head)) hit = true;
  const lim = 760, d0 = Math.hypot(p.x, p.z); if (d0 > lim) { p.x *= lim / d0; p.z *= lim / d0; hit = true; }
  return hit;
}

/* =====================================================================
   Ground: coarse mesh for the horizon, fine tiles around the player,
   one procedural material
   ===================================================================== */
const GC = { dry: C('#a98f55'), green: C('#7c7a40'), dirt: C('#8a6a42'), trail: C('#a5825a'), rock: C('#8c6f57'), mud: C('#4d3b27'), lush: C('#5d6b32'), sand: C('#bd8159'), straw: C('#b79a62'), moss: C('#5c6a31'), duff: C('#5f4630') };
const gi = { g: 0, tr: 0, rk: 0, wet: 0, des: 0, wood: 0 };
function groundInfo(x, z, ny, cc) { // what grows here and what lies bare
  const n = vnoise(x * 0.02, 1.1, z * 0.02), n2 = vnoise(x * 0.11, 2.2, z * 0.11), n3 = vnoise(x * 0.006, 8.1, z * 0.006), td = trailDist(x, z), des = gi.des = desertAt(x, z), wood = gi.wood = woodAt(x, z);
  const wd = Math.hypot(x - WATER.x, z - WATER.z) / WATER.R, bank = smoothstep(1.9, 1.15, wd);
  gi.tr = 1 - smoothstep(0.8, 2.3, td + (n2 - 0.5) * 0.9); if (td < 12) { const st = townFlat(x, z); if (st > 0) gi.tr = Math.max(gi.tr, smoothstep(0.55, 1, st) * (1 - smoothstep(5.2, 9.5, td + (n2 - 0.5) * 3 + (n - 0.5) * 3)) * 0.85); } gi.rk = smoothstep(lerp(0.89, 0.93, des), lerp(0.74, 0.80, des), ny); gi.wet = smoothstep(1.32, 1.06, wd + (n2 - 0.5) * 0.15);
  const pr = 0.30 + smoothstep(0.3, 0.75, n) * 0.55 + smoothstep(0.4, 0.8, n2) * 0.25 + bank * 0.6 + smoothstep(0.35, 0.7, vnoise(x * 0.08, 4.0, z * 0.08)) * 0.35 - smoothstep(0.62, 0.8, n3) * 0.3;
  let g = pr; if (des > 0) g = lerp(g, smoothstep(0.52, 0.80, n) * 0.30 + smoothstep(0.62, 0.85, n2) * 0.16, des); if (wood > 0) g = lerp(g, 0.14 + smoothstep(0.42, 0.66, n) * 0.75 + smoothstep(0.5, 0.8, n2) * 0.2, wood);
  gi.g = clamp(g, 0, 1) * (1 - gi.tr) * (1 - gi.rk) * (1 - gi.wet);
  if (cc) { cc.copy(GC.dirt).lerp(GC.sand, des).lerp(GC.duff, wood); cc.lerp(_gcv.copy(GC.dry).lerp(GC.straw, des).lerp(GC.moss, wood), gi.g * 0.9 + 0.1).lerp(GC.green, smoothstep(0.42, 0.8, n * 0.6 + n3 * 0.5) * 0.6 * gi.g * (1 - des)).lerp(GC.lush, bank * 0.75 * gi.g).lerp(GC.trail, gi.tr).lerp(GC.rock, gi.rk).lerp(GC.mud, gi.wet); cc.multiplyScalar(0.86 + 0.28 * n2); }
  return gi;
}
const _gcv = new THREE.Color();
const TERR = { S: 24, N: 30, R: 3, pool: [], key: '', queue: [], uC: { value: new THREE.Vector3(1e6, 1e6, 0) } };
function fillTile(T, cx, cz) {
  const { S, N } = TERR, n = N + 3, P = T.geometry.attributes.position, Nn = T.geometry.attributes.normal, Cc = T.geometry.attributes.color, G = T.geometry.attributes.aG, st = S / N, H = T.userData.H, W = n + 2, cc = new THREE.Color();
  const x0 = cx * S, z0 = cz * S;
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) H[j * W + i] = heightAt(x0 + (i - 2) * st, z0 + (j - 2) * st);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, sk = i === 0 || j === 0 || i === n - 1 || j === n - 1, ii = clamp(i, 1, n - 2), jj = clamp(j, 1, n - 2), x = x0 + (ii - 1) * st, z = z0 + (jj - 1) * st, q = (jj + 1) * W + ii + 1;
    const dx = H[q + 1] - H[q - 1], dz = H[q + W] - H[q - W], l = Math.hypot(dx, 2 * st, dz), ny = 2 * st / l;
    P.setXYZ(k, x, H[q] - (sk ? 1.2 : 0), z); Nn.setXYZ(k, -dx / l, ny, -dz / l); const g = groundInfo(x, z, ny, cc); Cc.setXYZ(k, cc.r, cc.g, cc.b); G.setXYZW(k, g.g, g.tr, g.rk, g.wet);
  }
  for (const a of [P, Nn, Cc, G]) a.needsUpdate = true; T.geometry.boundingSphere.center.set(x0 + S / 2, H[(W * W) >> 1], z0 + S / 2); T.visible = true; T.userData.key = cx + ',' + cz;
}
function updateTiles(px, pz, all) {
  const S = TERR.S, cx = Math.floor(px / S), cz = Math.floor(pz / S), key = cx + ',' + cz;
  if (key !== TERR.key) {
    TERR.key = key; const need = new Set(); for (let a = -TERR.R; a <= TERR.R; a++) for (let b = -TERR.R; b <= TERR.R; b++) need.add((cx + a) + ',' + (cz + b));
    const free = []; for (const T of TERR.pool) { if (T.userData.key && need.has(T.userData.key)) need.delete(T.userData.key); else free.push(T); }
    const d = k => { const [a, b] = k.split(',').map(Number); return Math.hypot((a + 0.5) * S - px, (b + 0.5) * S - pz); }; TERR.queue = [...need].sort((a, b) => d(a) - d(b)).map(k => [k, free.pop()]);
    TERR.next = [(cx + 0.5) * S, (cz + 0.5) * S];
  }
  let n = all ? 99 : 2; while (n-- > 0 && TERR.queue.length) { const [k, T] = TERR.queue.shift(), [a, b] = k.split(',').map(Number); fillTile(T, a, b); }
  if (!TERR.queue.length) TERR.uC.value.set(TERR.next[0], TERR.next[1], (TERR.R + 0.5) * S - 0.05); else if (TERR.queue.length) TERR.uC.value.z = Math.min(TERR.uC.value.z, (TERR.R - 0.5) * S - 0.05);
}
const FAR = { list: [], idx: [] };
/* the land beyond the near tiles: a hundred squares, each with three degrees of detail; those behind the camera are skipped */
async function buildTerrain() {
  buildLand(); await paintGround();
  const S = 1900, K = 10, cs = S / K, n = Q.grass > 0.3 ? 48 : 24, w = n + 3, mat0 = terrainMaterial(true), cc = new THREE.Color(), st = cs / n;
  for (const k of [1, 2, 4]) { const L = [0]; for (let i = 1; i <= n + 1; i += k) L.push(i); L.push(n + 2); const I = []; for (let j = 0; j < L.length - 1; j++) for (let i = 0; i < L.length - 1; i++) { const a = L[j] * w + L[i], b = L[j] * w + L[i + 1], c = L[j + 1] * w + L[i], d = L[j + 1] * w + L[i + 1]; I.push(a, c, b, b, c, d); } FAR.idx.push(new THREE.BufferAttribute(new Uint16Array(I), 1)); }
  const H = new Float32Array((n + 3) * (n + 3));
  for (let cj = 0; cj < K; cj++) for (let ci = 0; ci < K; ci++) {
    const x0 = -S / 2 + ci * cs, z0 = -S / 2 + cj * cs, P = new Float32Array(w * w * 3), N = new Float32Array(w * w * 3), Cc = new Float32Array(w * w * 3), G = new Float32Array(w * w * 4); let lo = 1e9, hi = -1e9;
    for (let j = 0; j < n + 3; j++) for (let i = 0; i < n + 3; i++) H[j * w + i] = heightAt(x0 + (i - 1) * st, z0 + (j - 1) * st);
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
      const q = j * w + i, ii = clamp(i, 1, n + 1), jj = clamp(j, 1, n + 1), x = x0 + (ii - 1) * st, z = z0 + (jj - 1) * st, p = jj * w + ii, dx = (H[p + 1] - H[p - 1]) / (2 * st), dz = (H[p + w] - H[p - w]) / (2 * st), l = Math.hypot(dx, 1, dz), h = H[p]; lo = Math.min(lo, h); hi = Math.max(hi, h);
      P.set([x, h - 0.05 - (i !== ii || j !== jj ? 4 : 0), z], q * 3); N.set([-dx / l, 1 / l, -dz / l], q * 3); const g = groundInfo(x, z, 1 / l, cc); Cc.set([cc.r, cc.g, cc.b], q * 3); G.set([g.g, g.tr, g.rk, g.wet], q * 4);
    }
    const g = new THREE.BufferGeometry(); for (const [nm, a, k] of [['position', P, 3], ['normal', N, 3], ['color', Cc, 3], ['aG', G, 4]]) g.setAttribute(nm, new THREE.BufferAttribute(a, k)); g.setIndex(FAR.idx[0]); g.boundingSphere = new THREE.Sphere(new V3(x0 + cs / 2, (lo + hi) / 2, z0 + cs / 2), Math.hypot(cs * 0.71, (hi - lo) / 2 + 3));
    const m = new THREE.Mesh(g, mat0); m.receiveShadow = true; scene.add(m); FAR.list.push(m);
  }
  const mat = terrainMaterial(false), k = TERR.N + 3, idx = []; for (let j = 0; j < k - 1; j++) for (let i = 0; i < k - 1; i++) { const a = j * k + i; idx.push(a, a + k, a + 1, a + 1, a + k, a + k + 1); }
  for (let t = 0; t < (2 * TERR.R + 1) ** 2; t++) {
    const g = new THREE.BufferGeometry(); for (const [nm, c] of [['position', 3], ['normal', 3], ['color', 3], ['aG', 4]]) g.setAttribute(nm, new THREE.BufferAttribute(new Float32Array(k * k * c), c).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
    g.boundingSphere = new THREE.Sphere(new V3(), TERR.S * 0.95); const T = new THREE.Mesh(g, mat); T.receiveShadow = true; T.visible = false; T.userData.H = new Float32Array((k + 2) ** 2); scene.add(T); TERR.pool.push(T);
  }
  buildHorizon();
}
function updateFarLand() {
  const F = Q.fogFar || 4000, near = F * 0.55, far = F * 1.1;   // tiles beyond the fog wall are not drawn; detail follows how much of the view is left
  for (const m of FAR.list) {
    const bs = m.geometry.boundingSphere, c = bs.center, dx = c.x - VIEW.x, dz = c.z - VIEW.z, d2 = dx * dx + dz * dz, d = Math.sqrt(d2);
    m.visible = d - bs.radius - 12 < F; if (!m.visible) continue;
    const dl = d / (inView(dx, dz, d2, VIEW.c) ? VIEW.zoom : 1);
    m.geometry.index = FAR.idx[dl < near ? 0 : dl < far ? 1 : 2];
  }
}
/* the plain beyond the map, the Rockies behind the forest, a blue range everywhere else */
const WOOD_DIR = Math.atan2(-0.785, -0.62);
function buildHorizon() {
  if ((Q.fogFar || 4000) < 900) return;   // the fog hides everything past the far ring, so there is nothing to build
  const turn = a => { let d = Math.abs(a - WOOD_DIR) % TAU; return d > Math.PI ? TAU - d : d; };
  { const g = new THREE.RingGeometry(900, 5600, 96, 3), p = g.attributes.position, c = new Float32Array(p.count * 3), cc = new THREE.Color(); g.rotateX(-Math.PI / 2); for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), t = turn(a); cc.set('#8f7a4c').lerp(_gcv.set('#9c6443'), smoothstep(1.9, 2.5, t)).lerp(_gcv.set('#3d4a2c'), smoothstep(1.25, 0.8, t)); c.set([cc.r, cc.g, cc.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const ring = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); ring.position.y = -7; scene.add(ring); }
  const P = [], I = [], M = 360; for (let i = 0; i <= M; i++) { const a = i / M * TAU, h = 90 + 520 * Math.pow(fbmJS(Math.cos(a) * 3.2 + 9, 1, Math.sin(a) * 3.2, 5), 1.7) + 60 * vnoise(a * 60, 0, 3); for (const [R, y] of [[4700, -40], [4950, h * 0.45], [5200, h]]) P.push(Math.cos(a) * R, y, Math.sin(a) * R); if (i < M) for (let k2 = 0; k2 < 2; k2++) { const q = i * 3 + k2; I.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); } }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); mg.setIndex(I); mg.computeVertexNormals(); const mm = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({ color: 0x54586a, roughness: 1, side: THREE.DoubleSide })); mm.frustumCulled = false; scene.add(mm);
  // mountains: dark spruce below, bare rock above, snow where it can lie
  const A = Q.grass > 0.3 ? 300 : 170, R = Q.grass > 0.3 ? 110 : 60, span = 1.22, V = [], J = [], D = [], cc = new THREE.Color(), hgt = (x, z) => {
    const d = Math.hypot(x, z), t = turn(Math.atan2(z, x)) / span, side = 1 - smoothstep(0.55, 1, t), up = smoothstep(900, 2300, d), m = ridged((x * 0.86 + z * 0.51) * 0.00135 + 4, 2.2, (z * 0.86 - x * 0.51) * 0.00135, 6), f = ridged(x * 0.0062, 6.1, z * 0.0062, 4);
    let h = side * (up * (120 + 620 * Math.pow(m, 1.25)) + 22 + f * 34 * smoothstep(850, 1100, d)) - 12 * (1 - side); if (Math.max(Math.abs(x), Math.abs(z)) < 960) h = Math.min(h, landH(x, z) - 9); return h; };
  for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) { const a = WOOD_DIR + (i / A * 2 - 1) * span, d = 860 + 2900 * Math.pow(j / R, 1.35), x = Math.cos(a) * d, z = Math.sin(a) * d; V.push(x, hgt(x, z), z); if (i < A && j < R) { const q = j * (A + 1) + i; J.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(J); g.computeVertexNormals(); const nn = g.attributes.normal; if (nn.getY((A + 1) * 20 + 50) < 0) { for (let i = 0; i < J.length; i += 3) { const t = J[i]; J[i] = J[i + 1]; J[i + 1] = t; } g.setIndex(J); g.computeVertexNormals(); }
  const mt = noisy(new THREE.MeshStandardMaterial({ roughness: 1 }), `float a = fbm3(P, 0.011), b = fbm3(P + 9.0, 0.06), c = nz(P, 0.16), ny = vNy, hh = P.y + (a - 0.5) * 150.0; vec3 tr = mix(vec3(0.020, 0.034, 0.017), vec3(0.062, 0.082, 0.034), b) * mix(0.55, 1.25, c), rk = mix(vec3(0.125, 0.112, 0.108), vec3(0.315, 0.285, 0.262), b * 0.7 + c * 0.3), k = mix(tr, rk, smoothstep(225.0, 330.0, hh + (1.0 - ny) * 260.0)); k = mix(k, vec3(0.80, 0.84, 0.90), smoothstep(0.35, 0.65, smoothstep(330.0, 480.0, hh) * smoothstep(0.52, 0.80, ny + (b - 0.5) * 0.5))); diffuseColor.rgb = k; gH = b * 4.0 + c * 1.2;`);
  const ob = mt.onBeforeCompile; mt.onBeforeCompile = sh => { ob(sh); sh.vertexShader = sh.vertexShader.replace('varying vec3 vRest;', 'varying vec3 vRest; varying float vNy;').replace('vRest = position;', 'vRest = position; vNy = normal.y;'); sh.fragmentShader = sh.fragmentShader.replace('varying vec3 vRest;', 'varying vec3 vRest; varying float vNy;'); };
  const mo = new THREE.Mesh(g, mt); mo.frustumCulled = false; scene.add(mo);
}

/* =====================================================================
   Grass in three grades: single blades only at his feet (about a metre), then clumps painted on bent cards, whose leaves
   get broader and fewer with the distance, then the far cards that melt into the ground
   ===================================================================== */
const GRASS = { size: 2, R: 1, pool: [], key: '', queue: [], per: 0, uCenter: { value: new THREE.Vector2() }, uZoom: { value: 1 }, uPush: { value: Array.from({ length: 12 }, () => new THREE.Vector4(1e6, 1e6, 0.3, 0)) }, pi: 0 };
/* every footfall lays the grass down; it gets up again over a few seconds. Slots 0 and 1: the bodies of man and horse */
function tread(x, z, r) { GRASS.pi = (GRASS.pi + 1) % 10; GRASS.uPush.value[2 + GRASS.pi].set(x, z, r, 1.25); }
const CLUMP = { size: 8, R: 4, pool: [], key: '', queue: [], per: 0 };
const TUFT = { size: 32, R: 3, pool: [], key: '', queue: [], per: 0 };
const SH_SMALL = Q.shadow >= 2048; // on low the shadows stay simple: grass is out of them and only big things (trees, rocks, buildings) throw any
const WIND_GLSL = 'vec2 windAt(vec2 p, float t){ float g = sin(p.x * 0.11 + p.y * 0.07 - t * 0.9) * 0.5 + 0.5; return vec2(1.0, 0.45) * (0.25 + 0.75 * g * g) * (0.65 + 0.35 * sin(t * 2.3 + p.x * 1.9 + p.y * 1.3)); }\n';
function bladeMaterial(kind, tex) {
  const near = kind === 'near', mid = kind === 'mid', far = kind === 'far';
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, side: THREE.DoubleSide, map: near ? null : tex, alphaTest: near ? 0 : 0.36, alphaToCoverage: !near });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = FXU.uTime; sh.uniforms.uCenter = GRASS.uCenter; sh.uniforms.uPush = GRASS.uPush; sh.uniforms.uZoom = GRASS.uZoom;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime; uniform float uZoom; uniform vec2 uCenter; uniform vec4 uPush[12]; varying float vTip; varying float vSeed; varying vec4 vFar; ${WIND_GLSL}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalize((viewMatrix * vec4(normalize(vec3(normal.x * 0.5, 1.0, normal.z * 0.5)), 0.0)).xyz);')
      .replace('#include <project_vertex>', `vec3 ip = instanceMatrix[3].xyz; vTip = position.y; float dc = distance(ip.xz, uCenter), dz = dc / uZoom, sd = step(1.5, instanceMatrix[0][3]); vSeed = 0.0;
vFar = vec4(instanceMatrix[0][3] - 2.0 * sd, instanceMatrix[1][3], instanceMatrix[2][3], ${near ? '0.04' : mid ? '0.10 + 0.36 * smoothstep(2.0, 26.0, dc)' : '0.46 + 0.46 * smoothstep(20.0, 70.0, dz)'}); // ground colour under the plant, and how much of it shows
float ord = fract(instanceMatrix[3][3]);
${near ? `if (sd > 0.5) { float top = smoothstep(0.80, 0.86, position.y); transformed.x *= mix(0.5, 3.4, top * step(position.y, 0.87)); vSeed = smoothstep(0.62, 0.84, position.y); }
transformed *= 1.0 - smoothstep(0.55, 1.45, dc);
vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0); mvPosition.w = 1.0; float hg = max(mvPosition.y - ip.y, 0.0); vec2 w = windAt(ip.xz, uTime) * hg * hg * 0.85;
if (dc < 16.0) for (int i = 0; i < 12; i++) { vec4 c = uPush[i]; vec2 dd = ip.xz - c.xy; float l = length(dd); if (l < c.z) w += dd / max(l, 0.05) * (1.0 - smoothstep(c.z * 0.25, c.z, l)) * hg * c.w; }
mvPosition.xz += w; mvPosition.y -= dot(w, w) * 0.6; mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;` : mid ? `{ float wk = clamp(dc / 9.0, 1.0, 2.6); transformed.xz *= mix(1.0, wk, 0.75); transformed *= clamp((1.3 / wk - ord) * 6.0, 0.0, 1.0); } // fewer but wider clumps further out
transformed *= mix(0.45, 1.0, smoothstep(0.35, 1.3, dc)) * (1.0 - smoothstep(25.0, 33.0, dc));
vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0); mvPosition.w = 1.0; float hg = max(mvPosition.y - ip.y, 0.0); vec2 w = windAt(ip.xz, uTime) * hg * hg * 0.85;
if (dc < 16.0) for (int i = 0; i < 12; i++) { vec4 c = uPush[i]; vec2 dd = ip.xz - c.xy; float l = length(dd); if (l < c.z) w += dd / max(l, 0.05) * (1.0 - smoothstep(c.z * 0.25, c.z, l)) * hg * c.w; }
mvPosition.xz += w; mvPosition.y -= dot(w, w) * 0.6; mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;` : `// far cards: one camera-facing billboard (4 vertices instead of 12), thinned with distance through the dealt order
float fk = smoothstep(24.0, 70.0, dz), fade = smoothstep(19.0, 30.0, dc) * (1.0 - smoothstep(88.0, 108.0, dz));
float keep = 1.0 - smoothstep(34.0, 100.0, dz) * 0.62, vis = clamp((keep - ord) * 9.0, 0.0, 1.0);
float fw = length(instanceMatrix[0].xyz) * (1.25 + 1.1 * fk) * fade * vis, fh = instanceMatrix[1][1] * (1.0 - 0.38 * fk) * fade * vis;
vec2 tc = cameraPosition.xz - ip.xz; float tl = length(tc); tc = tl > 1e-4 ? tc / tl : vec2(1.0, 0.0);
vec3 bWorld = ip + vec3(-tc.y, 0.0, tc.x) * (position.x * fw) + vec3(0.0, position.y * fh, 0.0);
float hg = position.y * fh; vec2 w = windAt(ip.xz, uTime) * hg * hg * 0.85;
bWorld.xz += w; bWorld.y -= dot(w, w) * 0.6;
vec4 mvPosition = viewMatrix * vec4(bWorld, 1.0); gl_Position = projectionMatrix * mvPosition;`}`)
      .replace('#include <uv_vertex>', near ? '#include <uv_vertex>' : '#include <uv_vertex>\n{ float od = fract(instanceMatrix[3][3]), dq = distance(instanceMatrix[3].xz, uCenter), row = ' + (mid ? 'step(3.0 + 3.5 * od, dq) + step(11.0 + 9.0 * od, dq)' : '2.0') + '; vMapUv = vec2(vMapUv.x * 0.24 + 0.005 + 0.25 * floor(instanceMatrix[3][3]), (vMapUv.y * 0.985 + 0.004 + row) / 3.0); }')
      .replace('#include <worldpos_vertex>', far ? '#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\nvec4 worldPosition = vec4(bWorld, 1.0);\n#endif' : '#include <worldpos_vertex>\n#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\nworldPosition.w = 1.0;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTip; varying float vSeed; varying vec4 vFar;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.52, 0.40, 0.235) * (0.6 + 0.7 * diffuseColor.g), vSeed * 0.85); diffuseColor.rgb = mix(diffuseColor.rgb, vFar.rgb * mix(1.12, 1.42, vTip), vFar.a);')
      .replace(near ? '#no#' : '#include <alphatest_fragment>', '{ vec2 ts = vec2(textureSize(map, 0)) * fwidth(vMapUv); diffuseColor.a *= 1.0 + max(0.0, log2(max(ts.x, ts.y))) * 0.16; }\n#include <alphatest_fragment>')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal); ')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{ float tl = pow(max(dot(normalize(vViewPosition), -directionalLights[0].direction), 0.0), 3.0); reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * gShadow * tl * 0.42 * smoothstep(0.1, 0.9, vTip) * (1.0 - vFar.a); }
#endif
float gao = mix(mix(${mid ? '0.52' : '0.35'}, 1.0, smoothstep(0.0, 0.55, vTip)), 0.92, vFar.a); reflectedLight.directDiffuse *= mix(0.6, 1.0, gao); reflectedLight.indirectDiffuse *= gao;`);
  };
  m.customProgramCacheKey = () => 'blade' + kind; return m;
}
const alphaTex0 = (...a) => alphaTex(...a);
function alphaTex(w, h, draw, fill) { // canvas texture whose transparent texels carry the leaf colour, so mip-maps do not turn edges dark
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); draw(x, w, h);
  const im = x.getImageData(0, 0, w, h), d = im.data, f = C(fill); const [fr, fg, fb] = [f.r, f.g, f.b].map(v => Math.round(255 * (v < 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)));
  for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; if (a < 1) { d[i] = d[i] * a + fr * (1 - a); d[i + 1] = d[i + 1] * a + fg * (1 - a); d[i + 2] = d[i + 2] * a + fb * (1 - a); } }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)), w, h, THREE.RGBAFormat); t.flipY = true; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true;
  const f2 = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) f2.set(d.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); t.image.data = f2; t.flipY = false; return t;
}
const TUFT_ROWS = 3; // the picture of a clump: 4 kinds across, 3 grades up - thin leaves, broader ones, and a few thick strokes for what stands further off
function tuftTexture() { // kinds: mixed grass, tall bunch grass with seed heads, soft broad grass, stiff desert tuft
  return alphaTex(2048, 512 * TUFT_ROWS, (x, w, h) => {
    const r = mulberry32(4); let Y = h, wide = 1; // Y: the ground line of the row being drawn
    const leaf = (x0, a, l, wd, k, curl) => { // one tapered, bent leaf, darker at the foot, with a light side
      wd *= wide; const ex = x0 + Math.sin(a) * l * 0.75, ey = Y - l * Math.cos(a * 0.6), mx = x0 + Math.sin(a) * l * curl, my = Y - l * 0.62, dx = ex - x0, dy = ey - Y, q = Math.hypot(dx, dy) || 1, nx = -dy / q * wd * 0.5, ny = dx / q * wd * 0.5, shade = f => { const g = x.createLinearGradient(0, Y, 0, Y - l); g.addColorStop(0, `rgb(${k * 0.60 * f | 0},${k * 0.59 * f | 0},${k * 0.53 * f | 0})`); g.addColorStop(0.55, `rgb(${k * 0.88 * f | 0},${k * 0.87 * f | 0},${k * 0.80 * f | 0})`); g.addColorStop(1, `rgb(${k * f | 0},${k * 0.985 * f | 0},${k * 0.92 * f | 0})`); return g; };
      const half = (s, f) => { x.fillStyle = shade(f); x.beginPath(); x.moveTo(x0 + nx * 0.8 * s, Y + 4); x.quadraticCurveTo(mx + nx * 1.1 * s, my + ny * 1.1 * s, ex, ey); x.quadraticCurveTo(mx, my, x0, Y + 4); x.closePath(); x.fill(); }; half(1, 0.88); half(-1, 1.08); return [ex, ey];
    };
    const cell = (c, f) => { x.save(); x.beginPath(); x.rect(c * 512 + 8, Y - 506, 496, 510); x.clip(); f(c * 512 + 256); x.restore(); };
    const N = [1, 0.66, 0.40], W = [1, 1.6, 2.6], H = 512;
    for (let row = 0; row < TUFT_ROWS; row++) { // row 0 lies at the bottom of the picture
      Y = h - row * 512; wide = W[row]; const n = N[row], many = (k, f) => { for (let i = 0, m = Math.round(k * n); i < m; i++) f(i / m); };
      cell(0, c => many(96, u => leaf(c + (r() - 0.5) * 250, (r() - 0.5) * 1.5, H * (0.94 - 0.5 * u) * (0.75 + 0.25 * r()), 7 + r() * 4, 115 + u * 45 + r() * 90, 0.25)));
      cell(1, c => { many(78, u => leaf(c + (r() - 0.5) * 130, (r() - 0.5) * 1.15, H * (0.82 - 0.34 * u) * (0.8 + 0.2 * r()), 5.5 + r() * 3, 110 + u * 45 + r() * 90, 0.12)); many(15, () => { const a = (r() - 0.5) * 0.95, k = 150 + r() * 85, [ex, ey] = leaf(c + (r() - 0.5) * 100, a, H * (0.80 + 0.15 * r()), 4.5, k, 0.10); x.fillStyle = `rgb(${k * 1.05 | 0},${k * 0.95 | 0},${k * 0.78 | 0})`; x.save(); x.translate(ex - Math.sin(a) * 26, ey + 38); x.rotate(Math.sin(a) * 0.7); x.beginPath(); x.ellipse(0, 0, 2.6 + 1.1 * wide, 34, 0, 0, TAU); x.fill(); x.restore(); }); });
      cell(2, c => many(60, u => leaf(c + (r() - 0.5) * 290, (r() - 0.5) * 2.1, H * (0.90 - 0.5 * u) * (0.75 + 0.25 * r()), 11 + r() * 6, 110 + u * 45 + r() * 90, 0.34)));
      cell(3, c => many(48, u => leaf(c + (r() - 0.5) * 90, (r() - 0.5) * 2.0, H * (0.88 - 0.42 * u) * (0.75 + 0.25 * r()), 6.5 + r() * 4, 115 + u * 40 + r() * 95, 0.42)));
    }
  }, '#b0ada4');
}
function setupGrass() {
  const bp = [], bn = [], bc = [], bi = [], hs = [0, 0.3, 0.62, 0.86, 1], ws = [0.85, 1, 0.78, 0.42, 0]; // unit blade, curved, slightly folded
  hs.forEach((hh, i) => { const w = ws[i] * 0.5, b = 0.42 * hh * hh, k = lerp(0.42, 1.12, Math.pow(hh, 0.8)); for (const s of w > 0 ? [-1, 1] : [0]) { bp.push(w * s, hh * (1 - 0.1 * hh), b); bn.push(s * 0.5, 1, 0.4); bc.push(k, k * lerp(1, 0.97, hh), k * lerp(0.9, 0.85, hh)); } });
  for (let i = 0; i < 3; i++) { const a = i * 2; bi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } bi.push(6, 7, 8);
  const blade = new THREE.BufferGeometry(); blade.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); blade.setAttribute('normal', new THREE.Float32BufferAttribute(bn, 3)); blade.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3)); blade.setIndex(bi);
  const dens = Math.min(1, Q.grass) * (Q.grass > 1 ? Math.sqrt(Q.grass) : 1); GRASS.per = Math.round(720 * Q.grass); CLUMP.per = Math.round(1250 * dens); TUFT.per = Math.round(2500 * Q.grass);
  const white = g => { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
  const card = white(new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0)); // far tufts are single camera-facing billboards
  const bent = (A, seg) => white(mergeAny(A.map(([a, off, lean]) => { const g = new THREE.PlaneGeometry(1, 1, 1, seg), P = g.attributes.position; g.translate(0, 0.5, 0); for (let i = 0; i < P.count; i++) P.setZ(i, off + lean * P.getY(i) ** 2); g.rotateY(a); return g; })));
  CLUMP.hi = bent([[0, 0.05, 0.16], [0.8, -0.04, -0.20], [1.6, 0.06, 0.22], [2.4, -0.05, -0.14]], 2); CLUMP.lo = bent([[0, 0.02, 0.08], [1.05, -0.02, -0.10], [2.1, 0.02, 0.10]], 1); // leaves lean out of the clump
  const mk = (G, geo, mat, rad) => { for (let i = 0; i < (2 * G.R + 1) ** 2; i++) { const im = new THREE.InstancedMesh(geo, mat, G.per); im.receiveShadow = Q.shadow >= 2048; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.setColorAt(0, new THREE.Color(1, 1, 1)); im.count = 0; im.boundingSphere = new THREE.Sphere(new V3(), rad); im.userData = { key: null }; scene.add(im); G.pool.push(im); } };
  const tex = tuftTexture(), tm = bladeMaterial('far', tex); mk(GRASS, blade, bladeMaterial('near'), 2.6); mk(CLUMP, CLUMP.hi, bladeMaterial('mid', tex), 7.5); mk(TUFT, card, tm, 27); SCOPE.R = 2; SCOPE.per = Math.round(TUFT.per * 0.8); mk(SCOPE, card, tm, 27); for (const im of SCOPE.pool) im.visible = false;
}
const inPad = (x, z, m) => Math.hypot(x - CABIN.x, z - CABIN.z) < 4.9 + m;
/* the grasses: h height, nb blades in a clump, sp its width, w blade width, bend, seed share of stalks with a head, dens how close the clumps stand, t picture on the far cards */
const SOD = {
  buffalo: { h: [0.10, 0.20], nb: [10, 19], sp: 0.125, w: 0.0034, bend: 1.4, seed: 0, dens: 1.5, c: C('#a1965c'), k: 0.55, t: 0 },
  grama: { h: [0.20, 0.40], nb: [7, 13], sp: 0.060, w: 0.0036, bend: 0.9, seed: 0.22, dens: 1.35, c: C('#b59f62'), k: 0.45, t: 0 },
  wheat: { h: [0.32, 0.60], nb: [4, 9], sp: 0.095, w: 0.0046, bend: 0.42, seed: 0.34, dens: 1.0, c: C('#9a9a6c'), k: 0.5, t: 1 },
  bluestem: { h: [0.42, 0.86], nb: [16, 30], sp: 0.085, w: 0.0042, bend: 0.62, seed: 0.16, dens: 0.62, c: C('#b28355'), k: 0.75, t: 1 },
  soft: { h: [0.11, 0.30], nb: [8, 17], sp: 0.120, w: 0.0052, bend: 1.25, seed: 0.03, dens: 0.85, c: C('#78893f'), k: 0.6, t: 2 },
  galleta: { h: [0.13, 0.34], nb: [10, 20], sp: 0.055, w: 0.0034, bend: 0.95, seed: 0.10, dens: 0.75, c: C('#cbb27e'), k: 0.75, t: 3 },
  rush: { h: [0.35, 0.88], nb: [8, 15], sp: 0.090, w: 0.0050, bend: 0.36, seed: 0.10, dens: 0.8, c: C('#69803c'), k: 0.5, t: 2 },
};
function sodAt(x, z, g, u, lush) { // each kind in its own drifts, mixed at the edges
  if (lush > 0.25 && u < lush) return SOD.rush; if (u < g.des) return SOD.galleta; if (u > 1 - g.wood) return SOD.soft;
  const a = vnoise(x * 0.036 + 11, 4, z * 0.036) + (u - 0.5) * 0.14, b = vnoise(x * 0.085 + 3, 8, z * 0.085) + (u - 0.5) * 0.16; return a > 0.56 ? SOD.bluestem : a < 0.36 ? SOD.buffalo : b > 0.52 ? SOD.wheat : SOD.grama;
}
const GT = { M: null, C: null };
function fillGrass(im, cx, cz, G) {
  const near = G === GRASS, mid = G === CLUMP, deal = true, S = G.size, r = mulberry32((cx * 73856093) ^ (cz * 19349663) ^ (near ? 0 : mid ? 31 : 77)), per = im.instanceMatrix.count, cc = new THREE.Color(); if (!(GT.M && GT.M.length >= per * 16)) { GT.M = new Float32Array(per * 16); GT.C = new Float32Array(per * 3); }
  const M = deal ? GT.M : im.instanceMatrix.array, Cc = deal ? GT.C : im.instanceColor.array;
  let i = 0, tries = 0, hy = heightAt((cx + 0.5) * S, (cz + 0.5) * S); const maxT = near ? per / 5 : mid ? per * 1.6 : per * 1.8;
  while (i < per && tries++ < maxT) {
    const tx = (cx + r()) * S, tz = (cz + r()) * S, g = groundInfo(tx, tz, 1, cc), rr = r(), r2 = r(), u = r();
    if (g.wet > 0.6 || (g.tr > 0.5 && r2 < 0.95) || inPad(tx, tz, 0) || bareAt(tx, tz)) continue;
    const lush = smoothstep(2.0, 1.2, Math.hypot(tx - WATER.x, tz - WATER.z) / WATER.R) * (1 - g.des), K = sodAt(tx, tz, g, u, lush), gap = smoothstep(0.30, 0.56, vnoise(tx * 0.42 + 5, 1.9, tz * 0.42) * 0.6 + vnoise(tx * 1.1, 6.9, tz * 1.1) * 0.4); // bare spots between the clumps
    if (rr > (g.g * 1.15 + 0.05) * (mid ? lerp(1, K.dens, 0.6) * (1 - 0.5 * g.des) : K.dens) * lerp(0.14, 1.2, gap)) continue;
    const gy = heightAt(tx, tz); if (gy < WATER.y + 0.02 && Math.hypot(tx - WATER.x, tz - WATER.z) < 22) continue;
    const base = lerp(K.h[0], K.h[1], r()) * (g.tr > 0.1 ? 0.5 : 1) * lerp(0.72, 1.1, g.g) * lerp(0.8, 1.15, gap);
    { const k = smoothstep(0.30, 0.62, g.g) * 0.92, d = g.des, w = g.wood; GU[0] = lerp(lerp(lerp(0.30, 0.50, d), 0.135, w), cc.r, k); GU[1] = lerp(lerp(lerp(0.212, 0.275, d), 0.095, w), cc.g, k); GU[2] = lerp(lerp(lerp(0.126, 0.155, d), 0.055, w), cc.b, k); }
    const straw = (r() * 0.55 + 0.2) * (1 - lush) * (1 - g.wood * 0.75); cc.lerp(K.c, K.k); cc.multiplyScalar(1.45); cc.lerp(_gold, straw * 0.55);
    if (!near) { const a = r() * TAU, c = Math.cos(a), s = Math.sin(a), h = Math.max(0.10, base) * (mid ? 0.84 + r() * 0.34 : 1.12 + r() * 0.4), w = h * (K.t === 1 ? 0.9 : 1.35) * (0.9 + r() * 0.5) * (mid ? 0.92 : 1) + (mid ? 0.10 : 0), k = i * 16; M.set([c * w, 0, -s * w, GU[0], 0, h, 0, GU[1], s * w, 0, c * w, GU[2], tx, gy - 0.02, tz, K.t], k); const v = (mid ? 1.42 : 1.36) + r() * 0.5; Cc.set([cc.r * v, cc.g * v, cc.b * v], i * 3); i++; continue; }
    const nb = Math.round(lerp(K.nb[0], K.nb[1], r()));
    for (let b = 0; b < nb && i < per; b++, i++) {
      const ox = (r() + r() - 1) * K.sp * 1.4, oz = (r() + r() - 1) * K.sp * 1.4, sd = r() < K.seed, hgt = base * (0.5 + r() * 0.75) * (sd ? 1.35 : 1), a = Math.atan2(ox, oz) + (r() - 0.5) * 1.3, c = Math.cos(a), s = Math.sin(a), w = K.w * (0.8 + r() * 0.9) + hgt * 0.005, bend = hgt * K.bend * (sd ? 0.25 : 0.45 + r() * 1.0), k = i * 16;
      M[k] = c * w; M[k + 1] = 0; M[k + 2] = -s * w; M[k + 3] = GU[0] + (sd ? 2 : 0); M[k + 4] = 0; M[k + 5] = hgt; M[k + 6] = 0; M[k + 7] = GU[1]; M[k + 8] = s * bend; M[k + 9] = 0; M[k + 10] = c * bend; M[k + 11] = GU[2]; M[k + 12] = tx + ox; M[k + 13] = gy - 0.008; M[k + 14] = tz + oz; M[k + 15] = 0; const v = 0.72 + r() * 0.6; Cc[i * 3] = cc.r * v * (0.95 + r() * 0.12); Cc[i * 3 + 1] = cc.g * v; Cc[i * 3 + 2] = cc.b * v * (0.85 + r() * 0.2);
    }
  }
  if (deal) { // dealt out like cards, so that any first part of the list is an even thinning of the whole; w keeps the place in that order
    const A = im.instanceMatrix.array, K = im.instanceColor.array; let p = 1 + Math.floor(i * 0.618); const gcd = (a, b) => b ? gcd(b, a % b) : a; while (i > 1 && gcd(p, i) !== 1) p++;
    for (let k = 0, j = 0; k < i; k++, j = (j + p) % i) { const a = k * 16, b = j * 16; for (let q = 0; q < 15; q++) A[a + q] = M[b + q]; A[a + 15] = k / i * 0.98 + (M[b + 15] || 0); K[k * 3] = Cc[j * 3]; K[k * 3 + 1] = Cc[j * 3 + 1]; K[k * 3 + 2] = Cc[j * 3 + 2]; }
    im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, i * 16); im.instanceColor.clearUpdateRanges(); im.instanceColor.addUpdateRange(0, i * 3);
  }
  im.count = im.userData.full = i; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.boundingSphere.center.set((cx + 0.5) * S, hy, (cz + 0.5) * S); im.userData.key = cx + ',' + cz; im.userData.c = [(cx + 0.5) * S, (cz + 0.5) * S]; if (mid) thinChunk(im);
}
function thinChunk(im) { const c = im.userData.c; if (!c) return; const d = Math.max(0, Math.hypot(c[0] - CW.pos.x, c[1] - CW.pos.z) - 8.5), wk = clamp(d / 9, 1, 2.6); im.geometry = d > 9 ? CLUMP.lo : CLUMP.hi; im.count = d > 34 ? 0 : Math.ceil(im.userData.full * Math.min(1, 1.3 / wk + 0.13)); }
const _gold = C('#c9ac66'), GU = [0, 0, 0];
/* through the sights the far cards of grass reach further: spare squares are laid where the rifle points */
const SCOPE = { size: 32, pool: [], queue: [], on: false };
function updateScope() {
  GRASS.uZoom.value = VIEW.zoom; for (const im of CLUMP.pool) thinChunk(im); SCOPE.on = VIEW.zoom > 1.25; for (const im of SCOPE.pool) im.visible = SCOPE.on; if (!SCOPE.on) { SCOPE.queue.length = 0; return; }
  const S = 32, far = Math.min(340, 108 * VIEW.zoom, Q.fogFar || 4000), c = Math.cos(VIEW.half + 0.05), l = [], px = CW.pos.x, pz = CW.pos.z, R = Math.ceil(far / S), ci = Math.floor(px / S), cj = Math.floor(pz / S);
  for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { if (Math.hypot(a, b) < TUFT.R + 0.8) continue; const x = (ci + a + 0.5) * S, z = (cj + b + 0.5) * S, dx = x - VIEW.x + VIEW.fx * 24, dz = z - VIEW.z + VIEW.fz * 24, d2 = dx * dx + dz * dz; if (d2 > far * far || !inView(dx, dz, d2, c)) continue; l.push([d2, (ci + a) + ',' + (cj + b)]); }
  l.sort((a, b) => a[0] - b[0]); const need = new Set(l.slice(0, SCOPE.pool.length).map(v => v[1])), free = []; for (const im of SCOPE.pool) { if (need.has(im.userData.key)) need.delete(im.userData.key); else free.push(im); } SCOPE.queue = [...need].map(k => [k, free.pop()]);
}
function streamChunks(G, px, pz, n) {
  const S = G.size, cx = Math.floor(px / S), cz = Math.floor(pz / S), key = cx + ',' + cz;
  if (key !== G.key) {
    G.key = key; const need = new Set(); for (let a = -G.R; a <= G.R; a++) for (let b = -G.R; b <= G.R; b++) if (Math.hypot(a, b) < G.R + 0.8) need.add((cx + a) + ',' + (cz + b));
    const free = []; for (const im of G.pool) { if (im.userData.key && need.has(im.userData.key)) need.delete(im.userData.key); else free.push(im); }
    const d = k => { const [a, b] = k.split(',').map(Number); return Math.hypot((a + 0.5) * S - px, (b + 0.5) * S - pz); }; G.queue = [...need].sort((a, b) => d(a) - d(b)).map(k => [k, free.pop()]);
  }
  while (n-- > 0 && G.queue.length) { const [k, im] = G.queue.shift(); if (!im) continue; const [a, b] = k.split(',').map(Number); fillGrass(im, a, b, G); }
}
function updateGrass(px, pz, all) {
  GRASS.uCenter.value.set(px, pz); { const P = GRASS.uPush.value; P[0].set(CW.pos.x, CW.pos.z, 0.5, 0.5); P[1].set(HS.pos.x, HS.pos.z, 0.8, 0.35); for (let i = 2; i < 12; i++) P[i].w *= 0.9965; }
  updateTiles(px, pz, all); streamChunks(GRASS, px, pz, all ? 999 : 3); streamChunks(CLUMP, px, pz, all ? 999 : 1); streamChunks(TUFT, px, pz, all ? 999 : 1); if (SCOPE.on) for (let i = 0; i < 2 && SCOPE.queue.length; i++) { const [k, im] = SCOPE.queue.shift(), [a, b] = k.split(',').map(Number); if (im) fillGrass(im, a, b, SCOPE); } if (all) VIEW.x = 1e9;
}

/* =====================================================================
   Trees and shrubs: grown from a branching skeleton, leaves on cards;
   far away each tree becomes a billboard rendered from its own model
   ===================================================================== */
const LEAF = {};
function leafTextures() {
  const K2 = Q.grass > 0.3 ? 2 : 1, alphaTex = (w, h, draw, fill) => alphaTex0(w * K2, h * K2, x => { x.scale(K2, K2); draw(x, w, h); }, fill);
  const twig = (x, x0, y0, x1, y1, w) => { x.strokeStyle = '#5b4a36'; x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo((x0 + x1) / 2 + (y1 - y0) * 0.1, (y0 + y1) / 2, x1, y1); x.stroke(); };
  const leafy = (seed, n, gold, fill, size = 1, gc = [205, 172, 58]) => alphaTex(512, 512, (x, w, h) => { const r = mulberry32(seed); for (let i = 0; i < 7; i++) twig(x, w / 2, h, w * (0.15 + 0.7 * r()), h * (0.1 + 0.4 * r()), 4); for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.pow(r(), 0.6) * w * 0.43, px = w / 2 + Math.cos(a) * d, py = h * 0.47 + Math.sin(a) * d, s = (17 + r() * 15) * size, k = r(), v = 0.6 + 0.5 * r(); x.save(); x.translate(px, py); x.rotate(r() * TAU); x.scale(1, 0.55 + 0.45 * r()); x.fillStyle = k < gold ? `rgb(${gc[0] * v | 0},${gc[1] * v | 0},${gc[2] * v | 0})` : `rgb(${(96 + 44 * k) * v | 0},${(128 + 20 * k) * v | 0},${(46 + 12 * k) * v | 0})`; x.beginPath(); x.moveTo(0, -s); x.bezierCurveTo(s * 0.5, -s * 0.5, s * 0.95, 0, s * 0.6, s * 0.5); x.quadraticCurveTo(s * 0.2, s * 0.62, 0, s * 0.48); x.quadraticCurveTo(-s * 0.2, s * 0.62, -s * 0.6, s * 0.5); x.bezierCurveTo(-s * 0.95, 0, -s * 0.5, -s * 0.5, 0, -s); x.fill(); x.save(); x.clip(); x.fillStyle = 'rgba(20,26,6,.22)'; x.fillRect(0, -s, s, s * 2); x.fillStyle = 'rgba(255,246,190,.10)'; x.fillRect(-s, -s, s * 0.7, s * 2); x.restore(); x.strokeStyle = `rgba(225,222,150,${0.42 * v})`; x.lineWidth = 1.1; x.beginPath(); x.moveTo(0, -s * 0.9); x.lineTo(0, s * 0.95); x.stroke(); x.lineWidth = 0.6; x.beginPath(); for (let q = -2; q < 3; q++) { x.moveTo(0, q * s * 0.2 + s * 0.12); x.lineTo(s * 0.42, q * s * 0.2 - s * 0.10); x.moveTo(0, q * s * 0.2 + s * 0.12); x.lineTo(-s * 0.42, q * s * 0.2 - s * 0.10); } x.stroke(); x.restore(); } }, fill);
  LEAF.cottonwood = leafy(11, 125, 0.16, '#76863a'); LEAF.autumn = leafy(14, 120, 0.72, '#a08a38'); LEAF.aspen = leafy(15, 170, 0.90, '#b89a3a', 0.72); LEAF.hazel = leafy(16, 110, 0.10, '#66782f', 0.95); LEAF.maple = leafy(17, 120, 0.82, '#7d4a2a', 0.75, [146, 76, 46]); LEAF.berry = leafy(18, 190, 0.05, '#4f6230', 0.55);
  LEAF.juniper = alphaTex(512, 512, (x, w, h) => { const r = mulberry32(12); for (let i = 0; i < 46; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.5, l = h * (0.35 + 0.5 * r()); let px = w / 2 + (r() - 0.5) * 60, py = h * 0.92, d = a; for (let k = 0; k < 26; k++) { d += (r() - 0.5) * 0.22; px += Math.cos(d) * l / 26; py += Math.sin(d) * l / 26; const v = 0.55 + 0.6 * r(), q = r(); x.strokeStyle = `rgb(${(90 + 30 * q) * v | 0},${(112 + 24 * q) * v | 0},${(66 + 18 * q) * v | 0})`; x.lineWidth = 5.5; x.lineCap = 'round'; for (const s of [-1, 1]) { const dd = d + s * (0.5 + r() * 0.5), ll = 12 + r() * 20 * (1 - k / 34); x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(dd) * ll, py + Math.sin(dd) * ll); x.stroke(); } if (r() < 0.05) { x.fillStyle = '#6f7fa0'; x.beginPath(); x.arc(px, py, 5, 0, 7); x.fill(); } } } }, '#4e6038');
  LEAF.pine = alphaTex(512, 512, (x, w, h) => { const r = mulberry32(13); for (let c = 0; c < 9; c++) { const a0 = c === 0 ? -Math.PI / 2 : -Math.PI / 2 + (r() - 0.5) * 2.4, l = c === 0 ? 0 : h * (0.18 + 0.28 * r()), cx = w / 2 + Math.cos(a0) * l, cy = h * 0.66 + Math.sin(a0) * l; twig(x, w / 2, h, cx, cy, 6); for (let i = 0; i < 130; i++) { const a = a0 + (r() - 0.5) * 4.2, ll = 62 + r() * 72, v = 0.55 + 0.6 * r(), q = r(); x.strokeStyle = `rgb(${(98 + 52 * q) * v | 0},${(128 + 32 * q) * v | 0},${(58 + 20 * q) * v | 0})`; x.lineWidth = 1.9; x.beginPath(); x.moveTo(cx, cy); x.quadraticCurveTo(cx + Math.cos(a) * ll * 0.6, cy + Math.sin(a) * ll * 0.6, cx + Math.cos(a + 0.1) * ll, cy + Math.sin(a + 0.1) * ll); x.stroke(); } } }, '#6a8243');
  // spruce: flat sprays, every twig feathered with short needles
  LEAF.fir = alphaTex(512, 512, (x, w, h) => { const r = mulberry32(19); x.lineCap = 'round'; const spray = (px, py, t, l, d) => { const n = Math.round(l / 5), dir = t; for (let i = 0; i < n; i++) { const nx = px + Math.cos(t) * l / n, ny = py + Math.sin(t) * l / n; x.strokeStyle = '#5a4632'; x.lineWidth = d ? 1.6 : 3.4 - 2 * i / n; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke(); px = nx; py = ny; t = dir + Math.sin(i * 0.09) * 0.10; if (d === 0 && i > 3 && i % 5 === 0) for (const q of [-1, 1]) spray(px, py, t + q * (0.72 + r() * 0.22), l * 0.46 * (1 - Math.pow(i / n, 1.3) * 0.85) * (0.7 + r() * 0.5), 1); const v = 0.62 + 0.55 * r(), y = r(), e = 8 + 4 * r(); for (const q of [-1, 1]) { x.strokeStyle = i > n - 4 ? `rgb(${150 * v | 0},${176 * v | 0},${104 * v | 0})` : `rgb(${(80 + 32 * y) * v | 0},${(116 + 26 * y) * v | 0},${(82 + 14 * y) * v | 0})`; x.lineWidth = 2.0; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(t + q * 0.9) * e, py + Math.sin(t + q * 0.9) * e); x.stroke(); } } }; spray(w / 2, h, -Math.PI / 2, h * 0.95, 0); spray(w / 2 - 6, h * 0.9, -Math.PI / 2 - 0.5, h * 0.55, 0); spray(w / 2 + 6, h * 0.86, -Math.PI / 2 + 0.54, h * 0.5, 0); }, '#5a7350');
  // Joshua tree: a ball of stiff daggers
  LEAF.joshua = alphaTex(512, 512, (x, w, h) => { const r = mulberry32(29), cy = h * 0.62; for (let i = 0; i < 190; i++) { const a = i < 60 ? Math.PI / 2 + (r() - 0.5) * 2.2 : -Math.PI / 2 + (r() - 0.5) * 4.0, l = w * (0.24 + 0.14 * r()) * (i < 60 ? 0.72 : 1), v = 0.55 + 0.6 * r(), old = i < 60, c = Math.cos(a), q = Math.sin(a), b = 5.4; const g = x.createLinearGradient(w / 2, cy, w / 2 + c * l, cy + q * l); g.addColorStop(0, old ? `rgb(${118 * v | 0},${98 * v | 0},${70 * v | 0})` : `rgb(${84 * v | 0},${98 * v | 0},${58 * v | 0})`); g.addColorStop(1, old ? `rgb(${150 * v | 0},${126 * v | 0},${92 * v | 0})` : `rgb(${138 * v | 0},${150 * v | 0},${98 * v | 0})`); x.fillStyle = g; x.beginPath(); x.moveTo(w / 2 - q * b, cy + c * b); x.lineTo(w / 2 + c * l, cy + q * l); x.lineTo(w / 2 + q * b, cy - c * b); x.fill(); } }, '#75804f');
  const shrub = (seed, cols, fill, n, lw, ll, tip) => alphaTex(512, 512, (x, w, h) => { const r = mulberry32(seed); for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.2, l = h * (0.5 + 0.42 * r()); let px = w / 2 + (r() - 0.5) * 90, py = h, d = a * 0.4 - Math.PI / 2 * 0.6; for (let k = 0; k < 22; k++) { d += (a - d) * 0.12 + (r() - 0.5) * 0.18; const nx = px + Math.cos(d) * l / 22, ny = py + Math.sin(d) * l / 22; x.strokeStyle = '#6a5b48'; x.lineWidth = 3.4 - k * 0.1; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke(); px = nx; py = ny; if (k > 4) for (let j = 0; j < 4; j++) { const v = 0.6 + 0.6 * r(), c = cols[Math.floor(r() * cols.length)], dd = d + (r() - 0.5) * 2.4, q = ll * (0.6 + r() * 0.8); x.strokeStyle = `rgb(${c[0] * v | 0},${c[1] * v | 0},${c[2] * v | 0})`; x.lineWidth = lw; x.lineCap = 'round'; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(dd) * q, py + Math.sin(dd) * q); x.stroke(); } } if (tip) for (let j = 0; j < 22; j++) { const v = 0.7 + 0.45 * r(); x.fillStyle = `rgb(${tip[0] * v | 0},${tip[1] * v | 0},${tip[2] * v | 0})`; x.beginPath(); x.arc(px + (r() - 0.5) * 46, py + (r() - 0.5) * 30, 3 + r() * 4, 0, 7); x.fill(); } } }, fill);
  LEAF.sage = shrub(21, [[142, 152, 124], [118, 132, 104], [160, 165, 138]], '#848d70', 26, 5.5, 19); LEAF.rabbit = shrub(22, [[120, 130, 74], [98, 114, 62]], '#8c8a48', 30, 3, 20, [222, 182, 52]); LEAF.dead = shrub(23, [[128, 108, 82], [104, 86, 66]], '#7a6750', 24, 2.2, 15);
}
function growTree(sp, seed) {
  const r = mulberry32(seed), P = [], N = [], U = [], I = [], IL = [], AB = [], cards = [], up = [0, 1, 0]; let szk = 1;
  const tube = (pts, rad, K, lev) => { const base = P.length / 3, off = r() * 9; let uu = null, run = off; pts.forEach((p, i) => { if (i) run += vlen(vsub(p, pts[i - 1])); const t = vnorm(vsub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])); uu = vnorm(vsub(uu || (Math.abs(t[1]) < 0.9 ? up : [1, 0, 0]), vmul(t, vdot(uu || (Math.abs(t[1]) < 0.9 ? up : [1, 0, 0]), t)))); const vv = vcross(t, uu); for (let k = 0; k < K; k++) { const a = k / K * TAU, n = vadd(vmul(uu, Math.cos(a)), vmul(vv, Math.sin(a))), fl = sp.flare && i < 4 && rad[0] > 0.12 ? 1 + 0.55 * Math.pow(1 - i / 4, 2) * (0.75 + 0.5 * Math.sin(a * 5 + seed)) : 1; P.push(...vmad(p, n, rad[i] * fl * (1 + 0.14 * Math.sin(a * 3 + i * 0.7) * (rad[i] > 0.06 ? 1 : 0)))); N.push(...n); U.push(rad[i], 0); AB.push(Math.cos(a) * rad[i], run, Math.sin(a) * rad[i]); } }); for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < K; k++) { const a = base + i * K + k, b = base + i * K + (k + 1) % K; I.push(a, b, a + K, b, b + K, a + K); } if (lev < 2) { const n = pts.length - 1, ks = K > 7 ? 2 : 1; for (let i = 0; i < n; i += 2) for (let k = 0; k < K; k += ks) { const e = base + Math.min(i + 2, n) * K, a = base + i * K + k, k2 = k + ks >= K ? 0 : k + ks, b = base + i * K + k2; IL.push(a, b, e + k, b, e + k2, e + k); } } }; // seen from afar: every second ring
  const grow = (p, d, len, rad, lev) => {
    const L = sp.levels[lev], n = L.seg, pts = [p.slice()], rs = [rad], dirs = [d]; let q = p.slice(), dd = d.slice();
    for (let i = 1; i <= n; i++) { dd = vnorm(vadd(dd, [(r() - 0.5) * L.wig, (r() - 0.5) * L.wig * 0.6 + L.trop, (r() - 0.5) * L.wig])); q = vmad(q, dd, len / n); pts.push(q.slice()); rs.push(Math.max(0.004, rad * (1 - (i / n) * (1 - L.taper)))); dirs.push(dd.slice()); }
    tube(pts, rs, L.K, lev);
    if (lev + 1 < sp.levels.length) {
      const C2 = sp.levels[lev + 1], m = Math.round(L.kids * (0.8 + 0.4 * r())); let phi = r() * TAU;
      for (let c = 0; c < m; c++) { const t = lerp(L.from, 1, (c + r() * 0.7) / m), u = t * n, i = Math.min(n - 1, Math.floor(u)), pp = vadd(pts[i], vmul(vsub(pts[i + 1], pts[i]), u - i)); phi += 2.4 + (r() - 0.5) * 0.7; const ax = dirs[i], s1 = vnorm(vcross(ax, Math.abs(ax[1]) < 0.95 ? up : [1, 0, 0])), s2 = vcross(ax, s1), side = vadd(vmul(s1, Math.cos(phi)), vmul(s2, Math.sin(phi))), ang = C2.ang * (0.75 + 0.5 * r()); if (sp.cone && lev === 0) szk = lerp(sp.sz0 ?? 1, sp.sz1 ?? 1, t); grow(pp, vnorm(vadd(vmul(ax, Math.cos(ang)), vmul(side, Math.sin(ang)))), len * C2.len * (0.7 + 0.5 * r()) * (sp.cone && lev === 0 ? lerp(sp.cone * 1.4, 0.10, Math.pow((t - L.from) / (1 - L.from), sp.conePow ?? 1)) : 1), Math.max(0.005, lerp(rs[i], rs[i + 1], u - i) * C2.rad), lev + 1); }
    }
    if (L.leaves) for (let c = 0; c < L.leaves; c++) { const t = 0.25 + 0.8 * r(), i = Math.min(n, Math.round(t * n)); cards.push([vadd(pts[i], [(r() - 0.5) * sp.card * 0.5, (r() - 0.35) * sp.card * 0.4, (r() - 0.5) * sp.card * 0.5]), dirs[i], szk * sp.card * (0.7 + 0.6 * r())]); }
  };
  grow([0, -0.25, 0], vnorm([(r() - 0.5) * sp.leanT, 1, (r() - 0.5) * sp.leanT]), sp.h, sp.r, 0);
  const wood = new THREE.BufferGeometry(); wood.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); wood.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); wood.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); wood.setAttribute('aB', new THREE.Float32BufferAttribute(AB, 3)); wood.setIndex(I);
  let leaf = null, leafLo = null; if (cards.length) { leaf = cardsGeo(cards, r, sp.cardUp ?? 0.5); leafLo = cardsGeo(cards.filter((_, i) => i % 5 < 2).map(([p, d, k]) => [p, d, k * 1.5]), r, sp.cardUp ?? 0.5); }
  const woodLo = new THREE.BufferGeometry(); for (const k in wood.attributes) woodLo.setAttribute(k, wood.attributes[k]); woodLo.setIndex(IL); // middle distance: trunk and main limbs, fewer but larger leaf clusters
  return { wood, leaf, woodLo, leafLo, box: new THREE.Box3().setFromBufferAttribute(wood.attributes.position).expandByScalar(sp.card * 0.5) };
}
function cardsGeo(cards, r, upK) { // two crossed quads per cluster; normals bulge from the crown centre so the canopy shades as one volume
  const P = [], N = [], U = [], I = [], Cc = []; let c = [0, 0, 0]; for (const [p] of cards) c = vadd(c, p); c = vmul(c, 1 / cards.length); let R = 0; for (const [p] of cards) R = Math.max(R, vlen(vsub(p, c)));
  for (const [p, d, s] of cards) {
    const ax = vnorm(vadd(vmul(d, 1 - upK), vadd([0, upK, 0], [(r() - 0.5) * 0.9, (r() - 0.5) * 0.5, (r() - 0.5) * 0.9]))), o = vsub(p, c), dep = clamp(vlen(o) / R, 0, 1), v = lerp(0.42, 1.0, Math.pow(dep, 1.3)) * (0.85 + 0.3 * r()) * lerp(0.82, 1.06, clamp(o[1] / R * 0.5 + 0.5, 0, 1)), hue = r(); let a0 = r() * TAU;
    for (let q = 0; q < 2; q++, a0 += Math.PI / 2 + (r() - 0.5) * 0.5) { const s1 = vnorm(vcross(ax, Math.abs(ax[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0])), s2 = vcross(ax, s1), sd = vadd(vmul(s1, Math.cos(a0)), vmul(s2, Math.sin(a0))), b = P.length / 3; for (const [u, w] of [[-0.5, -0.35], [0.5, -0.35], [0.5, 0.65], [-0.5, 0.65]]) { const pp = vadd(p, vadd(vmul(sd, u * s), vmul(ax, w * s))); P.push(...pp); N.push(...vnorm(vadd(vmul(vnorm(vsub(pp, c)), 1), [0, 0.35, 0]))); U.push(u + 0.5, w + 0.35); Cc.push(v * lerp(0.92, 1.12, hue), v, v * lerp(1.05, 0.85, hue)); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I); return g;
}
function leafMaterial(map, trans = 0.5, flutter = 1, full = 0.22) { // full: how much thin leaves fill out with distance
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: 0.36, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.72 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = FXU.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime; ${WIND_GLSL}`).replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 ip = instanceMatrix[3].xyz; vec2 wd = windAt(ip.xz + position.xz * 0.3, uTime) * ${flutter.toFixed(2)}; transformed.xz += wd * 0.013 * position.y; transformed += vec3(sin(uTime * 3.1 + position.x * 5.0 + ip.x), sin(uTime * 2.7 + position.z * 4.0), sin(uTime * 3.7 + position.y * 5.0)) * 0.016 * length(wd);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
      .replace('#include <alphatest_fragment>', `if (length(vViewPosition) < 0.9 + 0.7 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard; // leaves right in front of the lens\n{ vec2 ts = vec2(textureSize(map, 0)) * fwidth(vMapUv); float lod = max(0.0, log2(max(ts.x, ts.y))); diffuseColor.a *= 1.0 + lod * ${full.toFixed(2)}; }\n#include <alphatest_fragment>`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{ float bl = max(0.0, -dot(normal, directionalLights[0].direction)) * 0.6 + pow(max(dot(normalize(vViewPosition), -directionalLights[0].direction), 0.0), 4.0) * 0.40; reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.05, 1.12, 0.55) * directionalLights[0].color * gShadow * bl * ${(trans * 0.318).toFixed(3)}; }
#endif`);
  };
  m.customProgramCacheKey = () => 'leaf' + trans + flutter + full; return m;
}
// bark is painted along each limb (attribute aB = around, along, around), so the grain follows bends and side branches
const alongLimb = m => { const f = m.onBeforeCompile; m.onBeforeCompile = sh => { f(sh); sh.vertexShader = sh.vertexShader.replace('varying vec3 vRest;', 'varying vec3 vRest; attribute vec3 aB;').replace('vRest = position;', 'vRest = aB;'); }; return m; };
const WARP = 'vec3 Q = P + (vec3(nz(P, 4.0), nz(P + 5.0, 4.0), nz(P + 9.0, 4.0)) - 0.5) * 0.09;';
/* Bark: plates or ridges with deep cracks between them. plate(q) returns how far a point is from the nearest crack (0 in the crack)
   and a number of its plate; the cell grid is stretched along the limb, so plates are long. f: plates per metre round the trunk, st: how
   many times longer than wide, flake: share of thin scales lying on the plates, tint: how much plates differ in colour */
const PLATES_GLSL = `
vec3 bH3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
vec2 plate(vec3 p){ vec3 i = floor(p - 0.5), f = p - i; float a = 9.0, b = 9.0, id = 0.0;
  for (int k = 0; k < 8; k++) { vec3 c = vec3(float(k & 1), float((k >> 1) & 1), float(k >> 2)), h = bH3(i + c); vec3 d = c + 0.5 + (h - 0.5) * 0.8 - f; float q = dot(d, d); if (q < a) { b = a; a = q; id = h.x; } else if (q < b) b = q; }
  return vec2(sqrt(b) - sqrt(a), id); }`;
const barkM = (a, b, f, o = {}) => alongLimb(noisy(new THREE.MeshStandardMaterial({ roughness: 0.97 }), `
  float px = max(length(dFdx(P)), length(dFdy(P))), lod = 1.0 - smoothstep(0.25, 0.9, px * ${f.toFixed(1)}), lod2 = 1.0 - smoothstep(0.15, 0.6, px * ${(f * 5).toFixed(1)});
  vec3 W = (vec3(nz(P * vec3(1.0, 0.45, 1.0), 13.0), nz(P * vec3(1.0, 0.45, 1.0) + 5.0, 13.0), nz(P * vec3(1.0, 0.45, 1.0) + 9.0, 13.0)) - 0.5) * 0.055 + (vec3(nz(P, 52.0), nz(P + 3.0, 52.0), nz(P + 6.0, 52.0)) - 0.5) * 0.016;
  vec3 Q = (P + W * vec3(1.0, 1.6, 1.0)) * ${f.toFixed(1)}; vec2 c1 = plate(Q * vec3(1.0, ${(1 / (o.st || 4)).toFixed(3)}, 1.0)), c2 = plate(Q * vec3(2.3, ${(2.3 / (o.st || 4) * 1.3).toFixed(3)}, 2.3) + 17.0);
  float fib = nz(P * vec3(1.0, 0.09, 1.0) + 3.0, 150.0), gr = nz(P, 330.0), big = fbm3(P + 4.0, 1.5), fl = nz(P * vec3(1.0, 0.55, 1.0) + 8.0, ${(f * 3.2).toFixed(1)});
  float cx = c1.x + (fib - 0.5) * 0.09 + (gr - 0.5) * 0.05, deep = smoothstep(-0.01, 0.13, cx) * 0.62 + 0.38 * smoothstep(0.08, 0.55, cx), fine = smoothstep(0.0, 0.16, c2.x + (gr - 0.5) * 0.10), step3 = floor(fl * 7.0) / 7.0, edge = smoothstep(0.0, 0.22, fract(fl * 7.0));
  float top = deep * mix(0.74, 1.0, fine), v = mix(0.62, 1.18, c1.y * ${(o.tint ?? 0.6).toFixed(2)} + c2.y * ${(1 - (o.tint ?? 0.6)).toFixed(2)}) * mix(0.72, 1.24, fib) * mix(1.0, mix(0.80, 1.12, step3) * mix(0.78, 1.0, edge), ${(o.flake ?? 0.5).toFixed(2)});
  vec3 k = mix(${a}, ${b}, ${(o.soft ?? 0.14).toFixed(2)} + ${(1 - (o.soft ?? 0.14)).toFixed(2)} * smoothstep(0.02, 0.95, top)) * v * mix(0.80, 1.14, big) * mix(0.88, 1.10, gr); k = mix(k, vec3(dot(k, vec3(0.33))) * vec3(1.04, 1.0, 0.92), 0.30 * c2.y);
  k = mix(mix(${a}, ${b}, 0.62) * mix(0.80, 1.14, big) * mix(0.8, 1.15, fib), k, max(lod, 0.25)); float lich = smoothstep(0.66, 0.74, nz(P + 12.0, 9.0) * 0.6 + gr * 0.12 + nz(P + 2.0, 40.0) * 0.28) * top; diffuseColor.rgb = mix(k, vec3(0.20, 0.21, 0.155), lich * ${(o.lichen ?? 0.35).toFixed(2)});
  gH = (deep * ${(0.20 / f * (o.depth || 1)).toFixed(4)} + fine * deep * ${(0.050 / f).toFixed(4)} + step3 * ${(0.06 / f * (o.flake ?? 0.5)).toFixed(4)}) * lod + (fib * 0.0016 + gr * 0.0006) * lod2;`, PLATES_GLSL));
const deadM = () => alongLimb(noisy(new THREE.MeshStandardMaterial({ roughness: 0.92 }), `${WARP} float fib = nz(Q * vec3(1.0, 0.035, 1.0), 95.0), f2 = nz(Q * vec3(1.0, 0.05, 1.0) + 3.0, 240.0), v = nz(Q * vec3(1.0, 0.10, 1.0) + 8.0, 22.0), big = fbm3(P, 1.3);
  float c1 = 1.0 - smoothstep(0.004, 0.030, abs(nz(Q * vec3(1.0, 0.045, 1.0) + 5.0, 21.0) - 0.5)), c2 = 1.0 - smoothstep(0.004, 0.040, abs(nz(Q * vec3(1.0, 0.06, 1.0) + 2.0, 47.0) - 0.5));
  vec3 k = mix(vec3(0.215, 0.180, 0.145), vec3(0.455, 0.415, 0.360), clamp(fib * 0.55 + v * 0.35 + f2 * 0.2 - 0.05, 0.0, 1.0)) * mix(0.75, 1.18, big);
  float old = smoothstep(0.555, 0.60, nz(Q * vec3(1.0, 0.35, 1.0) + 19.0, 3.4)), ob = nz(Q * vec3(1.0, 0.2, 1.0), 30.0); k = mix(k, mix(vec3(0.075, 0.055, 0.040), vec3(0.215, 0.165, 0.120), ob), old * 0.92); // bark that has not fallen off yet
  diffuseColor.rgb = k * (1.0 - 0.62 * c1) * (1.0 - 0.35 * c2); gH = fib * 0.003 + old * (0.012 + ob * 0.010) - c1 * 0.010 - c2 * 0.003;`));
const aspenM = () => alongLimb(noisy(new THREE.MeshStandardMaterial({ roughness: 0.85 }), `${WARP} float a = fbm3(P, 3.0), s = nz(Q * vec3(0.40, 5.5, 0.40), 7.0), s2 = nz(Q * vec3(0.45, 6.0, 0.45) + 4.0, 21.0), s3 = nz(P * vec3(0.6, 5.0, 0.6) + 2.0, 60.0), eye = smoothstep(0.71, 0.75, nz(Q * vec3(0.9, 1.7, 0.9) + 9.0, 7.0) + (s3 - 0.5) * 0.06), sc = max(smoothstep(0.66, 0.72, s + (s3 - 0.5) * 0.08), max(smoothstep(0.66, 0.71, s2) * 0.75, smoothstep(0.62, 0.70, s3) * 0.35));
  diffuseColor.rgb = mix(mix(vec3(0.50, 0.485, 0.40), vec3(0.68, 0.665, 0.585), a), vec3(0.060, 0.052, 0.045), clamp(sc * 0.85 + eye, 0.0, 1.0)); gH = -sc * 0.006 + eye * 0.008 + a * 0.003;`));
const SPECIES = {
  cottonwood: { h: 6.2, r: 0.36, leanT: 0.25, flare: 1, card: 1.02, cardUp: 0.4, trans: 0.62, bark: () => barkM('vec3(0.050,0.041,0.033)', 'vec3(0.262,0.228,0.188)', 20, { st: 7.5, flake: 0.35, depth: 1.2, tint: 0.35 }), levels: [{ seg: 9, wig: 0.22, trop: 0.03, taper: 0.52, K: 12, kids: 8, from: 0.33 }, { seg: 7, wig: 0.34, trop: 0.07, taper: 0.35, K: 7, kids: 7, from: 0.25, ang: 0.85, len: 0.72, rad: 0.58, leaves: 2 }, { seg: 4, wig: 0.5, trop: 0.02, taper: 0.3, K: 4, kids: 4, from: 0.2, ang: 0.85, len: 0.44, rad: 0.5, leaves: 9 }, { seg: 3, wig: 0.6, trop: -0.06, taper: 0.3, K: 3, kids: 0, from: 0, ang: 0.8, len: 0.5, rad: 0.5, leaves: 3 }] },
  juniper: { h: 2.5, r: 0.20, leanT: 0.5, flare: 1, card: 0.62, cardUp: 0.75, trans: 0.22, bark: () => barkM('vec3(0.070,0.048,0.036)', 'vec3(0.285,0.228,0.180)', 46, { st: 16, flake: 0.25, tint: 0.3, soft: 0.3 }), levels: [{ seg: 7, wig: 0.5, trop: 0.02, taper: 0.4, K: 9, kids: 13, from: 0.10 }, { seg: 5, wig: 0.5, trop: 0.10, taper: 0.3, K: 5, kids: 7, from: 0.2, ang: 1.0, len: 0.62, rad: 0.5, leaves: 5 }, { seg: 3, wig: 0.5, trop: 0.10, taper: 0.3, K: 3, kids: 0, from: 0, ang: 0.8, len: 0.42, rad: 0.5, leaves: 7 }] },
  pine: { h: 14, r: 0.30, leanT: 0.06, flare: 1, cone: 1, card: 1.12, cardUp: 0.3, trans: 0.25, bark: () => barkM('vec3(0.042,0.028,0.021)', 'vec3(0.272,0.178,0.122)', 10, { st: 2.6, flake: 1, tint: 0.55, lichen: 0.15 }), levels: [{ seg: 12, wig: 0.06, trop: 0.02, taper: 0.12, K: 11, kids: 46, from: 0.30 }, { seg: 5, wig: 0.2, trop: -0.015, taper: 0.3, K: 5, kids: 5, from: 0.3, ang: 1.45, len: 0.235, rad: 0.34, leaves: 4 }, { seg: 3, wig: 0.3, trop: 0.05, taper: 0.3, K: 3, kids: 0, from: 0, ang: 0.8, len: 0.45, rad: 0.5, leaves: 3 }] },
  snag: { h: 4.6, r: 0.22, leanT: 0.35, flare: 1, card: 0.3, trans: 0, bark: deadM, levels: [{ seg: 9, wig: 0.32, trop: 0, taper: 0.25, K: 16, kids: 8, from: 0.35 }, { seg: 6, wig: 0.55, trop: 0.08, taper: 0.2, K: 8, kids: 4, from: 0.3, ang: 0.95, len: 0.5, rad: 0.5 }, { seg: 4, wig: 0.7, trop: 0.05, taper: 0.2, K: 5, kids: 0, from: 0, ang: 0.8, len: 0.5, rad: 0.5 }] },
};
SPECIES.autumn = { ...SPECIES.cottonwood };   // same tree, leaves turned
SPECIES.aspen = { ...SPECIES.cottonwood, h: 8.4, r: 0.15, leanT: 0.10, card: 0.80, cardUp: 0.4, bark: aspenM, levels: [{ seg: 10, wig: 0.10, trop: 0.02, taper: 0.22, K: 11, kids: 20, from: 0.36 }, { seg: 5, wig: 0.35, trop: 0.08, taper: 0.3, K: 5, kids: 5, from: 0.25, ang: 1.0, len: 0.25, rad: 0.42, leaves: 4 }, { seg: 3, wig: 0.5, trop: 0.0, taper: 0.3, K: 3, kids: 0, from: 0, ang: 0.8, len: 0.5, rad: 0.5, leaves: 5 }] };
SPECIES.pine = { ...SPECIES.pine, h: 19, r: 0.36, card: 1.5, cone: 1, conePow: 2.2, sz0: 1, sz1: 0.62, cardUp: 0.35, levels: [{ seg: 14, wig: 0.06, trop: 0.02, taper: 0.12, K: 13, kids: 34, from: 0.38 }, { seg: 6, wig: 0.34, trop: 0.05, taper: 0.3, K: 5, kids: 5, from: 0.45, ang: 1.36, len: 0.19, rad: 0.32, leaves: 3 }, { seg: 3, wig: 0.3, trop: 0.09, taper: 0.3, K: 3, kids: 0, from: 0, ang: 0.8, len: 0.42, rad: 0.5, leaves: 4 }] }; // ponderosa: bare red trunk, crown high up
SPECIES.fir = { h: 16, r: 0.25, leanT: 0.02, flare: 1, cone: 1, conePow: 0.92, sz0: 1.12, sz1: 0.42, card: 1.45, cardUp: 0, trans: 0.20, bark: () => barkM('vec3(0.048,0.039,0.032)', 'vec3(0.188,0.158,0.130)', 34, { st: 2.4, flake: 0.8, depth: 0.7, lichen: 0.6, soft: 0.42 }), levels: [{ seg: 12, wig: 0.02, trop: 0.02, taper: 0.06, K: 10, kids: 84, from: 0.05 }, { seg: 6, wig: 0.10, trop: -0.05, taper: 0.25, K: 4, kids: 3, from: 0.25, ang: 1.66, len: 0.20, rad: 0.30, leaves: 5 }, { seg: 2, wig: 0.2, trop: -0.03, taper: 0.3, K: 3, kids: 0, from: 0, ang: 0.7, len: 0.42, rad: 0.5, leaves: 2 }] };
SPECIES.joshua = { h: 2.3, r: 0.19, leanT: 0.16, flare: 0, card: 0.82, cardUp: 0.25, trans: 0.15, bark: () => barkM('vec3(0.075,0.056,0.040)', 'vec3(0.290,0.235,0.175)', 30, { st: 3.2, flake: 0.8, lichen: 0, soft: 0.36 }), levels: [{ seg: 7, wig: 0.16, trop: 0.02, taper: 0.72, K: 11, kids: 4, from: 0.62 }, { seg: 5, wig: 0.35, trop: 0.10, taper: 0.8, K: 8, kids: 3, from: 0.55, ang: 0.85, len: 0.62, rad: 0.78, leaves: 5 }, { seg: 4, wig: 0.35, trop: 0.14, taper: 0.8, K: 7, kids: 0, from: 0, ang: 0.85, len: 0.72, rad: 0.82, leaves: 6 }] };
const TREES = { kinds: [] };
function bakeImpostor(wood, leaf, wm, lmap, box) {
  const S = Q.grass > 0.3 ? 512 : 256, hw = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z), h = box.max.y + 0.2, rt = new THREE.WebGLRenderTarget(S, S, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.NoColorSpace, type: THREE.HalfFloatType }), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-hw, hw, h, -0.2, 0.1, 200); cam.position.set(0, 0, 80);
  const w = new THREE.Mesh(wood, wm.clone()); w.material.onBeforeCompile = wm.onBeforeCompile; w.material.customProgramCacheKey = wm.customProgramCacheKey; sc.add(w); if (leaf) sc.add(new THREE.Mesh(leaf, new THREE.MeshBasicMaterial({ map: lmap, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide }))); sc.add(new THREE.AmbientLight(0xffffff, Math.PI));
  const tm = renderer.toneMapping, cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(); renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(rt); renderer.setClearColor(0x2e3a1c, 0); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(null); renderer.setClearColor(cc, ca); renderer.toneMapping = tm;
  // a second picture keeps which way bark and leaves face, so that distant crowns take the light from the right side
  const rn = new THREE.WebGLRenderTarget(S / 2, S / 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), nm = t => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: t } }, vertexShader: 'varying vec2 vU; varying vec3 vN; void main(){ vU = uv; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec2 vU; varying vec3 vN; uniform sampler2D map; void main(){ ${t ? 'if (texture2D(map, vU).a < 0.4) discard;' : ''} gl_FragColor = vec4(normalize(vN) * 0.5 + 0.5, 1.0); }` }); sc.children[0].material = nm(null); if (leaf) sc.children[1].material = nm(lmap); renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(rn); renderer.setClearColor(0x80a0c0, 0); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(null); renderer.setClearColor(cc, ca); renderer.toneMapping = tm;
  return { tex: rt.texture, nrm: rn.texture, hw, h };
}
function impostorMaterial({ tex, nrm, hw, h }, depth) {
  const m = depth ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.35 }) : new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.35, roughness: 0.9, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    if (!depth) { sh.uniforms.tNr = { value: nrm }; sh.uniforms.uLB = LANDTEX.uB; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vIp;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvIp = instanceMatrix[3].xz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vIp; uniform sampler2D tNr; uniform sampler2D uLB;`); }
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed; { vec3 rt = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0])); float sc = length(instanceMatrix[1].xyz); transformed = (rt * position.x * ${hw.toFixed(3)} + vec3(0.0, position.y * ${(h + 0.2).toFixed(3)} - 0.2, 0.0)) * sc; }`)
      .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(transformed + instanceMatrix[3].xyz, 1.0); gl_Position = projectionMatrix * mvPosition;').replace('#include <worldpos_vertex>', '#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\n vec4 worldPosition = vec4(transformed + instanceMatrix[3].xyz, 1.0);\n#endif');
    if (!depth) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', `float faceDirection = 1.0; vec3 normal = normalize(texture2D(tNr, vMapUv).xyz - 0.5 + vec3(0.0, 0.03, 0.10)); vec3 nonPerturbedNormal = normal; gBaked = mix(0.45, 1.0, smoothstep(0.10, 0.75, vMapUv.y + texture2D(uLB, vIp * ${LANDTEX.inv.toExponential(6)} + 0.5).a * 0.6 - 0.2));`);
  };
  m.customProgramCacheKey = () => 'imp' + depth + hw + h; return m;
}
function addKind(name, seed, list) {
  if (!list.length) return;
  const sp = SPECIES[name], T = growTree(sp, seed), bark = sp.mat || (sp.mat = sp.bark()), lm = T.leaf ? (sp.lm || (sp.lm = leafMaterial(LEAF[name], sp.trans, 1, sp.cone ? 0.10 : 0.22))) : null, imp = bakeImpostor(T.wood, T.leaf, bark, LEAF[name], T.box), cap = n => Math.min(list.length, n);
  const mk = (g, m, n, small) => { const im = new THREE.InstancedMesh(g, m, n); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.count = 0; im.userData.near = 0; shadowRule(im, small); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im); return im; };
  const K = { name, list, wood: mk(T.wood, bark, cap(Q.full3d)), leaf: lm ? mk(T.leaf, lm, cap(Q.full3d)) : null, midW: mk(T.woodLo, bark, cap(Q.mid3d + 90)), midL: lm ? mk(T.leafLo, lm, cap(Q.mid3d + 90)) : null, far: null, tall: T.box.max.y, wide: (T.box.max.x - T.box.min.x) / 2 }, q = new THREE.PlaneGeometry(2, 1); q.translate(0, 0.5, 0);
  K.far = mk(q, impostorMaterial(imp, false), list.length); K.far.customDepthMaterial = impostorMaterial(imp, true); K.far.receiveShadow = false;
  for (const t of list) { const y = heightAt(t.x, t.z); t.m = new THREE.Matrix4().compose(new V3(t.x, y, t.z), new Q4().setFromAxisAngle(AY, t.a), new V3(t.s, t.s * t.sy, t.s)); const rr = sp.r * t.s * 0.9; COL.circle(t.x, t.z, Math.max(0.16, rr), y + sp.h * t.s * 1.2, 'tree'); }
  K.leafy = !['juniper', 'pine', 'fir', 'joshua', 'snag'].includes(name); TREES.kinds.push(K);
}
const TB = { near: new Int32Array(64), mid: new Int32Array(64) };
/* full model close by, a lighter 3D model further on, pictures behind that. In a thick forest, where one tree hides the next,
   the number of 3D trees is limited and the borders move closer; through the sights they move away */
function updateTrees() {
  const F = Q.fogFar || 1e9, D2 = Math.min(Q.treeFar[1], F + 8), zm = VIEW.zoom, h = TB.mid; h.fill(0);
  for (const K of TREES.kinds) for (const t of K.list) {
    const dx = t.x - VIEW.x, dz = t.z - VIEW.z, d2 = dx * dx + dz * dz; t.e = -1; t.n = d2 < 14400 && hitsNear(t.x, t.z); if (d2 > 4900 && !t.n && !inView(dx, dz, d2, VIEW.cw)) continue;
    const d = Math.sqrt(d2), see = inView(dx, dz, d2, VIEW.c); if (d > F + 8) continue; t.e = d2 < 4900 && !see ? Math.max(d, Q.treeFar[0] + 0.1) : see ? d / zm : d; if (t.n && !see && t.e > 70) t.e = 70; if (t.e < D2) h[(t.e / D2 * 64) | 0]++;
  }
  let a = 0, i = 0, e1 = Q.treeFar[0], e2 = D2; for (; i < 64; i++) { a += h[i]; if (a > Q.full3d) { e1 = Math.min(e1, Math.max(12, i / 64 * D2)); break; } } for (a = 0, i = 0; i < 64; i++) { a += h[i]; if (a > Q.mid3d) { e2 = Math.max(70.5, i / 64 * D2); break; } } TREES.e1 = e1; TREES.e2 = e2;
  for (const K of TREES.kinds) {
    let n = 0, m = 0, f = 0; const N = K.wood.instanceMatrix.count, M2 = K.midW.instanceMatrix.count;
    for (let pass = 0; pass < 2; pass++) {
      for (const t of K.list) {
        if (t.e < 0 || t.n !== (pass === 0)) continue;
        if (t.e < e1 && n < N) { K.wood.setMatrixAt(n, t.m); if (K.leaf) K.leaf.setMatrixAt(n, t.m); n++; }
        else if (t.e < e2 && m < M2) { K.midW.setMatrixAt(m, t.m); if (K.midL) K.midL.setMatrixAt(m, t.m); m++; }
        else K.far.setMatrixAt(f++, t.m);
      }
      if (pass === 0) { K.wood.userData.near = n; if (K.leaf) K.leaf.userData.near = n; K.midW.userData.near = m; if (K.midL) K.midL.userData.near = m; K.far.userData.near = 0; }
    }
    for (const [im, c] of [[K.wood, n], [K.leaf, n], [K.midW, m], [K.midL, m], [K.far, f]]) if (im) { im.count = c; im.visible = c > 0; im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, c * 16); im.instanceMatrix.needsUpdate = true; }
  }
}
const blockedAt = (x, z, pad) => trailDist(x, z) < 2.2 + pad || onSite(x, z, pad * 0.5) || Math.hypot(x + 10, z + 4) < 5.5 + pad || Math.abs(x - CORRAL.cx) < CORRAL.hx + 1 + pad && Math.abs(z - CORRAL.cz) < CORRAL.hz + 1 + pad || Math.hypot(x - CABIN.x, z - CABIN.z) < 6 + pad || Math.hypot(x - RANGE.x, z - RANGE.z) < 5 + pad || (x > -14 && x < 9 && Math.abs(z + 11 + (x + 12) * 0.2) < 5) || waterDepth(x, z) > 0.02;
function plantTrees() {
  leafTextures(); const r = mulberry32(404), kinds = { cottonwood: [[], []], autumn: [[], []], aspen: [[], []], juniper: [[], [], []], pine: [[], [], []], fir: [[], [], []], joshua: [[], [], []], snag: [[]] }, near = new Map(), ck = (x, z) => tKey(Math.floor(x / 12), Math.floor(z / 12));
  const put = (k, x, z, s, sy = 1) => { if (k === 'cottonwood' && vnoise(x * 0.05, 7, z * 0.05) > 0.56) k = 'autumn'; const v = kinds[k]; v[Math.floor(r() * v.length)].push({ x, z, s, sy, a: r() * TAU, e: 0, n: false }); const q = ck(x, z); if (!near.has(q)) near.set(q, []); near.get(q).push([x, z]); };
  const free = (x, z, d) => { if (blockedAt(x, z, 1.3)) return false; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = near.get(ck(x + i * 12, z + j * 12)); if (l) for (const [a, b] of l) if ((a - x) ** 2 + (b - z) ** 2 < d * d) return false; } return true; };
  // composed around the homestead and the water hole
  for (const [k, x, z, s] of [['cottonwood', -38, -7, 1.35], ['cottonwood', -35.5, -25.5, 1.1], ['juniper', -20, -22, 1.25], ['juniper', 3, 8, 1.15], ['juniper', 12.5, -21.5, 1.3], ['snag', 17, 3.5, 1.2], ['juniper', -2, 17, 1.4], ['cottonwood', 21, -33, 1.25], ['cottonwood', 26, -54, 1.4], ['cottonwood', 52, -19, 1.2], ['cottonwood', 60, -44, 1.45], ['cottonwood', 43, -59, 1.15], ['juniper', 24, 14, 1.2], ['pine', -47, -32, 0.85], ['pine', -53, -20, 0.95]]) if (waterDepth(x, z) < 0.02) put(k, x, z, s);
  const T = Math.round(4300 * Q.trees);
  for (let i = 0, t = 0; i < T && t < T * 7; t++) {
    const a = r() * TAU, d = 22 + Math.pow(r(), 0.56) * 850, x = Math.cos(a) * d, z = Math.sin(a) * d, gr = vnoise(x * 0.011 + 3, 5, z * 0.011), n = normalAt(x, z, 1.5), u = r(), des = desertAt(x, z), wood = woodAt(x, z); if (n.y < 0.80) continue;
    const wash = 1 - Math.abs(vnoise(x * 0.0075 + 31, 4.4, z * 0.0075) * 2 - 1); let k, p, sep, s = 0.8 + r() * 0.65;
    if (u < des) { if (r() < 0.10) { k = 'snag'; p = 0.12; sep = 16; } else if (r() < 0.75) { k = 'joshua'; p = smoothstep(0.42, 0.70, vnoise(x * 0.014 + 40, 4, z * 0.014)) * 0.34; sep = 7; s = 0.75 + r() * 0.7; } else { k = 'juniper'; p = 0.08; sep = 9; s = 0.6 + r() * 0.5; } }
    else if (u > 1 - wood) { // tall timber with glades; aspens where it is open, spruce in the shade and higher up
      const gl = vnoise(x * 0.020, 1.1, z * 0.020), hi = heightAt(x, z) / 45, mix = vnoise(x * 0.017 + 70, 2, z * 0.017) + (hi - 0.4) * 0.35; p = 1 - 0.93 * smoothstep(0.56, 0.68, gl); sep = 4.3; const v = r();
      if (mix < 0.34 && gl > 0.42) { k = 'aspen'; sep = 3.0; s = 0.8 + r() * 0.7; } else if (mix > 0.54 + (v - 0.5) * 0.2) { k = 'fir'; sep = 3.7; s = v < 0.28 ? 0.18 + r() * 0.28 : 0.65 + r() * 0.65; } else if (v < 0.03) { k = 'snag'; s = 1.1 + r() * 0.7; } else { k = 'pine'; sep = 4.8; s = v < 0.14 ? 0.25 + r() * 0.2 : 0.75 + r() * 0.5; }
    } else if (wash > 0.80 && d > 60) { k = 'cottonwood'; p = 0.55; sep = 6.5; } else if (d > 45 && vnoise(x * 0.018 + 11, 9, z * 0.018) > 0.68) { k = 'aspen'; p = 0.6; sep = 3.4; } else if (r() < 0.04) { k = 'snag'; p = 0.4; sep = 14; } else { k = 'juniper'; p = Math.pow(gr, 2.2) * 0.9; sep = 4.2; s = 0.65 + r() * 0.65; }
    if (r() > p || !free(x, z, sep * Math.min(1, 0.5 + s * 0.5))) continue; put(k, x, z, s, 0.88 + r() * 0.3); i++;
  }
  // the forest proper: a second pass that only looks there
  for (let i = 0, t = 0, N = Math.round(9500 * Q.trees); i < N && t < N * 9; t++) {
    const x = -780 + r() * 1260, z = -780 + r() * 1180, wood = woodAt(x, z); if (wood < 0.25 || r() > wood || normalAt(x, z, 1.5).y < 0.78) continue;
    const gl = vnoise(x * 0.020, 1.1, z * 0.020), mix = vnoise(x * 0.017 + 70, 2, z * 0.017) + (heightAt(x, z) / 45 - 0.4) * 0.35, v = r(); if (r() > 1 - 0.95 * smoothstep(0.60, 0.70, gl)) continue; let k = 'pine', sep = 4.0, s = v < 0.22 ? 0.22 + r() * 0.25 : 0.7 + r() * 0.5;
    if (mix < 0.36 && gl > 0.40) { k = 'aspen'; sep = 2.6; s = 0.6 + r() * 0.8; } else if (mix > 0.50 + (v - 0.5) * 0.25) { k = 'fir'; sep = 3.1; s = v < 0.40 ? 0.16 + r() * 0.30 : 0.6 + r() * 0.65; } else if (v > 0.975) { k = 'snag'; s = 1 + r() * 0.8; }
    if (!free(x, z, sep * Math.min(1, 0.45 + s * 0.5))) continue; put(k, x, z, s, 0.88 + r() * 0.3); i++;
  }
  let s = 1; for (const k in kinds) for (const l of kinds[k]) addKind(k, 100 + 17 * s++, l);
}
function plantShrubs() {
  const r = mulberry32(17), m4 = new THREE.Matrix4(), q = new Q4(), cl = new THREE.Color();
  const bush = (seed, n, card, w, h, up) => { const rr = mulberry32(seed), cards = []; for (let i = 0; i < n; i++) { const a = rr() * TAU, d = Math.sqrt(rr()) * w, y = h * (0.15 + 0.5 * rr()) * (1 - 0.55 * (d / w) ** 2); cards.push([[Math.cos(a) * d * 0.8, y, Math.sin(a) * d * 0.8], vnorm([Math.cos(a) * d / w * 1.1, 0.9, Math.sin(a) * d / w * 1.1]), card * (0.75 + 0.5 * rr())]); } return cardsGeo(cards, rr, up); };
  const lay = (geo, mat, list, sight = 190, shadow = SH_SMALL) => { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([x, z, s, sy = 1, turn], i) => { m4.compose(_v1.set(x, heightAt(x, z) - 0.02, z), q.setFromAxisAngle(AY, turn ?? r() * TAU), _v2.set(s, s * sy, s)); im.setMatrixAt(i, m4); const v = 0.95 + r() * 0.5; im.setColorAt(i, cl.setRGB(v * (0.95 + r() * 0.1), v, v * (0.92 + r() * 0.12))); }); im.castShadow = shadow; im.receiveShadow = true; scene.add(im); scatter(im, sight); return im; };
  const spread = (n, d0, d1, pw, f, pad = 0) => { const l = []; for (let i = 0, t = 0; i < n && t < n * 6; t++) { const a = r() * TAU, d = d0 + Math.pow(r(), pw) * d1, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) > 800 || Math.abs(z) > 800 || blockedAt(x, z, pad) || r() > f(x, z, desertAt(x, z), woodAt(x, z))) continue; l.push([x, z]); i++; } return l; };
  const K = Q.trees, half = l => [l.filter((_, i) => i % 2), l.filter((_, i) => !(i % 2))];
  const sage = leafMaterial(LEAF.sage, 0.25, 0.7), rab = leafMaterial(LEAF.rabbit, 0.35, 0.8), dead = leafMaterial(LEAF.dead, 0.1, 0.5);
  half(spread(5200 * K, 5, 780, 0.58, (x, z, d, w) => (0.15 + smoothstep(0.35, 0.7, vnoise(x * 0.03 + 40, 3, z * 0.03))) * (1 - 0.72 * d) * (1 - 0.94 * w))).forEach((l, i) => lay(bush(51 + i, 17, 0.62, 0.42, 0.55, 0.5), sage, l.map(([x, z]) => [x, z, 0.7 + r() * 0.9])));
  lay(bush(61, 15, 0.56, 0.36, 0.60, 0.6), rab, spread(1500 * K, 6, 760, 0.58, (x, z, d, w) => (smoothstep(0.45, 0.7, vnoise(x * 0.025 + 80, 3, z * 0.025)) + 0.05) * (1 - 0.5 * d) * (1 - 0.8 * w)).map(([x, z]) => [x, z, 0.65 + r() * 0.75]));
  lay(bush(71, 12, 0.66, 0.36, 0.5, 0.5), dead, spread(1500 * K, 8, 760, 0.56, (x, z, d, w) => 0.22 + 0.6 * d - 0.12 * w).map(([x, z]) => [x, z, 0.6 + r() * 0.9]));
  // yucca: a rosette of stiff blades with a dry flower stalk
  const yl = []; { const rr = mulberry32(5); for (let i = 0; i < 64; i++) { const a = i * 2.4, e = lerp(1.45, 0.12, Math.pow(i / 64, 0.8)), L = 0.52 + 0.16 * rr(), d = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], s = vnorm(vcross(d, [0, 1, 0.01])), n = vcross(s, d), P = [], N = [], I = [0, 1, 2, 1, 3, 2, 2, 3, 4], Cc = []; for (const [t, w] of [[0.04, 0.012], [0.5, 0.016]]) for (const k of [-1, 1]) { P.push(...vadd(vmul(d, t * L), vadd(vmul(s, w * k), vmul(n, 0.006)))); } P.push(...vadd(vmul(d, L), [0, -0.02, 0])); for (let k = 0; k < 5; k++) { N.push(...vnorm(vadd(n, [0, 0.4, 0]))); const v = k < 2 ? 0.55 : 1; Cc.push(0.20 * v, 0.245 * v, 0.135 * v); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I); yl.push(g); }
    const st = new THREE.CylinderGeometry(0.008, 0.016, 1.15, 6).translate(0, 0.6, 0); st.deleteAttribute('uv'); st.setAttribute('color', new THREE.BufferAttribute(new Float32Array(st.attributes.position.count * 3).fill(0.26), 3)); yl.push(st); for (let i = 0; i < 16; i++) { const p = new THREE.SphereGeometry(0.024, 6, 5).scale(0.8, 1.5, 0.8).translate(rnd(0.05), 0.78 + 0.4 * rr(), rnd(0.05)); p.deleteAttribute('uv'); p.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.attributes.position.count * 3).map((_, j) => [0.30, 0.22, 0.14][j % 3]), 3)); yl.push(p); } }
  lay(mergeAny(yl), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), spread(1000 * K, 8, 740, 0.56, (x, z, d, w) => (0.28 + 0.5 * d) * (1 - w)).map(([x, z]) => [x, z, 0.75 + r() * 0.7]));
  // prickly pear
  const pads = [], rr = mulberry32(9), pad = (p, d, s, lev) => { const n = vnorm([rr() - 0.5, 0.15, rr() - 0.5]), u = vnorm(d), w = vnorm(vcross(u, n)), g = new THREE.SphereGeometry(1, 10, 6); g.applyMatrix4(new THREE.Matrix4().makeBasis(new V3(...w).multiplyScalar(s * 0.78), new V3(...u).multiplyScalar(s), new V3(...vcross(w, u)).multiplyScalar(s * 0.15))); g.translate(...vmad(p, u, s * 0.92)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).map((_, j) => [0.215, 0.285, 0.125][j % 3] * (0.9 + 0.2 * rr())), 3)); pads.push(g); const top = vmad(p, u, s * 1.8); if (lev < 2) for (let i = 0; i < 2 + (rr() < 0.4); i++) pad(vmad(vmad(p, u, s * 1.55), w, (i - 0.6) * s * 0.75), vadd(u, vadd(vmul(w, (i - 0.6) * 1.0), [(rr() - 0.5) * 0.7, 0.1, (rr() - 0.5) * 0.7])), s * 0.85, lev + 1); else if (rr() < 0.7) { const f = new THREE.SphereGeometry(0.022, 8, 6).scale(0.8, 1.3, 0.8).translate(...top); f.setAttribute('color', new THREE.BufferAttribute(new Float32Array(f.attributes.position.count * 3).map((_, j) => [0.42, 0.05, 0.09][j % 3]), 3)); pads.push(f); } };
  for (let i = 0; i < 5; i++) { const a = i * 1.3; pad([Math.cos(a) * 0.16, -0.03, Math.sin(a) * 0.16], [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], 0.125 + 0.03 * rr(), 0); }
  lay(mergeAny(pads), noisy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), 'vec2 a = nz2(P, 70.0); diffuseColor.rgb *= mix(0.75, 1.2, a.x); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.44, 0.28), smoothstep(0.76, 0.80, a.y)); gH = a.y * 0.0015;'), spread(620 * K, 9, 720, 0.56, (x, z, d, w) => (smoothstep(0.5, 0.75, vnoise(x * 0.03 + 9, 1, z * 0.03)) + 0.08) * (0.35 + 0.65 * d) * (1 - w)).map(([x, z]) => [x, z, 0.8 + r() * 0.9]), 110);
  // undergrowth: shrubs with real stems, thick along the edges of glades, and low berry bushes
  { const shrub = (seed, stems, h, lean, card, leaves) => { const W = [], L = [], rr = mulberry32(seed); for (let i = 0; i < stems; i++) { const a = i / stems * TAU + rr(), T = growTree({ h: h * (0.75 + 0.4 * rr()), r: 0.016 * h, leanT: 0, card, cardUp: 0.5, flare: 0, levels: [{ seg: 5, wig: 0.30, trop: 0.05, taper: 0.4, K: 4, kids: 5, from: 0.30 }, { seg: 3, wig: 0.5, trop: 0.10, taper: 0.4, K: 3, kids: 0, from: 0, ang: 0.8, len: 0.45, rad: 0.6, leaves }] }, seed * 31 + i), q4 = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.sin(a) * lean * (0.5 + rr()), 0, -Math.cos(a) * lean * (0.5 + rr()))).setPosition(Math.cos(a) * 0.05 * h, 0.12, Math.sin(a) * 0.05 * h); W.push(T.wood.applyMatrix4(q4)); L.push(T.leaf.applyMatrix4(q4)); } return [mergeAny(W), mergeAny(L)]; };
    const stem = barkM('vec3(0.060,0.046,0.035)', 'vec3(0.215,0.175,0.135)', 110, { st: 6, depth: 0.3 }), edge = (x, z) => { const g = vnoise(x * 0.020, 1.1, z * 0.020); return 0.30 + 0.70 * smoothstep(0.46, 0.58, g) * (1 - 0.55 * smoothstep(0.66, 0.74, g)); };
    const wild = (n, f) => { const l = []; for (let i = 0, t = 0; i < n && t < n * 8; t++) { const x = -780 + r() * 1260, z = -780 + r() * 1180, w = woodAt(x, z); if (w < 0.2 || r() > w * f(x, z) || blockedAt(x, z, 0.4) || normalAt(x, z, 1).y < 0.78) continue; l.push([x, z]); i++; } return l; };
    for (const [leaf, seed, n, h, lean, card, lv, s0, s1, sight, f] of [
      [LEAF.hazel, 3, 4600, 1.55, 0.42, 0.46, 4, 0.7, 1.35, 95, edge],
      [LEAF.maple, 5, 2000, 1.9, 0.34, 0.50, 4, 0.65, 1.3, 95, (x, z) => edge(x, z) * smoothstep(0.42, 0.62, vnoise(x * 0.03 + 60, 4, z * 0.03))],
      [LEAF.berry, 7, 6500, 0.50, 0.75, 0.30, 5, 0.7, 1.5, 85, (x, z) => 0.15 + 0.85 * smoothstep(0.45, 0.62, vnoise(x * 0.045 + 20, 8, z * 0.045))],
    ]) { const [wg, lg] = shrub(seed, h > 1 ? 6 : 5, h, lean, card, lv), list = wild(Math.round(n * K), f).map(([x, z]) => [x, z, lerp(s0, s1, r()), 0.85 + 0.3 * r(), r() * TAU]); lay(lg, leafMaterial(leaf, 0.5, 0.8), list, sight); if (h > 1) lay(wg, stem, list, sight * 0.5); }
  }
  // reeds round the water
  const reed = []; for (let i = 0; i < 26; i++) { const a = r() * TAU, d = r() * 0.22, h = 0.7 + r() * 0.75, g = new THREE.PlaneGeometry(0.016, h, 1, 4), p = g.attributes.position, b = r() * 0.4; for (let k = 0; k < p.count; k++) { const t = p.getY(k) / h + 0.5; p.setXYZ(k, p.getX(k) * (1 - t * 0.9), t * h, b * t * t * h); } g.rotateY(a).translate(Math.cos(a) * d, 0, Math.sin(a) * d); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).map((_, j) => [0.17, 0.22, 0.075][j % 3] * (0.8 + 0.5 * (p.getY(Math.floor(j / 3)) / h))), 3)); reed.push(g); } const rl = []; for (let i = 0; i < 420; i++) { const a = r() * TAU, d = WATER.R * (0.86 + 0.34 * r()), x = WATER.x + Math.cos(a) * d, z = WATER.z + Math.sin(a) * d, dp = WATER.y - heightAt(x, z); if (dp > 0.35 || dp < -0.25 || vnoise(x * 0.16, 1, z * 0.16) < 0.42) continue; rl.push([x, z, 0.8 + r() * 0.6]); }
  lay(mergeAny(reed), leafMaterial(whiteTex(), 0.4, 1.6), rl, 130);
}
function plantLitter() {
  const r = mulberry32(808), m4 = new THREE.Matrix4(), q = new Q4(), q2 = new Q4(), nn = new V3(), cl = new THREE.Color(), K = Q.trees;
  const trees = []; for (const k of TREES.kinds) for (const t of k.list) if (Math.hypot(t.x, t.z) < 480 && k.name !== 'joshua') trees.push(t);
  const clear = (x, z, p = 0) => trailDist(x, z) > 1.7 + p && !bareAt(x, z) && Math.hypot(x - CABIN.x, z - CABIN.z) > 5.5 + p && waterDepth(x, z) < 0.02;
  const lie = (geo, mat, list, lift = 0, shadow = SH_SMALL, tint = 0.35, sight = 48) => { if (!list.length) return; const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([x, z, s, a], i) => { const n = normalAt(x, z, 0.3); if (Array.isArray(n)) nn.set(...n); else nn.copy(n); q.setFromUnitVectors(AY, nn).multiply(q2.setFromAxisAngle(AY, a ?? r() * TAU)); m4.compose(_v1.set(x, heightAt(x, z) + lift, z), q, _v2.set(s, s, s)); im.setMatrixAt(i, m4); const v = 1 - tint / 2 + r() * tint; im.setColorAt(i, cl.setRGB(v * (0.96 + r() * 0.08), v, v * (0.94 + r() * 0.1))); }); im.castShadow = shadow; im.receiveShadow = true; scene.add(im); scatter(im, sight, { small: sight < 60 }); return im; };
  const around = (n, rad, p = 0) => { const l = []; for (let i = 0, t = 0; i < n && t < n * 5; t++) { const T = trees[Math.floor(r() * trees.length)], a = r() * TAU, d = 0.6 + Math.pow(r(), 0.7) * rad, x = T.x + Math.cos(a) * d, z = T.z + Math.sin(a) * d; if (!clear(x, z, p)) continue; l.push([x, z]); i++; } return l; };
  const open = (n, d1, f) => { const l = []; for (let i = 0, t = 0; i < n && t < n * 8; t++) { const a = r() * TAU, d = 4 + Math.pow(r(), 0.6) * d1, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!clear(x, z) || r() > f(x, z)) continue; l.push([x, z]); i++; } return l; };
  const limb = (h, rad, kids, seed, K2 = 6) => { const g = growTree({ h, r: rad, leanT: 0, card: 0.1, flare: 0, levels: [{ seg: 7, wig: 0.34, trop: 0, taper: 0.45, K: K2, kids, from: 0.25 }, { seg: 4, wig: 0.5, trop: 0, taper: 0.3, K: 4, kids: 1, from: 0.4, ang: 0.8, len: 0.42, rad: 0.55 }, { seg: 2, wig: 0.5, trop: 0, taper: 0.3, K: 3, kids: 0, from: 0, ang: 0.8, len: 0.5, rad: 0.5 }] }, seed).wood; g.translate(0, 0.25 - h / 2, 0); g.rotateZ(Math.PI / 2); return g; };
  const dry = SPECIES.snag.mat, brown = barkM('vec3(0.070,0.052,0.037)', 'vec3(0.240,0.185,0.135)', 90, { st: 8, depth: 0.4 });
  // sticks and broken branches
  [[0.34, 0.006, 1, 1], [0.62, 0.010, 2, 0], [1.05, 0.016, 4, 1], [0.48, 0.009, 2, 1]].forEach(([h, rad, k, w], i) => lie(limb(h, rad, k, 900 + i), w ? dry : brown, around(Math.round([1500, 1100, 420, 1100][i] * K), 4.2).concat(open(Math.round(260 * K), 190, () => 0.6)).map(([x, z]) => [x, z, 0.7 + r() * 0.8]), rad * 0.6, SH_SMALL, 0.35, 26 + h * 40));
  // fallen trunks: solid, can be vaulted or jumped
  for (let v = 0; v < 2; v++) { const L = 3.4 + v, R0 = 0.17 + v * 0.05, list = around(60, 7, 1.5).filter(([x, z]) => !blockedAt(x, z, 2.5) && normalAt(x, z).y !== undefined ? normalAt(x, z).y > 0.95 : true).map(([x, z]) => [x, z, 0.9 + r() * 0.4, r() * TAU]); lie(limb(L, R0, 5, 950 + v, 14), v ? SPECIES.cottonwood.mat : dry, list, R0 * 0.75, SH_SMALL, 0.35, 200); for (const [x, z, s, a] of list) { const c = Math.cos(a) * L * s * 0.47, e = -Math.sin(a) * L * s * 0.47; COL.seg(x - c, z - e, x + c, z + e, R0 * s, heightAt(x, z) + R0 * s * 1.75, 'wood'); } }
  // stumps with year rings
  { const g = new THREE.CylinderGeometry(0.20, 0.30, 0.42, 22, 5, false), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.atan2(z, x), k = 1 + 0.10 * Math.sin(a * 5 + 1) * (0.7 - y) + 0.04 * Math.sin(a * 11); p.setXYZ(i, x * k, y + 0.17 + (y > 0.2 ? 0.035 * Math.sin(a + 1) * Math.hypot(x, z) * 5 : 0), z * k); } g.computeVertexNormals();
    const list = around(130, 9, 0.8).map(([x, z]) => [x, z, 0.8 + r() * 0.6]); lie(g, noisy(new THREE.MeshStandardMaterial({ roughness: 0.93 }), `float rr = length(P.xz), tp = smoothstep(0.34, 0.365, P.y + (nz(P, 9.0) - 0.5) * 0.02) * step(rr, 0.215), a = nz(P * vec3(1.0, 0.16, 1.0), 26.0), b = nz(P * vec3(1.0, 0.12, 1.0), 80.0), ring = sin((rr + (nz(P, 7.0) - 0.5) * 0.03) * 420.0) * 0.5 + 0.5, cr = 1.0 - smoothstep(0.01, 0.04, abs(nz(vec3(atan(P.z, P.x) * 0.9, rr * 0.5, 1.0), 6.0) - 0.5));
      vec3 k = mix(vec3(0.085, 0.065, 0.050), vec3(0.300, 0.245, 0.190), smoothstep(0.35, 0.62, a) * (0.5 + 0.6 * b)); k = mix(k, mix(vec3(0.27, 0.205, 0.135), vec3(0.46, 0.375, 0.265), ring * 0.6 + b * 0.4) * (1.0 - 0.6 * cr) * mix(1.0, 0.6, smoothstep(0.17, 0.2, rr)), tp); diffuseColor.rgb = k; gH = mix(a * 0.014 + b * 0.004, ring * 0.0008 - cr * 0.004, tp);`), list, -0.03, SH_SMALL, 0.35, 120); for (const [x, z, s] of list) COL.circle(x, z, 0.25 * s, heightAt(x, z) + 0.36 * s, 'wood'); }
  // fallen leaves under the broadleaf trees
  { const tx = alphaTex(512, 512, (x, w, h) => { const rr = mulberry32(77); for (let i = 0; i < 150; i++) { const a = rr() * TAU, d = Math.pow(rr(), 0.75) * w * 0.46, s = 7 + rr() * 8, v = 0.55 + 0.55 * rr(), c = [[196, 158, 62], [150, 104, 52], [112, 78, 46], [176, 132, 54]][Math.floor(rr() * 4)]; x.save(); x.translate(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d); x.rotate(rr() * TAU); x.scale(1, 0.5 + 0.5 * rr()); x.fillStyle = `rgb(${c[0] * v | 0},${c[1] * v | 0},${c[2] * v | 0})`; x.beginPath(); x.moveTo(0, -s); x.quadraticCurveTo(s, -s * 0.1, s * 0.4, s * 0.6); x.quadraticCurveTo(0, s * 0.8, -s * 0.4, s * 0.6); x.quadraticCurveTo(-s, -s * 0.1, 0, -s); x.fill(); x.restore(); } }, '#94713c'), g = new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2), l = [];
    for (const k of TREES.kinds) if (k.leafy) for (const t of k.list) if (Math.hypot(t.x, t.z) < 480) for (let i = 0; i < 4; i++) { const a = r() * TAU, d = r() * 3.6 * t.s, x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d; if (waterDepth(x, z) < 0.02) l.push([x, z, 0.7 + r() * 0.6]); }
    lie(g, new THREE.MeshStandardMaterial({ map: tx, alphaTest: 0.35, alphaToCoverage: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), l, 0.022, false, 0.5, 75); }
  // wild flowers in drifts
  const flower = (pet, mid, n, len, h, cup) => { const G2 = []; const add = (P, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(P.map((_, i) => c[i % 3] * (P[i - i % 3 + 1] < h * 0.5 ? 0.6 : 1)), 3)); G2.push(g); };
    for (let f = 0; f < 5; f++) { const a = f * 2.4, d = 0.03 + 0.035 * f, x = Math.cos(a) * d, z = Math.sin(a) * d, H = h * (0.65 + 0.35 * r()); for (const [u, w] of [[0.0022, 0], [0, 0.0022]]) add([x * 0.3 - u, 0, z * 0.3 - w, x * 0.3 + u, 0, z * 0.3 + w, x, H, z], [0.16, 0.23, 0.08]); add([x * 0.3, 0, z * 0.3, x * 1.9 + 0.012, H * 0.45, z * 1.9, x * 1.5 - 0.01, H * 0.42, z * 1.5 + 0.012], [0.15, 0.22, 0.08]);
      for (let k = 0; k < n; k++) { const b = k / n * TAU + f, c = Math.cos(b), e = Math.sin(b), w = len * 0.36; add([x, H, z, x + c * len * 0.6 - e * w, H + cup * len * 0.6, z + e * len * 0.6 + c * w, x + c * len, H + cup * len, z + e * len], pet); add([x, H, z, x + c * len, H + cup * len, z + e * len, x + c * len * 0.6 + e * w, H + cup * len * 0.6, z + e * len * 0.6 - c * w], pet); }
      add([x - len * 0.25, H + 0.004, z - len * 0.2, x, H + 0.004, z + len * 0.3, x + len * 0.25, H + 0.004, z - len * 0.2], mid); }
    return mergeAny(G2); };
  const fm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  [[[0.62, 0.40, 0.03], [0.16, 0.07, 0.02], 8, 0.022, 0.30, 0.15], [[0.60, 0.09, 0.03], [0.5, 0.2, 0.04], 6, 0.020, 0.26, 1.2], [[0.17, 0.13, 0.46], [0.45, 0.4, 0.2], 6, 0.017, 0.34, 0.5], [[0.70, 0.68, 0.62], [0.55, 0.36, 0.04], 9, 0.019, 0.22, 0.1]].forEach((f, i) => wrapField(flower(...f), fm, Math.round(900 * K), 120, [0.8, 1.5], 52, (x, z) => (0.015 + smoothstep(0.58, 0.72, vnoise(x * 0.045 + 17 * i, 6, z * 0.045)) * 0.9) * (1 - 0.9 * desertAt(x, z)) * (1 - 0.35 * woodAt(x, z)), { seed: 41 + i, up: 1, lift: -0.01 }));
  // tall bunch grass with seed heads
  { const tx = alphaTex(256, 512, (x, w, h) => { const rr = mulberry32(31); x.lineCap = 'round'; for (let i = 0; i < 34; i++) { const a = (rr() - 0.5) * 1.5, l = h * (0.45 + 0.5 * rr()) * Math.cos(a * 0.7), x0 = w / 2 + (rr() - 0.5) * 40, v = 0.6 + 0.5 * rr(), ex = x0 + Math.sin(a) * l * 0.42, ey = h - l; x.strokeStyle = `rgb(${196 * v | 0},${168 * v | 0},${102 * v | 0})`; x.lineWidth = 2.2; x.beginPath(); x.moveTo(x0, h); x.quadraticCurveTo(x0 + Math.sin(a) * l * 0.12, h - l * 0.6, ex, ey); x.stroke(); if (i % 2) { x.lineWidth = 4.5; x.strokeStyle = `rgb(${214 * v | 0},${184 * v | 0},${126 * v | 0})`; for (let k = 0; k < 9; k++) { const t = k / 9, px = ex - Math.sin(a) * 60 * t, py = ey + 70 * t, s = k % 2 ? 1 : -1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + s * 7, py - 9); x.stroke(); } } } }, '#a98f58');
    const card = mergeAny([0, 1.05, 2.1].map(a => new THREE.PlaneGeometry(0.62, 0.86).translate(0, 0.44, 0).rotateY(a))), n = card.attributes.normal, c = card.attributes.position.count; for (let i = 0; i < c; i++) n.setXYZ(i, n.getX(i) * 0.4, 0.9, n.getZ(i) * 0.4); card.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c * 3).map((_, i) => 0.62 + 0.5 * card.attributes.position.getY(Math.floor(i / 3))), 3));
    wrapField(card, leafMaterial(tx, 0.4, 1.5), Math.round(1900 * K), 150, [0.5, 1.1], 85, (x, z) => (0.06 + smoothstep(0.45, 0.7, vnoise(x * 0.04 + 5, 2, z * 0.04)) * 0.8) * (1 - 0.75 * desertAt(x, z)) * (1 - woodAt(x, z)), { seed: 51, up: 1, lift: -0.02 }); }
  // loose stones: grey-brown on the prairie, red in the desert, few in the forest
  { const pm = rockMaterial(), red = (x, z) => { const d = desertAt(x, z); return [lerp(1, 1.32, d), lerp(1, 0.86, d), lerp(1, 0.68, d)]; }, f = (x, z) => (0.14 + smoothstep(0.5, 0.7, vnoise(x * 0.06 + 33, 3, z * 0.06)) * 0.7 + flowAt(x, z) * 0.5 + 0.35 * desertAt(x, z)) * (1 - 0.7 * woodAt(x, z));
    for (let v = 0; v < 2; v++) wrapField(rockGeo(31 + v, 1), pm, Math.round(2600 * K), 90, [0.025, 0.125, 3], 560, f, { seed: 61 + v, lift: 0.004, tint: red, max: 44 });
    wrapField(rockGeo(35, 3), pm, Math.round(420 * K), 150, [0.10, 0.36, 2], 330, (x, z) => f(x, z) * 0.8, { seed: 64, lift: -0.02, tint: red, shadow: SH_SMALL }); }
  // ferns in the shade of the forest
  { const tx = alphaTex(256, 1024, (x, w, h) => { const rr = mulberry32(88); x.lineCap = 'round'; x.strokeStyle = '#5d6a2c'; x.lineWidth = 5; x.beginPath(); x.moveTo(w / 2, h); x.lineTo(w / 2, 14); x.stroke(); for (let i = 0; i < 46; i++) { const t = i / 46, y = h * 0.94 - t * h * 0.92, l = w * 0.47 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.88)), 0.8); for (const q of [-1, 1]) { const v = 0.7 + 0.4 * rr(), n = Math.max(3, Math.round(l / 9)); x.strokeStyle = `rgb(${62 * v | 0},${80 * v | 0},${28 * v | 0})`; x.lineWidth = 2.4; x.beginPath(); x.moveTo(w / 2, y); x.lineTo(w / 2 + q * l, y - l * 0.34); x.stroke(); for (let k = 0; k < n; k++) { const u = k / n, px = w / 2 + q * l * u, py = y - l * 0.34 * u, e = 11 * (1 - u * 0.75); x.lineWidth = 6.5 * (1 - u * 0.6); x.strokeStyle = `rgb(${(64 + 26 * u) * v | 0},${(90 + 22 * u) * v | 0},${30 * v | 0})`; x.beginPath(); x.moveTo(px, py); x.lineTo(px + q * 3, py - e); x.moveTo(px, py); x.lineTo(px + q * 5, py + e * 0.8); x.stroke(); } } } }, '#4c5a22');
    const gs = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.3 * Math.sin(i * 5), L = 0.62 + 0.16 * Math.sin(i * 3.1), g = new THREE.PlaneGeometry(0.22, 1, 1, 5), p = g.attributes.position, n = g.attributes.normal; for (let k = 0; k < p.count; k++) { const t = p.getY(k) + 0.5, x = p.getX(k), an = 1, R = L * (0.30 * t + 0.66 * t * t), y = L * (1.18 * t - 0.72 * t * t); p.setXYZ(k, x, y, R); n.setXYZ(k, x * 1.5, 1, 0.3 * an); } g.rotateY(a); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).map((_, k) => 0.55 + 0.5 * Math.min(1, p.getY(Math.floor(k / 3)) * 3)), 3)); gs.push(g); }
    const fern = leafMaterial(tx, 0.35, 0.8, 0.10); fern.roughness = 1; fern.envMapIntensity = 0.4; // dull: a low sun would turn the fronds white
    wrapField(mergeAny(gs), fern, Math.round(1700 * K), 110, [0.5, 1.15], 62, (x, z) => { const w = woodAt(x, z); return w < 0.3 ? 0 : w * (0.10 + smoothstep(0.42, 0.62, vnoise(x * 0.055 + 8, 2, z * 0.055)) * 0.9) * (normalAt(x, z).y > 0.84 ? 1 : 0); }, { seed: 71, up: 0.7, lift: -0.02, shadow: SH_SMALL }); }
}
function whiteTex() { const t = new THREE.DataTexture(new Uint8Array(64).fill(255), 4, 4); t.needsUpdate = true; return t; }

/* =====================================================================
   Rock, mesas, water
   ===================================================================== */
function rockGeo(seed, detail = 6) { // a lump cut by a few random planes, then weathered
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, o = seed * 13.1, r = mulberry32(seed * 7 + 1), cuts = []; for (let i = 0; i < 11; i++) cuts.push([vnorm([r() - 0.5, (r() - 0.35) * 0.9, r() - 0.5]), 0.62 + r() * 0.3]);
  for (let i = 0; i < p.count; i++) { let v = vnorm([p.getX(i), p.getY(i), p.getZ(i)]), R = 1.05 + (fbmJS(v[0] * 1.5 + o, v[1] * 1.5, v[2] * 1.5, 3) - 0.5) * 0.7; for (const [n, d] of cuts) { const k = vdot(v, n); if (k > 0.05) R = smin(R, d / k, 0.07); } R += (fbmJS(v[0] * 5 + o, v[1] * 5, v[2] * 5, 3) - 0.5) * 0.16 - Math.max(0, foldN(v[0] * 3 + o, v[1] * 7, v[2] * 3) - 0.86) * 0.5; p.setXYZ(i, v[0] * R, v[1] * R * 0.78, v[2] * R); }
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); return m;
}
const perSize = m => { const f = m.onBeforeCompile; m.onBeforeCompile = sh => { f(sh); sh.vertexShader = sh.vertexShader.replace('varying vec3 vRest;', 'varying vec3 vRest; varying float vSc;').replace('vRest = position;', 'vSc = min(1.0, length(instanceMatrix[1].xyz)); vRest = position * max(0.3, vSc);'); sh.fragmentShader = sh.fragmentShader.replace('varying vec3 vRest;', 'varying vec3 vRest; varying float vSc;'); }; return m; }; // small stones get small bumps
const rockMaterial = () => perSize(noisy(new THREE.MeshStandardMaterial({ roughness: 0.93 }), `float a = fbm3(P, 3.2), b = fbm3(P + 4.0, 13.0), c = nz(P, 75.0), s = nz(vec3(P.x * 0.1, P.y + a * 0.15, P.z * 0.1), 14.0);
  vec3 k = mix(vec3(0.205, 0.145, 0.105), vec3(0.445, 0.345, 0.255), s * 0.5 + b * 0.5) * mix(0.75, 1.15, a) * mix(0.85, 1.12, c); float li = smoothstep(0.57, 0.66, b) * smoothstep(0.45, 0.6, a); k = mix(k, mix(vec3(0.33, 0.34, 0.24), vec3(0.42, 0.26, 0.09), step(0.55, c)), li * 0.55); k *= mix(0.55, 1.0, smoothstep(-0.35, 0.15, P.y / max(0.3, vSc))); diffuseColor.rgb *= k; gH = (b * 0.055 + c * 0.007 + s * 0.03) * vSc; gR = (c - 0.5) * 0.15;`));
function placeRocks() {
  const r = mulberry32(17), mat = rockMaterial(), m4 = new THREE.Matrix4(), q = new Q4(), e = new THREE.Euler(), cl = new THREE.Color(), lists = [[], [], [], []];
  const put = (x, z, s) => { if (blockedAt(x, z, s * 0.7)) return; const l = lists[Math.floor(r() * 4)], sx = 0.9 + r() * 0.5, sz = 0.9 + r() * 0.4, sy = 0.7 + r() * 0.5; l.push([x, z, s * sx, s * sy, s * sz]); if (s > 0.42) COL.circle(x, z, s * 0.86, heightAt(x, z) + s * sy * 0.52, 'rock'); };
  for (let i = 0; i < 1500; i++) { const a = r() * TAU, d = 9 + Math.pow(r(), 0.62) * 790; put(Math.cos(a) * d, Math.sin(a) * d, r() < 0.10 ? 0.8 + r() * 1.9 : 0.07 + r() * r() * 0.55); }
  for (let i = 0; i < 110; i++) { const a = r() * TAU, d = 30 + Math.pow(r(), 0.6) * 740, x = Math.cos(a) * d, z = Math.sin(a) * d; for (let k = 0; k < 9; k++) put(x + rnd2(r) * 4.5, z + rnd2(r) * 4.5, 0.25 + Math.pow(r(), 2) * 1.7); } // outcrops
  for (let i = 0; i < 70; i++) { const a = r() * TAU, d = WATER.R * (0.95 + 0.4 * r()); const x = WATER.x + Math.cos(a) * d, z = WATER.z + Math.sin(a) * d, s = 0.08 + r() * 0.3; lists[i % 4].push([x, z, s, s * 0.8, s]); }
  lists.forEach((l, gi2) => { const im = new THREE.InstancedMesh(rockGeo(gi2 + 1), mat, l.length); l.forEach(([x, z, sx, sy, sz], i) => { m4.compose(_v1.set(x, heightAt(x, z) - sy * 0.16, z), q.setFromEuler(e.set(rnd2(r) * 0.2, r() * TAU, rnd2(r) * 0.2)), _v2.set(sx, sy, sz)); im.setMatrixAt(i, m4); const v = 0.8 + r() * 0.5, d = desertAt(x, z), w = woodAt(x, z); im.setColorAt(i, cl.setRGB(v * lerp(lerp(1.04, 1.42, d), 0.78, w), v * (0.94 + 0.06 * r()) * lerp(lerp(1, 0.88, d), 0.86, w), v * (0.86 + 0.14 * r()) * lerp(lerp(1, 0.68, d), 0.96, w))); }); im.castShadow = im.receiveShadow = true; scene.add(im); scatter(im, 300); });
}
const rnd2 = r => (r() - 0.5) * 2;
function buildMesas() {
  const r = mulberry32(23), mat = noisy(new THREE.MeshStandardMaterial({ roughness: 1 }), `float a = fbm3(P, 0.012), b = fbm3(P, 0.06), s = nz(vec3(P.x * 0.02, P.y + a * 14.0, P.z * 0.02), 0.085), s2 = nz(vec3(P.x * 0.03, P.y, P.z * 0.03), 0.32), v = nz(P * vec3(1.0, 0.07, 1.0), 0.11);
    vec3 k = mix(vec3(0.33, 0.135, 0.075), vec3(0.56, 0.30, 0.175), s); k = mix(k, vec3(0.62, 0.43, 0.29), smoothstep(0.6, 0.75, s2) * 0.6); k *= mix(0.55, 1.15, v) * mix(0.8, 1.15, b); float tal = uv2.x; k = mix(k, vec3(0.37, 0.23, 0.14) * mix(0.7, 1.15, b), tal); diffuseColor.rgb = k; gH = v * 5.0 + s2 * 1.5 + b * 2.0;`);
  const obc = mat.onBeforeCompile; mat.onBeforeCompile = sh => { obc(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTal; varying vec2 uv2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nuv2 = vec2(aTal, 0.0);'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 uv2;'); };
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU + r() * 0.4, hid = Math.cos(a - WOOD_DIR) > 0.22, d = 1250 + r() * 1100, R = (r() < 0.35 ? 45 : 130) + r() * 210, H = 95 + r() * 130, o = r() * 100, NA = 260, prof = [[0, 1.75, 1], [0.12, 1.52, 1], [0.25, 1.31, 1], [0.38, 1.13, 1], [0.44, 1.07, 0.6], [0.46, 1.035, 0], [0.62, 1.02, 0], [0.70, 1.01, 0], [0.71, 0.965, 0.35], [0.80, 0.955, 0], [0.96, 0.94, 0], [1.0, 0.90, 0.2], [1.015, 0.55, 0.7], [1.02, 0.0, 0.7]], P = [], T = [], I = [];
    for (const [y, rr, tal] of prof) for (let k = 0; k < NA; k++) { const an = k / NA * TAU, cx = Math.cos(an), cz = Math.sin(an), big = (fbmJS(cx * 1.7 + o, 1, cz * 1.7, 3) - 0.5) * 0.75, gul = (foldN(cx * 9 + o, y * 0.8, cz * 9) - 0.5) * (tal > 0.5 ? 0.10 : 0.13) + (vnoise(cx * 34 + o, y * 2, cz * 34) - 0.5) * 0.045, f = rr * (1 + big) + gul * (rr > 0.3 ? 1 : 0); P.push(cx * R * f, y * H + (tal > 0.5 ? 0 : (vnoise(cx * 12 + o, y * 5, cz * 12) - 0.5) * 5), cz * R * f); T.push(tal); }
    for (let j = 0; j < prof.length - 1; j++) for (let k = 0; k < NA; k++) { const q = j * NA + k, w = j * NA + (k + 1) % NA; I.push(q, q + NA, w, w, q + NA, w + NA); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aTal', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.position.set(Math.cos(a) * d, -14, Math.sin(a) * d); if (!hid) scene.add(m);
  }
}
function buildWater() {
  const g = new THREE.CircleGeometry(WATER.R * 1.3, 72); g.rotateX(-Math.PI / 2); const n = g.attributes.position.count, d = new Float32Array(n);
  const G2 = new THREE.PlaneGeometry(WATER.R * 2.6, WATER.R * 2.6, 70, 70); G2.rotateX(-Math.PI / 2); const p = G2.attributes.position, dp = new Float32Array(p.count); for (let i = 0; i < p.count; i++) dp[i] = WATER.y - heightAt(WATER.x + p.getX(i), WATER.z + p.getZ(i)); G2.setAttribute('aD', new THREE.BufferAttribute(dp, 1)); void d;
  const m = new THREE.MeshPhysicalMaterial({ color: 0x1c2a22, roughness: 0.04, metalness: 0, transparent: true, specularIntensity: 1, envMapIntensity: 0.62 });
  m.onBeforeCompile = sh => { sh.uniforms.uN3 = { value: N3 }; sh.uniforms.uTime = FXU.uTime; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aD; varying float vD; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD = aD; vW = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vD; varying vec3 vW; uniform float uTime; ${NOISE_GLSL}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (vD < -0.02) discard; float fo = smoothstep(0.07, 0.0, vD + (nz(vW, 9.0) - 0.5) * 0.05); diffuseColor.rgb = mix(vec3(0.085, 0.075, 0.040), vec3(0.012, 0.024, 0.020), smoothstep(0.05, 0.9, vD)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.35, 0.33, 0.27), fo * 0.35); diffuseColor.a = mix(0.10, 0.94, smoothstep(-0.01, 0.75, vD));')
      .replace('#include <normal_fragment_maps>', `{ vec2 s1 = nz2(vW + vec3(uTime * 0.10, uTime * 0.05, uTime * 0.04), 3.2), s2 = nz2(vW * 1.0 + vec3(-uTime * 0.07, uTime * 0.08, uTime * 0.05), 8.5); vec3 wn = normalize(vec3((s1.x - 0.5) * 0.085 + (s2.x - 0.5) * 0.06, 1.0, (s1.y - 0.5) * 0.085 + (s2.y - 0.5) * 0.06)); normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz); }`)
      // the far bank mirrored in the water: low reflections meet trees, not the bright horizon
      .replace('#include <opaque_fragment>', `{ vec3 rr = reflect(normalize(vW - cameraPosition), normalize((vec4(normal, 0.0) * viewMatrix).xyz)); vec2 az = normalize(rr.xz + 1e-5); float sl = 0.05 + 0.34 * smoothstep(0.30, 0.75, nz(vec3(az * 7.0, 3.0), 1.0)) + 0.06 * nz(vec3(az * 40.0, 1.0), 1.0), m = smoothstep(sl + 0.05, sl - 0.05, rr.y);
        outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.17, 0.16, 0.10) + vec3(0.010, 0.012, 0.006), m * 0.88); }\n#include <opaque_fragment>`); };
  const w = new THREE.Mesh(G2, m); w.position.set(WATER.x, WATER.y, WATER.z); w.receiveShadow = true; w.renderOrder = 1; scene.add(w);
}

/* =====================================================================
   Homestead: corral, log cabin, hitching rail, shooting range
   ===================================================================== */
const woodM = (c, sw = 'P', f = 1, knot = 1) => noisy(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), `vec3 G = ${sw}; vec3 gp = vec3(G.x * 0.06, G.y, G.z) + nz(G, 2.0) * 0.02; float g = nz(gp, ${(170 * f).toFixed(1)}), g2 = nz(gp, ${(48 * f).toFixed(1)}), b = fbm3(G, 2.6), ck = smoothstep(0.70, 0.78, nz(vec3(G.x * 0.12, G.y, G.z), ${(70 * f).toFixed(1)})); vec3 k = ${GL3(new THREE.Vector3(...C(c).toArray()))}; k = mix(k, vec3(dot(k, vec3(0.4))) * vec3(1.12, 1.04, 0.95), 0.45 * b); diffuseColor.rgb *= k * mix(0.62, 1.22, g2) * mix(0.8, 1.15, g) * (1.0 - ck * ${(0.55 * knot).toFixed(3)}); gH = (g2 * 0.004 + g * 0.0012 - ck * 0.006) * ${(0.25 + 0.75 * knot).toFixed(3)}; gR = (g - 0.5) * 0.12;`);
function buildHomestead() {
  const m4 = new THREE.Matrix4(), q = new Q4(), pv = new V3(), sv = new V3(), r = mulberry32(3), fence = woodM('#7c6a55', 'P.yxz'), board = woodM('#86735c');
  const mesh = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  /* corral */
  const posts = [], rails = [], co = CORRAL, cor = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [co.cx + a * co.hx, co.cz + b * co.hz]);
  for (let e = 0; e < 4; e++) {
    const [ax, az] = cor[e], [bx, bz] = cor[(e + 1) % 4], n = Math.round(Math.hypot(bx - ax, bz - az) / 2.25);
    for (let i = 0; i < n; i++) { const P = t => [lerp(ax, bx, t), lerp(az, bz, t)], a = P(i / n), b = P((i + 1) / n), gate = e === 1 && i >= 2 && i < n - 2; posts.push(a); if (!gate) rails.push([...a, ...b]); else if (i === n - 3) posts.push(b); }
  }
  const log = (rad0, rad1, len, seg = 10) => { const g = new THREE.CylinderGeometry(rad0, rad1, len, seg, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (vnoise(p.getX(i) * 14 + rad0 * 90, p.getY(i) * 2.2, p.getZ(i) * 14) - 0.5) * 0.22; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g; };
  const pm = new THREE.InstancedMesh(log(0.078, 0.095, 1.9), fence, posts.length); posts.forEach(([x, z], i) => { const y = heightAt(x, z); m4.compose(pv.set(x, y + 0.55, z), q.setFromEuler(new THREE.Euler(rnd2(r) * 0.035, i * 1.7, rnd2(r) * 0.035)), sv.set(1, 1, 1)); pm.setMatrixAt(i, m4); COL.circle(x, z, 0.10, y + 1.34, 'wood'); });
  const rg = log(0.048, 0.058, 1, 8); rg.rotateZ(Math.PI / 2); const rm = new THREE.InstancedMesh(rg, board, rails.length * 3);
  rails.forEach(([ax, az, bx, bz], i) => { const y0 = heightAt(ax, az), y1 = heightAt(bx, bz), hs = [0.42, 0.80, 1.18], lv = []; hs.forEach((h, k) => { const a = pv.set(ax, y0 + h + rnd2(r) * 0.03, az).clone(), b = new V3(bx, y1 + h + rnd2(r) * 0.03, bz), d = b.clone().sub(a), L = d.length(); m4.compose(a.add(b).multiplyScalar(0.5), q.setFromUnitVectors(AX, d.normalize()), sv.set(L + 0.22, 1, 1)); rm.setMatrixAt(i * 3 + k, m4); lv.push((y0 + y1) / 2 + h); }); COL.seg(ax, az, bx, bz, 0.08, Math.max(y0, y1) + 1.22, 'wood', lv); });
  for (const m of [pm, rm]) { m.castShadow = m.receiveShadow = true; scene.add(m); }

  buildCabin(mesh, log, fence);
  /* hitching rail and water trough */
  { const x = -21, z = -11, y = heightAt(x, z); for (const s of [-1, 1]) { mesh(log(0.07, 0.085, 1.6), fence, x, y + 0.45, z + s * 1.25); COL.circle(x, z + s * 1.25, 0.1, y + 1.25, 'wood'); } const rl = mesh(log(0.05, 0.055, 2.9).rotateX(Math.PI / 2), fence, x, y + 1.12, z); void rl; COL.seg(x, z - 1.25, x, z + 1.25, 0.07, y + 1.17, 'wood', [y + 1.12]);
    const tx = -19.4, tz = -15.2, ty = heightAt(tx, tz), g = new THREE.Group(); g.position.set(tx, ty, tz); g.rotation.y = 0.3; scene.add(g); for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(1.9, 0.44, 0.045), board, 0, 0.28, s * 0.27, g); mesh(new THREE.BoxGeometry(0.045, 0.44, 0.55), board, s * 0.93, 0.28, 0, g); } mesh(new THREE.BoxGeometry(1.85, 0.04, 0.5), board, 0, 0.09, 0, g); mesh(new THREE.PlaneGeometry(1.82, 0.5).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x151a14, roughness: 0.03 }), 0, 0.42, 0, g); const c = Math.cos(0.3), s = Math.sin(0.3); COL.seg(tx - 0.8 * c, tz + 0.8 * s, tx + 0.8 * c, tz - 0.8 * s, 0.30, ty + 0.5, 'wood'); }
  buildRange(mesh, board, fence, log);
}
function barrel(x, y, z) {
  const g = new THREE.LatheGeometry([[0, 0.0], [0.24, 0.0], [0.262, 0.12], [0.29, 0.30], [0.298, 0.43], [0.29, 0.56], [0.262, 0.74], [0.24, 0.86], [0.225, 0.86], [0.225, 0.83], [0, 0.83]].map(([a, b]) => new THREE.Vector2(a, b)), 30), m = new THREE.Mesh(g, barrel.m || (barrel.m = noisy(new THREE.MeshStandardMaterial({ roughness: 0.8 }), 'float an = atan(P.z, P.x) / 6.28318 * 18.0, gp = smoothstep(0.06, 0.0, abs(fract(an) - 0.5) - 0.44); float id = floor(an), g = nz(vec3(P.x, P.y * 0.07, P.z), 150.0); vec3 k = vec3(0.235, 0.145, 0.075) * (0.75 + 0.5 * fract(sin(id * 12.9) * 437.5)) * mix(0.6, 1.2, g); k *= mix(0.35, 1.0, gp); diffuseColor.rgb = k; gH = g * 0.002 + gp * 0.003;'))); m.position.set(x, y, z); m.rotation.y = x; m.castShadow = m.receiveShadow = true; scene.add(m);
  const h = []; for (const [yy, rr] of [[0.10, 0.262], [0.27, 0.290], [0.59, 0.290], [0.76, 0.262]]) h.push(new THREE.CylinderGeometry(rr, rr, 0.035, 30, 1, true).translate(0, yy, 0)); const hm = new THREE.Mesh(mergeAny(h), GMAT.steel); hm.castShadow = true; m.add(hm);
  COL.circle(x, z, 0.30, y + 0.86, 'wood'); TABLES.push({ x, z, hx: 0.21, hz: 0.21, yaw: 0, top: y + 0.83 }); return y + 0.83;
}
function buildRange(mesh, board, fence, log) {
  const X = RANGE.x, Z = RANGE.z, gy = (x, z) => heightAt(x, z);
  // plank across two barrels
  const y0 = barrel(X - 1.25, gy(X - 1.25, Z), Z) , y1 = barrel(X + 1.25, gy(X + 1.25, Z), Z), top = Math.max(y0, y1) + 0.03; const pl = mesh(new THREE.BoxGeometry(3.4, 0.05, 0.30), board, X, top + 0.03, Z); pl.rotation.z = Math.atan2(y1 - y0, 2.5); TABLES.push({ x: X, z: Z, hx: 1.7, hz: 0.15, yaw: 0, top: top + 0.055 }); COL.seg(X - 1.7, Z, X + 1.7, Z, 0.12, top + 0.06, 'wood', [top + 0.03]);
  for (let i = 0; i < 7; i++) makeBody(i % 2 ? 'can' : 'bottle', X - 1.45 + i * 0.48, top + 0.055, Z + 0.02 * (i % 3));
  // crates with more targets
  for (const [x, z, s] of [[X + 4.2, Z - 3.4, 0.62], [X - 4.6, Z - 2.6, 0.5], [X + 1.4, Z - 6.5, 0.7]]) { const y = gy(x, z); const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = x; scene.add(g); for (let i = 0; i < 4; i++) for (const k of [-1, 1]) { mesh(new THREE.BoxGeometry(s, s / 4 - 0.012, 0.025), board, 0, (i + 0.5) * s / 4, k * s / 2, g); mesh(new THREE.BoxGeometry(0.025, s / 4 - 0.012, s), board, k * s / 2, (i + 0.5) * s / 4, 0, g); mesh(new THREE.BoxGeometry(s, 0.022, s / 4 - 0.01), board, 0, s, (i - 1.5) * s / 4, g); } COL.circle(x, z, s * 0.55, y + s, 'wood'); TABLES.push({ x, z, hx: s * 0.46, hz: s * 0.46, yaw: 0, top: y + s + 0.012 }); FLOORS.push({ x, z, hx: s * 0.52, hz: s * 0.52, yaw: x, top: y + s + 0.012, step: 0.14 }); for (let i = 0; i < 2; i++) makeBody(i ? 'bottle' : 'can', x + (i - 0.5) * s * 0.45, y + s + 0.012, z); }
  // cans on the corral posts
  for (const [x, z] of [[CORRAL.cx + CORRAL.hx, CORRAL.cz - CORRAL.hz], [CORRAL.cx + CORRAL.hx * 0.5, CORRAL.cz - CORRAL.hz]]) { const px = x === CORRAL.cx + CORRAL.hx ? x : CORRAL.cx - CORRAL.hx + Math.round((x - CORRAL.cx + CORRAL.hx) / 2.25) * 2.25, y = gy(px, z) + 1.5; TABLES.push({ x: px, z, hx: 0.075, hz: 0.075, yaw: 0, top: y }); makeBody('can', px, y, z); }
  // steel plates on chains, whitewashed with a red bull's eye, chipped by earlier hits
  const plateM = noisy(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.2 }), 'float r = length(P.yz), a = fbm3(P, 22.0), b = nz(P, 60.0); vec3 k = mix(vec3(0.50, 0.06, 0.04), vec3(0.72, 0.69, 0.62), step(0.07, r)); float ch = smoothstep(0.56, 0.62, a * 0.6 + b * 0.4); diffuseColor.rgb = mix(k * mix(0.8, 1.05, b), vec3(0.16, 0.12, 0.10), ch); gR = -0.2 * ch;');
  const fx = X - 0.5, fz = Z - 13, fy = gy(fx, fz); for (const s of [-1, 1]) { mesh(log(0.07, 0.085, 2.5), fence, fx + s * 1.9, gy(fx + s * 1.9, fz) + 1.0, fz); COL.circle(fx + s * 1.9, fz, 0.1, fy + 2.2, 'wood'); } mesh(log(0.06, 0.06, 4.2).rotateZ(Math.PI / 2), fence, fx, fy + 2.1, fz); COL.seg(fx - 2, fz, fx + 2, fz, 0.07, fy + 2.16, 'wood', [fy + 2.1], fy + 2.04);
  [[-1.15, 0.20], [0, 0.27], [1.15, 0.15]].forEach(([dx, rr]) => { const g = new THREE.Group(); g.position.set(fx + dx, fy + 2.06, fz); g.rotation.y = Math.PI / 2; const i = new THREE.Group(); g.add(i); scene.add(g); const L = 0.34 + rr; mesh(new THREE.CylinderGeometry(rr, rr, 0.016, 40).rotateZ(Math.PI / 2), plateM, 0, -L, 0, i); for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.006, 0.006, L - rr * 0.75, 6), GMAT.steel, 0, -(L - rr * 0.75) / 2, s * rr * 0.6, i); i.rotation.order = 'ZYX'; PLATES.push({ g: i, a: 0, w: 0, tw: 0, tv: 0, L, r: rr, m: Math.PI * rr * rr * 0.016 * 7850 * 0.75, n: new V3(0, 0, 1), o: new V3(fx + dx, fy + 2.06, fz), touch: {} }); });
}
/* tumbleweeds: balls of dry stems blown about by the wind */
const WEEDS = [];
function makeWeeds() {
  const r = mulberry32(66), l = []; for (let i = 0; i < 330; i++) { const n = vnorm([r() - 0.5, r() - 0.5, r() - 0.5]), t = vnorm(vcross(n, [r() - 0.5, r() - 0.5, r() - 0.5])), v = 0.6 + r() * 0.7; l.push({ p: vmul(n, 0.06 + 0.12 * r()), n: t, d: vadd(n, vmul(t, 0.6)), len: 0.24 + 0.22 * r(), w: 0.0055, curl: vadd(vmul(t, 0.30), vmul(n, -0.08)), c: [0.30 * v, 0.215 * v, 0.125 * v] }); }
  const g = strandMesh(l, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })); for (let i = 0; i < 6; i++) { const m = g.clone(); m.castShadow = SH_SMALL; const a = r() * TAU; WEEDS.push({ m, p: new V3(Math.cos(a) * 30, 0, Math.sin(a) * 30), v: new V3(), y: 0, vy: 0, r: 0.30 + r() * 0.14 }); m.scale.setScalar(WEEDS[i].r / 0.40); scene.add(m); }
}
function updateWeeds(dt, t) {
  for (const w of WEEDS) {
    const gust = Math.max(0, Math.sin(t * 0.31 + w.r * 40) * 0.6 + Math.sin(t * 0.83 + w.r * 90) * 0.5), n = normalAt(w.p.x, w.p.z), g = heightAt(w.p.x, w.p.z) + w.r * 0.9, on = w.p.y <= g + 0.02;
    w.v.x += (5.2 * gust - w.v.x * 0.55) * dt * 0.9 + (on ? n.x * 5 * dt : 0); w.v.z += (2.3 * gust - w.v.z * 0.55) * dt * 0.9 + (on ? n.z * 5 * dt : 0); w.vy -= GRAV * 0.55 * dt; if (on && w.vy < 0) { const sp = Math.hypot(w.v.x, w.v.z); w.vy = sp > 1.6 && Math.random() < dt * 4 ? 1 + sp * 0.28 : Math.max(0, -w.vy * 0.35); w.p.y = Math.max(w.p.y, g); }
    w.p.x += w.v.x * dt; w.p.z += w.v.z * dt; w.p.y += w.vy * dt; if (w.p.y < g) w.p.y = g; const x0 = w.p.x, z0 = w.p.z; if (collide(w.p, w.r * 0.8, w.p.y - w.r)) { w.v.x += (w.p.x - x0) * 8; w.v.z += (w.p.z - z0) * 8; }
    for (const [o, R] of [[CW.pos, 0.35], [HS.pos, 0.9]]) { const dx = w.p.x - o.x, dz = w.p.z - o.z, d = Math.hypot(dx, dz); if (d < R + w.r && d > 0.01) { w.v.x += dx / d * 6 * dt * 10; w.v.z += dz / d * 6 * dt * 10; } }
    const sp = Math.hypot(w.v.x, w.v.z); if (sp > 0.01) { _v1.set(w.v.z / sp, 0, -w.v.x / sp); w.m.quaternion.premultiply(_q1.setFromAxisAngle(_v1, sp * dt / w.r)); } w.m.position.copy(w.p);
    const d = Math.hypot(w.p.x - CW.pos.x, w.p.z - CW.pos.z); if (d > 85) { const a = Math.atan2(-2.3, -5.2) + rnd(0.9); w.p.set(CW.pos.x + Math.cos(a) * 62, 0, CW.pos.z + Math.sin(a) * 62); w.p.y = heightAt(w.p.x, w.p.z) + w.r; }
  }
}
async function buildWorld(p0, p1) {
  const go = async (f, msg, fn) => { progress(lerp(p0, p1, f), msg); await nextFrame(); const t = performance.now(); await fn(); LAND.laps = (LAND.laps || '') + msg + ' ' + (performance.now() - t | 0) + ' ms; '; };
  await go(0, 'Rozkładam prerię…', buildTerrain); await go(0.3, 'Stawiam zagrodę…', buildHomestead); await go(0.45, 'Sadzę drzewa…', plantTrees); await go(0.62, 'Rzucam cienie…', bakeLandTextures); await go(0.7, 'Sadzę krzewy…', plantShrubs);
  await go(0.75, 'Rozrzucam patyki…', plantLitter);
  await go(0.8, 'Toczę głazy…', () => { placeRocks(); buildMesas(); buildWater(); makeWeeds(); }); await go(0.88, 'Stawiam stary wiatrak…', () => {}); await buildPlaces(); await go(0.9, 'Buduję miasteczko…', buildTown); await go(0.92, 'Sieję trawę…', setupGrass);
}
