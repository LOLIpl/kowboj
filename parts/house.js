
/* =====================================================================
   The log cabin, inside and out. Local frame: +x = front wall with the door.
   Solids are boxes in that frame: the same list stops feet, bullets and the camera.
   ===================================================================== */
const HOUSE = { W: 7, D: 5, cy: 0, boxes: [], panes: [], door: { g: null, a: 0, w: 0, want: null, L: 1.17, hx: 3.44, hz: 0.60, mid: new V3() }, fire: 1, inside: 0, smoke: 0, crackle: 1, chest: [0, 0] };
const HC = Math.cos(CABIN.yaw), HN = Math.sin(CABIN.yaw), hL = { x: 0, z: 0 };
const toHouse = (x, z) => { const dx = x - CABIN.x, dz = z - CABIN.z; hL.x = dx * HC - dz * HN; hL.z = dx * HN + dz * HC; return hL; };
const fromHouse = (x, z) => [CABIN.x + x * HC + z * HN, CABIN.z - x * HN + z * HC];
const roofAt = z => 2.953 - 0.18 + Math.tan(0.62) * (HOUSE.D / 2 + 0.55 - Math.abs(z));
const nearHouse = (x, z, m = 7.5) => Math.abs(x - CABIN.x) < m && Math.abs(z - CABIN.z) < m;
const inHouse = (x, z, m = 0) => { if (!nearHouse(x, z)) return false; toHouse(x, z); return Math.abs(hL.x) < HOUSE.W / 2 - m && Math.abs(hL.z) < HOUSE.D / 2 - m; };
/* who: 3 = everything, 1 = bodies only, 2 = bullets and camera only */
function solid(x0, x1, y0, y1, z0, z1, who = 3, mat = 'wood') { HOUSE.boxes.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0, y1, z0: Math.min(z0, z1), z1: Math.max(z0, z1), who, mat }); }
function houseCollide(p, r, feet, head) {
  if (!nearHouse(p.x, p.z, 8)) return false; const l = toHouse(p.x, p.z); let x = l.x, z = l.z, hit = false; const y = feet - HOUSE.cy;
  for (let it = 0; it < 2; it++) for (const b of HOUSE.boxes) {
    if (!(b.who & 1) || y > b.y1 - 0.12 || y + head < b.y0) continue;
    const cx = clamp(x, b.x0, b.x1), cz = clamp(z, b.z0, b.z1), ex = x - cx, ez = z - cz, d = Math.hypot(ex, ez);
    if (d >= r) continue; hit = true;
    if (d > 1e-5) { x += ex / d * (r - d); z += ez / d * (r - d); }
    else { const a = [x - b.x0, b.x1 - x, z - b.z0, b.z1 - z], k = a.indexOf(Math.min(...a)); if (k === 0) x = b.x0 - r; else if (k === 1) x = b.x1 + r; else if (k === 2) z = b.z0 - r; else z = b.z1 + r; }
  }
  if (hit) { const q = fromHouse(x, z); p.x = q[0]; p.z = q[1]; } return hit;
}
function houseRay(o, d, max, bullet, indoors) { // nearest hit on the cabin: { t, n, mat, pane, door }
  const ab = (o.x - CABIN.x) ** 2 + (o.z - CABIN.z) ** 2; if (ab > 60) { const t = -((o.x - CABIN.x) * d.x + (o.z - CABIN.z) * d.z), q = ab - t * t / Math.max(1e-9, d.x * d.x + d.z * d.z); if (t < 0 || q > 60) return null; }
  const l = toHouse(o.x, o.z), O = [l.x, o.y - HOUSE.cy, l.z], Dd = [d.x * HC - d.z * HN, d.y, d.x * HN + d.z * HC]; let best = max, res = null;
  const set = (t, n, mat, extra) => { if (t > 1e-4 && t < best) { best = t; res = { t, n: new V3(n[0] * HC + n[2] * HN, n[1], -n[0] * HN + n[2] * HC), mat, ...extra }; } };
  for (const b of HOUSE.boxes) {
    if (!(b.who & 2) && !(indoors && b.who === 4)) continue; let t0 = -1e9, t1 = 1e9, ax = 0; const lo = [b.x0, b.y0, b.z0], hi = [b.x1, b.y1, b.z1]; let miss = false;
    for (let i = 0; i < 3; i++) { if (Math.abs(Dd[i]) < 1e-9) { if (O[i] < lo[i] || O[i] > hi[i]) { miss = true; break; } continue; } let a = (lo[i] - O[i]) / Dd[i], c = (hi[i] - O[i]) / Dd[i]; if (a > c) [a, c] = [c, a]; if (a > t0) { t0 = a; ax = i; } t1 = Math.min(t1, c); }
    if (miss || t0 > t1 || t0 < 0) continue; const n = [0, 0, 0]; n[ax] = -Math.sign(Dd[ax]); set(t0, n, b.mat);
  }
  { // roof: two slopes, hit from either side
    const tn = Math.tan(0.62), k = roofAt(0); for (const s of [-1, 1]) { const den = Dd[1] + tn * Dd[2] * s; if (Math.abs(den) < 1e-6) continue; const t = (k - O[1] - tn * O[2] * s) / den, x = O[0] + Dd[0] * t, z = O[2] + Dd[2] * t; if (z * s < 0 || Math.abs(x) > HOUSE.W / 2 + 0.65 || Math.abs(z) > HOUSE.D / 2 + 0.55) continue; const c = Math.cos(0.62), sg = den > 0 ? -1 : 1; set(t, [0, c * sg, s * Math.sin(0.62) * sg], 'wood'); } }
  if (bullet) for (const p of HOUSE.panes) {
    if (!p.ok) continue; const i = p.axis === 'x' ? 0 : 2, j = 2 - i; if (Math.abs(Dd[i]) < 1e-6) continue; const t = (p.at - O[i]) / Dd[i], u = O[j] + Dd[j] * t, y = O[1] + Dd[1] * t;
    if (Math.abs(u - p.c) < p.w / 2 && y > p.y0 && y < p.y1) { const n = [0, 0, 0]; n[i] = -Math.sign(Dd[i]); set(t, n, 'pane', { pane: p }); }
  }
  const D = HOUSE.door, ux = -Math.sin(D.a), uz = -Math.cos(D.a), nx = -Math.cos(D.a), nz = Math.sin(D.a), den = Dd[0] * nx + Dd[2] * nz;
  if (Math.abs(den) > 1e-6) { const t = ((D.hx - O[0]) * nx + (D.hz - O[2]) * nz) / den, rx = O[0] + Dd[0] * t - D.hx, rz = O[2] + Dd[2] * t - D.hz, u = rx * ux + rz * uz, y = O[1] + Dd[1] * t; if (u > 0 && u < D.L && y > 0.02 && y < 2.02) set(t, [nx * -Math.sign(den), 0, nz * -Math.sign(den)], 'wood', { door: true, u, push: Math.sign(den) }); }
  return res;
}
/* the plank door: leaned on it swings, let go it stays; hinged on the right, it swings both ways, always away from whoever pushes */
function updateDoor(dt) {
  const D = HOUSE.door; if (!D.g) return; const a0 = D.a;
  if (D.want !== null) { D.w += ((D.want - D.a) * 26 - D.w * 8.5) * dt; if (Math.abs(D.want - D.a) < 0.015 && Math.abs(D.w) < 0.1) { D.a = D.want; D.w = 0; if (D.want === 0) doorShut(D.mid); D.want = null; } } else D.w *= Math.exp(-1.6 * dt);
  D.a += D.w * dt; if (D.a > 1.85) { D.a = 1.85; D.w *= -0.25; } if (D.a < -1.7) { D.a = -1.7; D.w *= -0.25; }
  if (CW.mode === 'foot' && nearHouse(CW.pos.x, CW.pos.z, 7)) {
    const l = toHouse(CW.pos.x, CW.pos.z), lx = l.x, lz = l.z, rx = lx - D.hx, rz = lz - D.hz, ux = -Math.sin(D.a), uz = -Math.cos(D.a), nx = -Math.cos(D.a), nz = Math.sin(D.a), u = rx * ux + rz * uz, s = rx * nx + rz * nz, R = 0.25;
    if (u > 0.04 && u < D.L + 0.12 && Math.abs(s) < R) {
      const vx = CW.vel.x * HC - CW.vel.z * HN, vz = CW.vel.x * HN + CW.vel.z * HC, vn = vx * nx + vz * nz, arm = Math.max(u, 0.3), side = s < 0 ? 1 : -1, pen = R - Math.abs(s), a1 = clamp(D.a + side * pen / arm, -1.7, 1.85), left = pen - Math.abs(a1 - D.a) * arm;
      D.a = a1; D.want = null; if (vn * side > 0) { const wn = vn / arm; if (wn * side > D.w * side) D.w = wn; }
      const f = fromHouse(D.hx + ux * u, D.hz + uz * u); touchWith(_t1.set(f[0], CW.y + 1.18, f[1]));
      if (left > 0.001) { const q = fromHouse(lx - side * nx * left, lz - side * nz * left); CW.pos.x = q[0]; CW.pos.z = q[1]; const k = vn * side > 0 ? vn : 0; CW.vel.x -= (nx * HC + nz * HN) * k; CW.vel.z -= (-nx * HN + nz * HC) * k; }
      else { CW.vel.x *= 1 - 1.5 * dt; CW.vel.z *= 1 - 1.5 * dt; }
    }
  }
  D.creak = Math.max(0, (D.creak || 0) - dt); if (Math.abs(a0) <= 0.02 && Math.abs(D.a) > 0.02 && D.want !== 0) { doorOpened(D.mid); D.creak = 0.7; } if (Math.abs(D.w) > 0.25 && D.creak <= 0 && Math.abs(D.a - a0) > 1e-4) { D.creak = 0.5 + Math.random() * 0.5; creakSound(D.mid, Math.min(1, Math.abs(D.w) * 0.4)); }
  D.g.rotation.y = D.a;
}
function houseUse(act) { // what E would do here: door, cartridges from the chest; returns the prompt
  if (!HOUSE.door.g || !nearHouse(CW.pos.x, CW.pos.z, 7)) return ''; const D = HOUSE.door, l = toHouse(CW.pos.x, CW.pos.z), mx = D.hx - Math.sin(D.a) * 0.6, mz = D.hz - Math.cos(D.a) * 0.6;
  if (Math.hypot(l.x - HOUSE.chest[0], l.z - HOUSE.chest[1]) < 1.25 && Math.abs(l.x) < 3.4 && PURSE.spare.colt < 60) { if (act) { PURSE.spare.colt = 60; savePurse(); tinkSound(CW.pos); leatherSound(); } return 'weź naboje do rewolweru'; }
  if (Math.hypot(l.x - RACK.x, l.z - RACK.z - 0.45) < 1.15 && Math.abs(l.x) < 3.4) { if (act) openShop('rack'); return 'stojak z bronią'; }
  if (Math.min(Math.hypot(l.x - mx, l.z - mz), Math.hypot(l.x - D.hx, l.z)) < 1.45) { const open = D.want !== null ? Math.abs(D.want) > 0.5 : Math.abs(D.a) > 0.6; if (act) { D.want = open ? 0 : l.x < D.hx ? -1.6 : 1.62; leatherSound(); } return open ? 'zamknij drzwi' : 'otwórz drzwi'; }
  return '';
}
function breakPane(p, d) {
  if (p.town) return breakTownPane(p, d);
  p.ok = false; p.mesh.visible = false; const c = p.axis === 'x' ? fromHouse(p.at, p.c) : fromHouse(p.c, p.at), q = new V3(c[0], HOUSE.cy + (p.y0 + p.y1) / 2, c[1]);
  for (let i = 0; i < 7; i++) chips(_v1.copy(q).add(_v2.set(rnd(0.25), rnd(0.3), rnd(0.25))), d, 7, '#c4d6d4', 0.06, 2.4); glassSound(q); p.back = 60;
}
function updateHouse(dt, t) {
  const c = camera.position, d = Math.hypot(c.x - CABIN.x, c.z - CABIN.z), room = roomAt(c.x, c.z, c.y), ins = inHouse(c.x, c.z, 0) && c.y < HOUSE.cy + 3.6 ? 1 : room ? (room.kind === 'stable' ? 0.35 : 0.8) : 0; HOUSE.inside += (ins - HOUSE.inside) * damp(2.2, dt);
  if (HOUSE.g && HOUSE.proxy) { const near = d < (Q.houseLod ?? 135); if (near !== HOUSE.lod) { HOUSE.lod = near; HOUSE.g.visible = near; HOUSE.proxy.visible = !near; } }
  renderer.toneMappingExposure = EXPOSURE * lerp(1, 1.9, HOUSE.inside);                                     // the eye opens up indoors
  HOUSE.fire = 0.82 + 0.16 * Math.sin(t * 9.1 + Math.sin(t * 5.3) * 2) * Math.sin(t * 3.7) + 0.10 * wob(t * 6, 4); scene.fog.color.setRGB(clamp(Math.abs(HOUSE.door.a) / 1.3, 0, 1), HOUSE.fire, 0.95 + 0.05 * wob(t * 4, 2));
  for (const p of HOUSE.panes) if (!p.ok && (p.back -= dt) < 0 && d > 14) { p.ok = true; p.mesh.visible = true; }
  if (d < 16) {
    HOUSE.ft = (HOUSE.ft || 0) + dt * 42;
    while (HOUSE.ft > 1) { HOUSE.ft--; const z = rnd(0.2), q = fromHouse(-3.06 + rnd(0.08), z), k = 1 - Math.abs(z) * 2.6; puff(q[0], HOUSE.cy + 0.20, q[1], rnd(0.08), 0.65 + Math.random() * 0.6 * k, rnd(0.08), { T: 0.30 + 0.32 * k * Math.random(), s0: 0.20, s1: 0.05, c: Math.random() < 0.5 ? [2.6, 1.0, 0.22] : [1.9, 0.55, 0.10], a: 0.55, glow: 1, drag: 0.4 }); if (Math.random() < 0.02) puff(q[0], HOUSE.cy + 0.3, q[1], rnd(0.5), 1 + Math.random(), rnd(0.5), { T: 0.9, s0: 0.014, s1: 0.006, c: [7, 3, 0.7], a: 1, glow: 1, g: 0.6 }); }
    HOUSE.crackle -= dt; if (HOUSE.crackle < 0) { HOUSE.crackle = 0.08 + Math.random() * 0.5; const q = fromHouse(-3, 0); crackleSound({ x: q[0], z: q[1] }); }
  }
  if (d < 160) { HOUSE.smoke -= dt; if (HOUSE.smoke < 0) { HOUSE.smoke = 0.26; const q = fromHouse(-HOUSE.W / 2 - 0.45, 0); puff(q[0] + rnd(0.1), HOUSE.cy + 4.65, q[1] + rnd(0.1), 0.25, 0.9, 0.1, { T: 4.2, s0: 0.3, s1: 2.1, c: [0.50, 0.49, 0.49], a: 0.20, drag: 0.35 }); } }
}
/* Indoors the sky only reaches in through the door and the windows; fire and lamp are added here so they cost nothing outside.
   fog.color is free (the haze takes its colour from the sky) and carries: door opening, fire, lamp. */
function patchIndoorLight() {
  HOUSE.cy = heightAt(CABIN.x, CABIN.z) + 0.22; const f = v => v.toFixed(4), op = (c, n, a, k = '1.0') => `{ vec3 L = vec3(${c.map(f)}) - q; float d2 = dot(L, L) + 0.12, id = inversesqrt(d2); sky += ${k} * ${f(a)} * max(dot(-L, vec3(${n.map(f)})) * id, 0.0) * max(dot(N, L) * id * 0.8 + 0.2, 0.0) / d2; }`;
  THREE.ShaderChunk.lights_fragment_end += `
#if defined( RE_IndirectDiffuse ) && defined( USE_FOG )
{ vec3 wq = cameraPosition + geometryPosition * mat3(viewMatrix) - vec3(${f(CABIN.x)}, ${f(HOUSE.cy)}, ${f(CABIN.z)});
  vec3 q = vec3(wq.x * ${f(HC)} - wq.z * ${f(HN)}, wq.y, wq.x * ${f(HN)} + wq.z * ${f(HC)});
  if (abs(q.x) < 3.50 && abs(q.z) < 2.50 && q.y > -0.02 && q.y < ${f(roofAt(0) + 0.012)} - abs(q.z) * ${f(Math.tan(0.62))}) {
    vec3 wn = geometryNormal * mat3(viewMatrix), N = vec3(wn.x * ${f(HC)} - wn.z * ${f(HN)}, wn.y, wn.x * ${f(HN)} + wn.z * ${f(HC)});
    if (q.x > 3.38 && N.x > 0.2 || abs(q.z) > 2.38 && N.z * sign(q.z) > 0.2) ; else {      // the outer faces of the walls belong to the outdoors
    float sky = 0.10;
    ${op([3.5, 1.0, 0], [-1, 0, 0], 2.6, 'fogColor.r')} ${op([3.5, 1.57, -1.38], [-1, 0, 0], 0.9)} ${op([3.5, 1.57, 1.38], [-1, 0, 0], 0.9)} ${op([0.35, 1.44, -2.5], [0, 0, 1], 1.5)} ${op([1.25, 1.44, 2.5], [0, 0, -1], 1.1)}
    reflectedLight.indirectDiffuse *= sky; reflectedLight.indirectSpecular *= min(1.0, sky * 1.6);
    #ifdef USE_SHEEN
    sheenSpecularIndirect *= sky;
    #endif
    vec3 irr = vec3(0.0), L; float d2;
    L = vec3(1.1, -0.6, 0.35) - q; d2 = dot(L, L) + 1.6; irr += vec3(2.6, 1.85, 1.2) * max(dot(N, L) * inversesqrt(d2) * 0.65 + 0.35, 0.0) / d2;                 // sun patch on the boards, bounced
    L = vec3(-2.92, 0.42, 0.0) - q; d2 = dot(L, L) + 0.10; irr += vec3(3.6, 1.45, 0.42) * fogColor.g * max(dot(N, L) * inversesqrt(d2) * 0.85 + 0.15, 0.0) / d2 * smoothstep(-3.3, -2.7, q.x + 0.15);
    L = vec3(0.35, 2.12, -0.75) - q; d2 = dot(L, L) + 0.06; irr += vec3(2.3, 1.35, 0.58) * fogColor.b * max(dot(N, L) * inversesqrt(d2) * 0.85 + 0.15, 0.0) / d2;
    reflectedLight.indirectDiffuse += material.diffuseColor * RECIPROCAL_PI * irr * 1.9;
    }
  }
}
#endif` + townLightGLSL();
}

/* ---------------- building kit: boxes are merged per material with their positions baked in, so the grain never repeats ---------------- */
function kit() {
  const by = new Map(), m4 = new THREE.Matrix4(), q = new Q4(), one = new V3(1, 1, 1);
  const K = {
    add(mat, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { g.applyMatrix4(m4.compose(new V3(x, y, z), q.setFromEuler(new THREE.Euler(rx, ry, rz)), one)); if (!by.has(mat)) by.set(mat, []); by.get(mat).push(g); return K; },
    box(mat, w, h, d, x, y, z, rx, ry, rz) { return K.add(mat, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz); },
    cyl(mat, r0, r1, h, x, y, z, rx, ry, rz, n = 14) { return K.add(mat, new THREE.CylinderGeometry(r0, r1, h, n, 1), x, y, z, rx, ry, rz); },
    turn(mat, pts, x, y, z, n = 24) { return K.add(mat, new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n), x, y, z); },
    build(parent, cast = true) { for (const [m, l] of by) { const o = new THREE.Mesh(mergeAny(l), m); o.castShadow = cast; o.receiveShadow = true; parent.add(o); } return parent; },
  };
  return K;
}
function pillowGeo(w, h, d, pw = 3, nz = 0.02, f = 9) { // a box rounded towards a superellipsoid, with slack cloth
  const g = new THREE.SphereGeometry(1, 36, 24), p = g.attributes.position, e = 2 / pw, s = v => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), x = s(a) * w / 2, y = s(b) * h / 2, z = s(c) * d / 2, n = (vnoise(x * f + 3, y * f, z * f) - 0.5) * nz * 2; p.setXYZ(i, x + a * n, y + b * n, z + c * n); }
  g.computeVertexNormals(); return g;
}
const clothM = (body, rough = 0.95) => noisy(new THREE.MeshStandardMaterial({ roughness: rough }), `float w1 = sin(P.x * 1500.0), w2 = sin(P.z * 1500.0), fw = length(fwidth(P)), fa = 1.0 - smoothstep(0.0008, 0.003, fw), big = fbm3(P, 6.0), mid = nz(P, 60.0); vec3 k; ${body} diffuseColor.rgb = k * mix(0.75, 1.12, big) * (1.0 + w1 * w2 * 0.10 * fa); gH = w1 * w2 * 0.0002 * fa + mid * 0.0012;`);
function chair() {
  const g = new THREE.Group(), K = kit(), w = chair.m || (chair.m = woodM('#6e4a2c', 'P.yxz', 1.3, 0.12)), s = chair.s || (chair.s = clothM('float u = step(0.5, fract((P.x + P.z) * 24.0)), v = step(0.5, fract((P.x - P.z) * 24.0)); k = mix(vec3(0.30, 0.20, 0.10), vec3(0.40, 0.29, 0.15), abs(u - v)); k *= mix(0.6, 1.0, nz(P, 200.0));'));
  for (const x of [-0.19, 0.19]) for (const z of [-0.19, 0.19]) { const back = x < 0; K.cyl(w, 0.017, 0.021, back ? 0.98 : 0.46, x - (back ? 0.02 : 0), back ? 0.49 : 0.23, z, 0, 0, back ? 0.05 : 0, 10); }
  for (const z of [-0.19, 0.19]) for (const y of [0.14, 0.28]) K.cyl(w, 0.011, 0.011, 0.38, 0, y, z, 0, 0, Math.PI / 2, 8);
  for (const x of [-0.19, 0.19]) for (const y of [0.17, 0.31]) K.cyl(w, 0.011, 0.011, 0.38, x, y, 0, Math.PI / 2, 0, 0, 8);
  for (const y of [0.62, 0.76, 0.90]) K.add(w, new THREE.BoxGeometry(0.014, 0.075, 0.38), -0.212 - (y - 0.5) * 0.05, y, 0);
  K.add(s, pillowGeo(0.43, 0.045, 0.43, 7, 0.004), 0, 0.46, 0); return K.build(g);
}
function bucket() {
  const g = new THREE.Group(), K = kit(), st = bucket.m || (bucket.m = noisy(new THREE.MeshStandardMaterial({ roughness: 0.85 }), 'float an = atan(P.z, P.x) / 6.28318 * 14.0, gp = smoothstep(0.08, 0.0, abs(fract(an) - 0.5) - 0.42), g = nz(vec3(P.x, P.y * 0.08, P.z), 170.0); diffuseColor.rgb = vec3(0.27, 0.185, 0.105) * (0.75 + 0.5 * fract(sin(floor(an) * 12.9) * 437.5)) * mix(0.6, 1.2, g) * mix(0.4, 1.0, gp); gH = g * 0.002;'));
  K.turn(st, [[0, 0.02], [0.115, 0.02], [0.115, 0], [0.128, 0], [0.152, 0.27], [0.138, 0.27], [0.116, 0.03], [0, 0.03]], 0, 0, 0, 28); for (const [y, r] of [[0.05, 0.134], [0.20, 0.148]]) K.add(GMAT.steel, new THREE.CylinderGeometry(r, r - 0.002, 0.022, 28, 1, true), 0, y, 0);
  K.add(GMAT.steel, new THREE.TorusGeometry(0.148, 0.004, 6, 24, Math.PI), 0, 0.26, 0, 0.35, 0, 0); return K.build(g);
}

function buildCabin(mesh, log, fence) {
  const r = mulberry32(3), m4 = new THREE.Matrix4(), q = new Q4(), pv = new V3(), sv = new V3(), cab = new THREE.Group(), W = HOUSE.W, D = HOUSE.D, R = 0.145, nL = 11, st = R * 1.82, cy = HOUSE.cy; cab.position.set(CABIN.x, cy, CABIN.z); cab.rotation.y = CABIN.yaw; scene.add(cab); cab.updateMatrixWorld(true); HOUSE.g = cab;
  const lm = woodM('#6b5440'), trim = woodM('#5d4935', 'P.yxz'), trimH = woodM('#5d4935', 'P.zyx'), trimX = woodM('#5d4935'), shake = woodM('#4b4036', 'P.zyx', 0.8), rock = rockMaterial(), chink = noisy(new THREE.MeshStandardMaterial({ roughness: 1 }), 'float a = fbm3(P, 9.0), b = nz(P, 90.0); diffuseColor.rgb = vec3(0.36, 0.30, 0.225) * mix(0.6, 1.15, a) * mix(0.85, 1.1, b); gH = a * 0.006 + b * 0.001;');
  const K = kit(), top = nL * st, wallT = top + 0.05, HW = W / 2, HD = D / 2;
  { // far proxy: the same log walls, roof pitch and chimney as a handful of boxes
    const pg = new THREE.Group(), ph = Math.tan(0.62) * (D / 2 + 0.55), rb = wallT - 0.18; pg.position.set(CABIN.x, cy, CABIN.z); pg.rotation.y = CABIN.yaw; pg.visible = false; scene.add(pg); HOUSE.proxy = pg;
    const pb = new THREE.Mesh(new THREE.BoxGeometry(W + 0.36, wallT, D + 0.36), lm); pb.position.set(0, wallT / 2 - 0.08, 0); pg.add(pb);
    pg.add(new THREE.Mesh(gableGeo(-HW - 0.65, HW + 0.65, -HD - 0.55, HD + 0.55, rb, ph), shake));
    const pc = new THREE.Mesh(new THREE.BoxGeometry(0.68, 4.7, 0.8), lm); pc.position.set(-HW - 0.45, 2.05, 0); pg.add(pc);
  }

  /* walls: rows of logs broken by the door and the windows, clay between them */
  const WX = [{ c: -1.38, w: 0.80 }, { c: 1.38, w: 0.80 }], wx0 = 1.19, wx1 = 1.95, WZ = { '-1': { c: 0.35, w: 0.90 }, '1': { c: 1.25, w: 0.80 } }, wz0 = 1.057, wz1 = 1.822, L = [], lg = log(R, R * 0.97, 1, 14); lg.rotateZ(Math.PI / 2);
  const run = (a, b, put) => { if (b - a > 0.02) put((a + b) / 2, b - a); };
  for (let i = 0; i < nL; i++) {
    const y = 0.12 + i * st, o = i % 2 ? 0.25 : 0.10, e = HW + o / 2, y2 = y + st / 2;
    for (const s of [-1, 1]) { const w = WZ[s], put = (x, len) => L.push([x, y, s * HD, len, 0]); if (y > wz0 && y < wz1) { run(-e, w.c - w.w / 2, put); run(w.c + w.w / 2, e, put); } else put(0, 2 * e); }
    L.push([-HW, y2, 0, D + 0.5 - o, 1]); const f = HD + 0.2, put = (z, len) => L.push([HW, y2, z, len, 1]);
    if (y2 > 2.05) put(0, 2 * f); else for (const s of [-1, 1]) { const g = (a, b) => run(Math.min(s * a, s * b), Math.max(s * a, s * b), put), cut = y2 > wx0 && y2 < wx1; if (cut) { g(0.64, 0.98); g(1.78, f); } else g(0.64, f); }
  }
  const li = new THREE.InstancedMesh(lg, lm, L.length); L.forEach(([x, y, z, len, t], i) => { const f = 0.94 + r() * 0.12; m4.compose(pv.set(x, y, z), q.setFromAxisAngle(AY, t ? Math.PI / 2 : 0), sv.set(len, f, f)); li.setMatrixAt(i, m4); }); li.castShadow = li.receiveShadow = true; cab.add(li);
  const T = 0.12, clay = (x0, x1, y0, y1, z0, z1) => K.box(chink, x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  clay(-HW - T / 2, -HW + T / 2, 0, top, -HD, HD);
  for (const s of [-1, 1]) { const w = WZ[s], a = w.c - w.w / 2, b = w.c + w.w / 2, z0 = s * HD - T / 2, z1 = s * HD + T / 2; clay(-HW, a, 0, top, z0, z1); clay(b, HW, 0, top, z0, z1); clay(a, b, 0, wz0, z0, z1); clay(a, b, wz1, top, z0, z1); }
  for (const s of [-1, 1]) { const f = (a, b, y0, y1) => clay(HW - T / 2, HW + T / 2, y0, y1, Math.min(s * a, s * b), Math.max(s * a, s * b)); f(0.64, HD, 0, wx0); f(0.64, HD, wx1, top); f(0.64, 0.98, wx0, wx1); f(1.78, HD, wx0, wx1); } clay(HW - T / 2, HW + T / 2, 2.08, top, -0.64, 0.64);
  /* solids */
  const w2 = 0.17; solid(-HW - w2, -HW + w2, -1, 3.0, -HD, HD); solid(-HW - 0.95, -HW - 0.05, -1, 4.7, -0.5, 0.5, 3, 'rock');
  for (const s of [-1, 1]) {
    const w = WZ[s], a = w.c - w.w / 2, b = w.c + w.w / 2, z0 = s * HD - w2, z1 = s * HD + w2; solid(-HW, HW, -1, 3.0, z0, z1, 1); solid(-HW, a, -1, 3.0, z0, z1, 2); solid(b, HW, -1, 3.0, z0, z1, 2); solid(a, b, -1, wz0, z0, z1, 2); solid(a, b, wz1, 3.0, z0, z1, 2);
    const f = (c, d, y0, y1, who) => solid(HW - w2, HW + w2, y0, y1, s * c, s * d, who); f(0.64, HD + 0.15, -1, 3.0, 1); f(0.64, HD + 0.15, -1, wx0, 2); f(0.64, HD + 0.15, wx1, 3.0, 2); f(0.64, 0.98, wx0, wx1, 2); f(1.78, HD + 0.15, wx0, wx1, 2);
  }
  solid(HW - w2, HW + w2, -0.5, 2.08, -0.64, 0.64, 4); solid(HW - w2, HW + w2, 2.08, 3.0, -0.64, 0.64); solid(HW + 0.1, HW + 2.15, 2.30, 2.42, -HD, HD); solid(-HW, HW, -0.6, 0.015, -HD, HD, 2);

  /* windows: four panes each, sill, shutters outside */
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x9fb4ae, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.20, specularIntensity: 1, side: THREE.DoubleSide, depthWrite: false });
  const win = (axis, at, c, w, y0, y1, out) => {
    const b = (mat, u, h, d, cu, y, off) => axis === 'x' ? K.box(mat, d, h, u, at + out * off, y, cu) : K.box(mat, u, h, d, cu, y, at + out * off), ym = (y0 + y1) / 2, H = y1 - y0, hz = axis === 'x' ? trimH : trimX;
    for (const s of [-1, 1]) b(trim, 0.07, H + 0.04, 0.34, c + s * (w / 2 - 0.005), ym, 0); b(hz, w + 0.22, 0.055, 0.46, c, y0 - 0.005, 0); b(hz, w + 0.16, 0.06, 0.36, c, y1 + 0.005, 0);
    for (const s of [-1, 1]) { b(trim, 0.11, H + 0.12, 0.03, c + s * (w / 2 + 0.06), ym, 0.18); b(trim, 0.035, H, 0.035, c + s * (w / 2 - 0.055), ym, 0.02); } b(hz, w + 0.28, 0.11, 0.032, c, y1 + 0.07, 0.185); b(trim, 0.026, H, 0.03, c, ym, 0.02); b(hz, w, 0.026, 0.03, c, ym, 0.02); for (const s of [-1, 1]) b(hz, w, 0.035, 0.035, c, ym + s * (H / 2 - 0.045), 0.02);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, H - 0.08), glass); if (axis === 'x') { m.rotation.y = Math.PI / 2; m.position.set(at + out * 0.02, ym, c); } else m.position.set(c, ym, at + out * 0.02); m.renderOrder = 2; cab.add(m); HOUSE.panes.push({ axis, at: at + out * 0.02, c, w, y0, y1, mesh: m, ok: true });
    for (const s of [-1, 1]) { const sw = w / 2 + 0.02, cu = c + s * (w / 2 + 0.12 + sw / 2); for (let i = 0; i < 3; i++) b(trim, sw / 3 - 0.008, H + 0.04, 0.026, cu + (i - 1) * sw / 3, ym, 0.215); for (const k of [-1, 1]) b(hz, sw - 0.02, 0.07, 0.022, cu, ym + k * H * 0.32, 0.238); }
  };
  for (const w of WX) win('x', HW, w.c, w.w, wx0, wx1, 1); win('z', -HD, WZ[-1].c, WZ[-1].w, wz0, wz1, -1); win('z', HD, WZ[1].c, WZ[1].w, wz0, wz1, 1);

  /* door frame and door */
  for (const s of [-1, 1]) { K.box(trim, 0.40, 2.10, 0.055, HW, 1.05, s * 0.637); K.box(trim, 0.035, 2.18, 0.13, HW + 0.185, 1.08, s * 0.70); } K.box(trimH, 0.40, 0.06, 1.30, HW, 2.075, 0); K.box(trimH, 0.04, 0.15, 1.62, HW + 0.188, 2.16, 0); K.box(trimH, 0.46, 0.05, 1.26, HW + 0.02, 0.005, 0);
  {
    const g = new THREE.Group(), N = kit(), dm = woodM('#6a5238', 'P.yxz', 1.2), dh = woodM('#54402c', 'P.zyx'); for (let i = 0; i < 6; i++) N.box(dm, 0.038 + r() * 0.004, 2.0, 0.190, 0, 1.03, -0.10 - i * 0.194);
    for (const y of [0.36, 1.02, 1.70]) N.box(dh, 0.03, 0.12, 1.08, -0.034, y, -0.585); N.box(dh, 0.028, 0.11, 1.22, -0.033, 0.69, -0.585, 0.56, 0, 0);
    for (const y of [0.36, 1.70]) { N.box(GMAT.blued, 0.008, 0.045, 0.72, 0.024, y, -0.36); N.cyl(GMAT.blued, 0.014, 0.014, 0.10, 0.02, y, 0.004); for (let i = 0; i < 4; i++) N.cyl(GMAT.steel, 0.008, 0.008, 0.012, 0.028, y, -0.08 - i * 0.18, 0, 0, Math.PI / 2, 8); }
    for (const s of [-1, 1]) N.add(GMAT.blued, new THREE.TorusGeometry(0.055, 0.008, 8, 20, Math.PI), s * 0.022 - (s < 0 ? 0.015 : 0), 1.05, -1.08, 0, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2); N.box(GMAT.blued, 0.02, 0.03, 0.16, -0.052, 1.20, -1.12);
    N.build(g); g.position.set(HOUSE.door.hx, 0, HOUSE.door.hz); cab.add(g); HOUSE.door.g = g; const mq = fromHouse(HW, 0); HOUSE.door.mid.set(mq[0], cy + 1, mq[1]);
  }

  /* roof, gables, rafters and tie beams */
  const pit = 0.62, half = HD + 0.55, sl = half / Math.cos(pit), N2 = 13, M2 = 34, shk = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.026, 1), shake, N2 * M2 * 2), ridge = wallT + Math.tan(pit) * half - 0.18, under = woodM('#6d583f', 'P', 0.8); let si = 0;
  for (const s of [-1, 1]) {
    const ro = mesh(new THREE.BoxGeometry(W + 1.3, 0.05, sl), under, 0, (wallT - 0.18 + ridge) / 2, s * half / 2, cab); ro.rotation.x = s * pit;
    for (let i = 0; i < N2; i++) for (let j = 0; j < M2; j++) { const u = (i + 0.5) / N2, w = (W + 1.35) / M2; m4.compose(pv.set(-(W + 1.35) / 2 + (j + 0.5) * w + rnd2(r) * 0.01, lerp(ridge, wallT - 0.18, u) + 0.045 + r() * 0.012, s * half * u), q.setFromEuler(new THREE.Euler(s * (pit - 0.055), rnd2(r) * 0.02, rnd2(r) * 0.015)), sv.set(w * (0.86 + r() * 0.12), 1, sl / N2 * 1.42)); shk.setMatrixAt(si++, m4); }
    for (let i = 0; i < 6; i++) K.box(trimH, 0.09, 0.12, sl - 0.25, -2.9 + i * 1.16, (wallT - 0.18 + ridge) / 2 - 0.10, s * half / 2 - s * 0.03, s * pit, 0, 0);
    for (let i = 0; i < 18; i++) { const z = (i - 8.5) * D / 18, h = Math.max(0.05, Math.tan(pit) * (HD - Math.abs(z)) + 0.28); K.box(trim, 0.035, h, D / 18 - 0.004, s * (HW + 0.02), wallT - 0.12 + h / 2, z); }
  }
  shk.castShadow = shk.receiveShadow = true; cab.add(shk); mesh(log(0.07, 0.07, W + 1.4, 8).rotateZ(Math.PI / 2), lm, 0, ridge + 0.05, 0, cab);
  for (const x of [-1.75, 0.35, 2.2]) { K.add(lm, log(0.085, 0.09, D - 0.2, 10).rotateX(Math.PI / 2), x, 2.80, 0); K.box(trim, 0.08, 1.2, 0.08, x, 3.4, 0); }

  /* foundation, porch with a step, chimney */
  mesh(new THREE.BoxGeometry(W + 0.3, 0.9, D + 0.3), noisy(new THREE.MeshStandardMaterial({ roughness: 1 }), 'float a = fbm3(P, 5.0), b = fbm3(P, 24.0); diffuseColor.rgb = vec3(0.20, 0.17, 0.135) * mix(0.5, 1.3, a) * mix(0.8, 1.15, b); gH = a * 0.02;'), 0, -0.46, 0, cab);
  for (let i = 0; i < 12; i++) K.box(trimH, 0.155, 0.05, D + 0.2, HW + 0.26 + i * 0.165, -0.015 + r() * 0.004, 0);
  for (const s of [-1, 1]) K.box(trimX, 2.0, 0.14, 0.06, HW + 1.15, -0.11, s * (D / 2 + 0.07)); K.box(trimH, 0.06, 0.20, D + 0.2, HW + 2.15, -0.13, 0); K.box(trimH, 0.34, 0.05, 1.5, HW + 2.36, -0.12, 0); for (const s of [-1, 1]) K.box(trimX, 0.32, 0.12, 0.05, HW + 2.34, -0.20, s * 0.68);
  for (const s of [-1, 1]) { K.add(fence, log(0.065, 0.075, 2.5), HW + 2.05, 1.15, s * HD * 0.96); solid(HW + 1.96, HW + 2.14, -0.5, 2.4, s * HD * 0.96 - 0.09, s * HD * 0.96 + 0.09); }
  const pr = mesh(new THREE.BoxGeometry(2.5, 0.05, D + 0.7), shake, HW + 1.12, 2.52, 0, cab); pr.rotation.z = -0.13; mesh(log(0.06, 0.06, D + 0.6, 8).rotateX(Math.PI / 2), lm, HW + 2.05, 2.36, 0, cab);
  const ch = new THREE.InstancedMesh(rockGeo(9, 3), rock, 190); for (let i = 0; i < 190; i++) { const ly = Math.floor(i / 10), k = i % 10, y = -0.3 + ly * 0.255, sc = ly < 7 ? 1 : 0.74, px = [-0.42, -0.14, 0.14, 0.42, 0.42, 0.42, 0.14, -0.14, -0.42, -0.42][k], pz = [-0.46, -0.46, -0.46, -0.46, 0, 0.46, 0.46, 0.46, 0.46, 0][k]; m4.compose(pv.set(-HW - 0.45 + px * sc * (px > 0 ? 0.55 : 1), y, pz * sc + rnd2(r) * 0.02), q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)), sv.set(0.19, 0.19 + r() * 0.03, 0.19)); ch.setMatrixAt(i, m4); ch.setColorAt(i, new THREE.Color().setScalar(0.85 + r() * 0.5)); } ch.castShadow = ch.receiveShadow = true; cab.add(ch); K.box(chink, 0.62, 4.7, 0.75, -HW - 0.49, 2.05, 0);

  furnish(K, log, lm, fence, rock, chink, trim, trimH, r);
  K.build(cab);
  const c = fromHouse(HW + 0.6, 1.95), d = fromHouse(HW + 0.65, -2.1), e = fromHouse(-1.5, HD + 0.75), b2 = fromHouse(HW + 1.5, -1.5), c3 = fromHouse(HW + 1.1, 1.15); barrel(c[0], cy, c[1]); barrel(d[0], cy, d[1]); barrel(e[0], heightAt(e[0], e[1]), e[1]);
  addMover(bucket(), b2[0], cy + 0.012, b2[1], 0.4, { r: 0.15, h: 0.27, m: 2.2, half: 0.14 }); addMover(chair(), c3[0], cy + 0.012, c3[1], CABIN.yaw + 0.2, { r: 0.22, h: 0.92, m: 5, half: 0.19 });
}

/* ================= the room ================= */
function furnish(K, log, lm, fence, rock, chink, trim, trimH, r) {
  const W = HOUSE.W, D = HOUSE.D, HW = W / 2, HD = D / 2, cy = HOUSE.cy, m4 = new THREE.Matrix4(), q = new Q4(), pv = new V3(), sv = new V3(), cab = HOUSE.door.g.parent;
  const floorM = woodM('#80603f', 'P', 0.9, 0.22), oak = woodM('#75502f', 'P', 1.2, 0.12), oakY = woodM('#75502f', 'P.yxz', 1.2, 0.12), oakZ = woodM('#75502f', 'P.zyx', 1.2, 0.12), iron = GMAT.blued, tin = GMAT.steel;
  for (let i = 0; i < 26; i++) { const z = -HD + 0.10 + (i + 0.5) * (D - 0.2) / 26, cut = -1.6 + 3.6 * r(), w = (D - 0.2) / 26 - 0.005; for (const [a, b] of [[-HW + 0.1, cut - 0.002], [cut + 0.002, HW - 0.1]]) K.box(floorM, b - a, 0.03, w, (a + b) / 2, 0.004 + r() * 0.0025, z, rnd2(r) * 0.002); }
  const floor = (x, z, hx, hz, top, step) => { const p = fromHouse(x, z); FLOORS.push({ x: p[0], z: p[1], hx, hz, yaw: CABIN.yaw, top: cy + top, step }); };
  floor(0, 0, HW + 0.14, HD + 0.14, 0.02, 0.45); floor(HW + 1.15, 0, 1.04, HD + 0.1, 0.012, 0.45); floor(HW + 2.36, 0, 0.2, 0.75, -0.095, 0.4);
  const shelf = (x, y, z, hx, hz) => { const p = fromHouse(x, z); TABLES.push({ x: p[0], z: p[1], hx, hz, yaw: CABIN.yaw, top: cy + y }); }, put = (type, x, y, z) => { const p = fromHouse(x, z); return makeBody(type, p[0], cy + y, p[1]); }, stand = (x, y, z, hx, hz) => floor(x, z, hx, hz, y, 0.14);
  K.box(oak, W - 0.3, 0.11, 0.03, 0, 0.07, -HD + 0.155); K.box(oak, W - 0.3, 0.11, 0.03, 0, 0.07, HD - 0.155); for (const s of [-1, 1]) K.box(oakZ, 0.03, 0.11, HD - 0.75, HW - 0.155, 0.07, s * (HD + 0.62) / 2);
  { // fireplace: fieldstone with an open hearth, a thick mantel and the breast going up to the roof
    const S = [], add = (y, z, x, s, k = 1) => S.push([x, y, z, s, k]);
    for (let j = 0; j < 4; j++) for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { add(0.12 + j * 0.205, s * (0.505 + i * 0.215), -2.97 + r() * 0.02, 0.125); add(0.12 + j * 0.21, s * 0.66, -3.10 - i * 0.18, 0.125); }
    for (let i = 0; i < 6; i++) { add(0.93, (i - 2.5) * 0.245, -2.96, 0.135); add(1.13, (i - 2.5) * 0.245 + 0.05, -2.99, 0.130); }
    for (let j = 0; j < 9; j++) for (let i = 0; i < 4; i++) add(1.52 + j * 0.205, (i - 1.5) * 0.25 + (j % 2) * 0.06, -3.08, 0.135); for (let i = 0; i < 9; i++) add(0.035, (i - 4) * 0.175, -2.66 + (i % 2) * 0.03, 0.115, 0.32);
    const im = new THREE.InstancedMesh(rockGeo(12, 3), rock, S.length); S.forEach(([x, y, z, s, k], i) => { m4.compose(pv.set(x, y, z), q.setFromEuler(new THREE.Euler(k < 1 ? 0 : r() * 6, r() * 6, k < 1 ? 0 : r() * 6)), sv.set(s, s * k, s * (k < 1 ? 1.1 : 1))); im.setMatrixAt(i, m4); im.setColorAt(i, new THREE.Color().setScalar(0.8 + r() * 0.55)); }); im.castShadow = im.receiveShadow = true; cab.add(im);
    const soot = noisy(new THREE.MeshStandardMaterial({ roughness: 1 }), 'float a = fbm3(P, 11.0); diffuseColor.rgb = vec3(0.030, 0.026, 0.024) * mix(0.5, 2.6, a); gH = a * 0.01;');
    for (const s of [-1, 1]) K.box(chink, 0.40, 0.86, 0.36, -3.16, 0.43, s * 0.60); K.box(chink, 0.40, 0.34, 1.50, -3.16, 1.03, 0); K.box(chink, 0.28, 2.6, 0.98, -3.21, 2.5, 0);
    K.box(soot, 0.03, 0.86, 0.86, -3.33, 0.43, 0); for (const s of [-1, 1]) K.box(soot, 0.42, 0.86, 0.02, -3.15, 0.43, s * 0.415); K.box(soot, 0.42, 0.02, 0.84, -3.15, 0.855, 0); K.box(soot, 0.60, 0.03, 0.84, -3.05, 0.022, 0);
    K.box(oakZ, 0.34, 0.085, 1.72, -2.99, 1.345, 0); solid(-HW, -2.80, -0.5, 1.39, -0.80, 0.80, 3, 'rock'); solid(-HW, -2.93, 1.39, 4.2, -0.52, 0.52, 2, 'rock'); shelf(-2.99, 1.388, 0, 0.16, 0.85);
    const coal = noisy(new THREE.MeshStandardMaterial({ roughness: 1, emissive: 0xffffff }), 'float a = fbm3(P, 26.0), b = nz(P, 120.0); float hot = smoothstep(0.50, 0.68, a + (0.14 - P.y) * 0.9); diffuseColor.rgb = mix(vec3(0.05, 0.04, 0.035), vec3(0.16, 0.14, 0.13), b); totalEmissiveRadiance = vec3(3.2, 0.62, 0.07) * hot * (0.6 + 0.6 * b);');
    for (const [x, y, z, a, l] of [[-3.06, 0.14, 0, 0.1, 0.56], [-3.16, 0.14, 0.02, -0.15, 0.5], [-3.10, 0.235, -0.01, 0.35, 0.46]]) K.add(coal, log(0.047, 0.052, l, 10).rotateX(Math.PI / 2 + 0.04), x, y, z, 0, a, 0); K.add(coal, pillowGeo(0.30, 0.075, 0.5, 2, 0.03, 20), -3.10, 0.05, 0);
    for (const s of [-1, 1]) { K.box(iron, 0.42, 0.022, 0.022, -3.06, 0.085, s * 0.19); K.cyl(iron, 0.011, 0.014, 0.34, -2.86, 0.18, s * 0.19); K.add(iron, new THREE.SphereGeometry(0.024, 14, 10), -2.86, 0.36, s * 0.19); }
    K.cyl(iron, 0.008, 0.008, 0.74, -3.02, 0.80, 0, Math.PI / 2, 0, 0, 8); K.cyl(iron, 0.004, 0.004, 0.22, -3.02, 0.69, 0.05, 0, 0, 0, 6); K.turn(iron, [[0, 0], [0.07, 0.005], [0.105, 0.05], [0.11, 0.11], [0.095, 0.15], [0.102, 0.158], [0.088, 0.158], [0.098, 0.10], [0, 0.02]], -3.02, 0.43, 0.05, 26); K.add(iron, new THREE.TorusGeometry(0.095, 0.004, 6, 20, Math.PI), -3.02, 0.58, 0.05, 0, Math.PI / 2, 0);
    for (let i = 0; i < 13; i++) { const k = i < 6 ? [i, 0] : i < 10 ? [i - 5.5, 1] : [i - 9, 2]; K.add(i % 3 ? lm : fence, log(0.048 + r() * 0.012, 0.055, 0.42 + r() * 0.06, 9).rotateZ(Math.PI / 2), -3.08 + rnd2(r) * 0.03, 0.075 + k[1] * 0.098, -0.98 - k[0] * 0.112, 0, rnd2(r) * 0.08, 0); } solid(-HW, -2.84, 0, 0.36, -1.66, -0.90); K.cyl(iron, 0.007, 0.007, 0.78, -2.86, 0.40, 0.88, 0, 0, 0.16, 8);
  }
  { // antlers above the mantel, candles, clock, bottles
    const bone = antlerMat(); for (const s of [-1, 1]) for (const g of antlerGeos(s, 1.15)) K.add(bone, g, -2.90, 2.12, s * 0.03); K.add(oak, new THREE.CylinderGeometry(0.13, 0.15, 0.03, 24).rotateZ(Math.PI / 2).scale(1, 1.3, 1), -2.925, 2.10, 0);
    const wax = new THREE.MeshPhysicalMaterial({ color: 0xe9dcc0, roughness: 0.45, emissive: 0x6a3a10, emissiveIntensity: 0.5 }), face = new THREE.MeshStandardMaterial({ color: 0xe6dcc4, roughness: 0.6 });
    for (const z of [-0.70, 0.72]) { K.turn(tin, [[0, 0], [0.05, 0], [0.052, 0.012], [0.02, 0.012], [0.018, 0.05], [0, 0.05]], -2.99, 1.388, z, 20); K.cyl(wax, 0.0125, 0.013, 0.10, -2.99, 1.485, z, 0, 0, 0, 12); }
    K.box(oakZ, 0.11, 0.25, 0.17, -3.02, 1.515, -0.36); K.add(tin, new THREE.CylinderGeometry(0.066, 0.066, 0.01, 28).rotateZ(Math.PI / 2), -2.962, 1.545, -0.36); K.add(face, new THREE.CylinderGeometry(0.058, 0.058, 0.014, 28).rotateZ(Math.PI / 2), -2.960, 1.545, -0.36); K.box(GMAT.dark, 0.003, 0.045, 0.005, -2.951, 1.563, -0.36); K.box(GMAT.dark, 0.003, 0.005, 0.032, -2.951, 1.545, -0.346);
    for (const z of [0.18, 0.40]) put('bottle', -2.97, 1.39, z); put('can', -2.97, 1.39, 0.55);
  }
  { // bed: rope frame, straw tick, wool blanket, pillow
    const x0 = -3.28, x1 = -1.28, z0 = 1.28, z1 = 2.28, xm = (x0 + x1) / 2, zm = (z0 + z1) / 2;
    for (const [x, h] of [[x0 + 0.04, 1.05], [x1 - 0.04, 0.72]]) { for (const z of [z0 + 0.04, z1 - 0.04]) { K.cyl(oakY, 0.034, 0.040, h, x, h / 2, z); K.add(oakY, new THREE.SphereGeometry(0.046, 16, 12), x, h + 0.02, z); } for (let i = 0; i < (h > 1 ? 3 : 2); i++) K.box(oakZ, 0.024, 0.13, z1 - z0 - 0.08, x, h - 0.12 - i * 0.17, zm); }
    for (const z of [z0 + 0.04, z1 - 0.04]) K.box(oak, x1 - x0 - 0.08, 0.15, 0.035, xm, 0.36, z);
    const ticking = clothM('float s = step(0.62, fract(P.z * 26.0)); k = mix(vec3(0.60, 0.54, 0.43), vec3(0.22, 0.27, 0.36), s);'), linen = clothM('k = vec3(0.64, 0.585, 0.48);'), quilt = clothM('float s = fract(P.x * 1.35 + 0.1), b = step(0.10, s) * step(s, 0.17) + step(0.22, s) * step(s, 0.245) + step(0.025, s) * step(s, 0.05); k = mix(vec3(0.30, 0.045, 0.035), vec3(0.05, 0.045, 0.045), b);');
    K.add(ticking, pillowGeo(x1 - x0 - 0.10, 0.19, z1 - z0 - 0.07, 6, 0.012), xm, 0.50, zm); K.add(linen, pillowGeo(0.36, 0.15, 0.66, 2.8, 0.022), x0 + 0.30, 0.64, zm, 0, 0, 0.18);
    const g = new THREE.BoxGeometry(1.34, 0.03, 1.16, 46, 1, 40), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); let y = p.getY(i), z = p.getZ(i); const e = Math.max(0, Math.abs(z) - 0.47), f = (vnoise(x * 5 + 2, 3, z * 4) - 0.5) * 0.030 + (vnoise(x * 14, 7, z * 11) - 0.5) * 0.010; if (e > 0) { y -= e * 2.6; z = Math.sign(z) * (0.485 + (vnoise(x * 11, 1, 3) - 0.3) * 0.05 * Math.min(1, e * 9)); } p.setXYZ(i, x, y + f + 0.015 * Math.exp(-(((x + 0.63) * 18) ** 2)), z); } g.computeVertexNormals(); K.add(quilt, g, xm + 0.28, 0.610, zm);
    solid(x0, x1, 0, 0.60, z0, z1); solid(x0, x0 + 0.08, 0, 1.08, z0, z1); solid(x1 - 0.08, x1, 0, 0.75, z0, z1); stand(xm, 0.60, zm, 0.93, 0.48);
  }
  { // table under the window with a late breakfast, two chairs that can be shoved about
    const x = 0.35, z = -0.95, w = 1.30, d = 0.80, h = 0.75; for (let i = 0; i < 5; i++) K.box(oak, w, 0.032, d / 5 - 0.004, x, h - 0.016, z + (i - 2) * d / 5); for (const s of [-1, 1]) { K.box(oakZ, 0.03, 0.09, d - 0.16, x + s * (w / 2 - 0.10), h - 0.08, z); K.box(oak, w - 0.2, 0.09, 0.028, x, h - 0.08, z + s * (d / 2 - 0.09)); for (const t of [-1, 1]) K.box(oakY, 0.062, h - 0.03, 0.062, x + s * (w / 2 - 0.10), (h - 0.03) / 2, z + t * (d / 2 - 0.10)); }
    solid(x - w / 2, x + w / 2, h - 0.12, h, z - d / 2, z + d / 2, 2); solid(x - w / 2, x + w / 2, 0, h, z - d / 2, z + d / 2, 1); shelf(x, h + 0.001, z, w / 2, d / 2); stand(x, h, z, w / 2, d / 2);
    const enam = new THREE.MeshPhysicalMaterial({ color: 0xd8dcd9, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.15 }), blue = new THREE.MeshPhysicalMaterial({ color: 0x27425c, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 });
    const plate = (a, b) => { K.turn(enam, [[0, 0.003], [0.07, 0.003], [0.112, 0.018], [0.114, 0.022], [0.07, 0.008], [0, 0.008]], a, h, b, 32); K.add(blue, new THREE.TorusGeometry(0.1135, 0.0022, 6, 36).rotateX(Math.PI / 2), a, h + 0.021, b); };
    const mug = (a, b, ry) => { K.turn(enam, [[0, 0], [0.036, 0], [0.040, 0.004], [0.041, 0.082], [0.0385, 0.082], [0.0375, 0.008], [0, 0.008]], a, h, b, 26); K.add(blue, new THREE.TorusGeometry(0.040, 0.0022, 6, 28).rotateX(Math.PI / 2), a, h + 0.082, b); K.add(enam, new THREE.TorusGeometry(0.024, 0.004, 6, 16, Math.PI), a + Math.cos(ry) * 0.040, h + 0.043, b - Math.sin(ry) * 0.040, 0, ry, -Math.PI / 2); };
    plate(x - 0.36, z + 0.05); plate(x + 0.38, z + 0.10); mug(x - 0.40, z - 0.18, 1); mug(x + 0.20, z + 0.24, 2.4); for (const [a, b] of [[x - 0.50, z + 0.05], [x + 0.24, z + 0.10]]) K.box(tin, 0.016, 0.002, 0.18, a, h + 0.004, b);
    const bread = clothM('k = mix(vec3(0.20, 0.095, 0.03), vec3(0.42, 0.25, 0.10), nz(P, 30.0));', 0.8); K.add(bread, pillowGeo(0.24, 0.10, 0.13, 2.4, 0.012, 16), x + 0.02, h + 0.052, z + 0.02, 0, 0.5, 0);
    K.turn(blue, [[0, 0], [0.072, 0], [0.076, 0.01], [0.066, 0.10], [0.045, 0.165], [0.047, 0.172], [0.040, 0.172], [0, 0.180]], x + 0.04, h, z - 0.24, 30); K.add(blue, new THREE.TorusGeometry(0.05, 0.006, 8, 18, Math.PI), x + 0.10, h + 0.09, z - 0.24, 0, 0, -Math.PI / 2); K.cyl(blue, 0.008, 0.013, 0.10, x - 0.045, h + 0.12, z - 0.24, 0, 0, 0.7, 10); // coffee pot
    const paper = new THREE.MeshStandardMaterial({ color: 0xdccfae, roughness: 0.9 }); for (let i = 0; i < 5; i++) K.box(paper, 0.063, 0.0008, 0.088, x + 0.45 + i * 0.013, h + 0.002 + i * 0.0009, z - 0.20 + i * 0.006, 0, -0.5 + i * 0.22, 0); put('bottle', x - 0.14, h + 0.001, z - 0.26); put('can', x - 0.10, h + 0.001, z + 0.27);
    for (const [cx, cz, a] of [[x - 0.95, z + 0.12, 0.10], [x + 0.30, z + 0.78, Math.PI / 2 + 0.15]]) { const c = fromHouse(cx, cz); addMover(chair(), c[0], cy + 0.02, c[1], CABIN.yaw + a, { r: 0.22, h: 0.92, m: 5, half: 0.19 }); }
    const bk = fromHouse(1.95, 1.95); addMover(bucket(), bk[0], cy + 0.02, bk[1], 1, { r: 0.15, h: 0.27, m: 2.2, half: 0.14 });
  }
  { // dresser with provisions on the window wall
    const x = -1.75, z = -2.14, w = 1.25; K.box(oak, w, 0.035, 0.46, x, 0.86, z + 0.02); for (const s of [-1, 1]) { K.box(oakY, 0.03, 0.85, 0.42, x + s * (w / 2 - 0.02), 0.43, z + 0.02); K.box(oakY, 0.028, 1.12, 0.21, x + s * (w / 2 - 0.02), 1.43, z - 0.08); }
    for (const s of [-1, 1]) { const c = x + s * (w / 4 - 0.01); K.box(oakY, w / 2 - 0.05, 0.60, 0.024, c, 0.36, z + 0.235); K.box(oakY, w / 2 - 0.17, 0.46, 0.012, c, 0.36, z + 0.250); K.box(oak, w / 2 - 0.05, 0.14, 0.024, c, 0.755, z + 0.235); K.add(GMAT.brass, new THREE.SphereGeometry(0.014, 12, 10), c, 0.755, z + 0.258); K.add(GMAT.brass, new THREE.SphereGeometry(0.012, 12, 10), x + s * 0.045, 0.42, z + 0.268); } K.box(oak, w, 0.07, 0.36, x, 0.035, z + 0.02);
    for (const y of [1.28, 1.64]) { K.box(oak, w - 0.06, 0.022, 0.20, x, y, z - 0.08); shelf(x, y + 0.012, z - 0.08, w / 2 - 0.05, 0.10); } K.box(oak, w + 0.06, 0.03, 0.25, x, 1.995, z - 0.08); shelf(x, 0.879, z + 0.02, w / 2, 0.23);
    solid(x - w / 2, x + w / 2, 0, 0.875, z - 0.23, z + 0.27); solid(x - w / 2, x + w / 2, 0.875, 2.0, z - 0.23, z - 0.17, 2); solid(x - w / 2, x + w / 2, 0.9, 2.0, z - 0.23, z + 0.03, 1);
    for (const [t, a, y] of [['can', -0.45, 1.292], ['can', -0.33, 1.292], ['can', -0.20, 1.292], ['bottle', 0.02, 1.292], ['bottle', 0.16, 1.292], ['can', 0.40, 1.292], ['bottle', -0.42, 1.652], ['can', 0.28, 1.652], ['can', 0.42, 1.652]]) put(t, x + a, y, z - 0.08);
    const jar = noisy(new THREE.MeshPhysicalMaterial({ roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.3 }), 'float a = fbm3(P, 14.0); diffuseColor.rgb = mix(vec3(0.34, 0.27, 0.19), vec3(0.17, 0.09, 0.045), clamp(smoothstep(0.0, 0.04, P.y - 1.78 + (a - 0.5) * 0.05) + smoothstep(0.0, 0.03, P.y - 1.06) * step(P.y, 1.3), 0.0, 1.0)); gR = (a - 0.5) * 0.2;');
    for (const [a, y, s] of [[-0.12, 1.652, 0.8], [0.06, 1.652, 0.95], [-0.42, 0.878, 1.15]]) K.add(jar, new THREE.LatheGeometry([[0, 0], [0.07, 0], [0.092, 0.05], [0.095, 0.12], [0.07, 0.175], [0.055, 0.19], [0.06, 0.205], [0.05, 0.205], [0, 0.20]].map(([p, v]) => new THREE.Vector2(p * s, v * s)), 28), x + a, y, z + (y < 1 ? 0.02 : -0.08));
    const sack = clothM('k = vec3(0.44, 0.35, 0.22) * mix(0.7, 1.1, nz(P, 180.0));'); K.add(sack, pillowGeo(0.27, 0.36, 0.22, 2.6, 0.03, 12), x + 0.36, 1.05, z + 0.04); K.add(sack, pillowGeo(0.40, 0.52, 0.34, 2.8, 0.04, 9), x - 0.88, 0.27, z + 0.06); K.add(sack, pillowGeo(0.36, 0.44, 0.32, 2.6, 0.04, 9), x - 1.22, 0.23, z + 0.12, 0, 0.6, 0.1); solid(x - 1.42, x - 0.66, 0, 0.48, z - 0.2, z + 0.28);
  }
  { // chest with cartridges at the foot of the bed
    const x = -0.72, z = 1.98; HOUSE.chest = [x, z]; K.box(oak, 0.84, 0.34, 0.44, x, 0.19, z); K.add(oak, new THREE.CylinderGeometry(0.22, 0.22, 0.84, 24).rotateZ(Math.PI / 2).scale(1, 0.62, 1), x, 0.36, z);
    for (const s of [-1, 0, 1]) { K.box(iron, 0.035, 0.345, 0.448, x + s * 0.34, 0.19, z); K.add(iron, new THREE.CylinderGeometry(0.2235, 0.2235, 0.035, 24).rotateZ(Math.PI / 2).scale(1, 0.62, 1), x + s * 0.34, 0.36, z); } K.box(GMAT.brass, 0.07, 0.09, 0.012, x, 0.33, z - 0.226); solid(x - 0.42, x + 0.42, 0, 0.49, z - 0.22, z + 0.22); stand(x, 0.49, z, 0.42, 0.2);
    const carton = clothM('k = mix(vec3(0.46, 0.30, 0.12), vec3(0.30, 0.06, 0.04), step(abs(P.y - 0.525), 0.011));', 0.85); for (let i = 0; i < 3; i++) K.box(carton, 0.10, 0.05, 0.065, x - 0.22 + i * 0.115, 0.523, z + 0.02 * i, 0, 0.1 * i, 0);
  }
  buildRack(K, oak, oakY, oakZ, iron);
  { // pegs by the door with a coat, a rope and the Sunday hat; broom; washstand
    K.box(oak, 1.0, 0.09, 0.025, 2.72, 1.72, HD - 0.16); for (let i = 0; i < 4; i++) K.cyl(oakY, 0.011, 0.014, 0.12, 2.34 + i * 0.25, 1.735, HD - 0.215, -1.25, 0, 0, 10);
    const coat = clothM('k = vec3(0.21, 0.145, 0.085);'); coat.side = THREE.DoubleSide;
    { const g = new THREE.CylinderGeometry(0.12, 0.25, 1.0, 46, 30, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), t = 0.5 - y, f = 1 + 0.16 * Math.sin(a * 7 + 1.4 * Math.sin(y * 3)) * t * t + 0.05 * Math.sin(a * 15 + 2) * t, sh = 1 + 0.55 * Math.exp(-(((t - 0.12) * 9) ** 2)); p.setXYZ(i, p.getX(i) * f * 0.92 * sh, y - 0.05 * Math.abs(Math.cos(a)) * Math.exp(-t * 6), p.getZ(i) * f * 0.42 - 0.02); } g.computeVertexNormals(); K.add(coat, g, 2.60, 1.20, HD - 0.275); }
    for (const s of [-1, 1]) K.add(coat, pillowGeo(0.13, 0.66, 0.13, 2.6, 0.03, 10), 2.60 + s * 0.24, 1.27, HD - 0.26, 0, 0, s * 0.10);
    const rope = clothM('k = mix(vec3(0.30, 0.22, 0.12), vec3(0.50, 0.40, 0.25), step(0.5, fract((P.x + P.y + P.z) * 70.0)));'); for (let i = 0; i < 7; i++) K.add(rope, new THREE.TorusGeometry(0.155 + rnd2(r) * 0.012, 0.0075, 8, 44).scale(0.82, 1.15, 1), 2.84 + rnd2(r) * 0.01, 1.565 + rnd2(r) * 0.01, HD - 0.215 - i * 0.006, rnd2(r) * 0.05, 0, rnd2(r) * 0.1);
    const felt = clothM('k = vec3(0.045, 0.038, 0.034);'); felt.side = THREE.DoubleSide;
    { const g = new THREE.LatheGeometry([[0, 0.125], [0.04, 0.128], [0.078, 0.115], [0.088, 0.07], [0.094, 0.0], [0.13, -0.006], [0.185, 0.006], [0.187, 0.001], [0.13, -0.012], [0.09, -0.006]].map(([a, b]) => new THREE.Vector2(a, b)), 40), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rr = Math.hypot(x, z); p.setY(i, y + (rr > 0.11 ? (z * z - x * x * 0.2) * 7.2 * (rr - 0.1) : 0) - (y > 0.1 ? 0.035 * Math.exp(-((z * 30) ** 2)) : 0)); } g.computeVertexNormals(); K.add(felt, g, 3.08, 1.70, HD - 0.235, -Math.PI / 2 + 0.2, 0, 0); }
    K.cyl(oakY, 0.012, 0.013, 1.25, 3.22, 0.76, HD - 0.24, -0.10, 0, 0.03, 10); K.add(rope, new THREE.CylinderGeometry(0.03, 0.12, 0.30, 24, 1).scale(1, 1, 0.45), 3.24, 0.17, HD - 0.30, -0.10, 0, 0.03);
    const x = 1.25, z = HD - 0.36, en = new THREE.MeshPhysicalMaterial({ color: 0xe4e4dc, roughness: 0.22, clearcoat: 0.7, side: THREE.DoubleSide }); K.box(oak, 0.62, 0.028, 0.40, x, 0.78, z); for (const s of [-1, 1]) for (const t of [-1, 1]) K.cyl(oakY, 0.018, 0.022, 0.77, x + s * 0.27, 0.385, z + t * 0.16, 0, 0, 0, 10); K.box(oak, 0.56, 0.022, 0.34, x, 0.22, z);
    K.turn(en, [[0, 0.004], [0.07, 0.004], [0.13, 0.06], [0.165, 0.085], [0.168, 0.09], [0.13, 0.066], [0.07, 0.010], [0, 0.010]], x - 0.08, 0.795, z, 36); K.turn(en, [[0, 0], [0.055, 0], [0.08, 0.06], [0.07, 0.13], [0.04, 0.19], [0.048, 0.235], [0.044, 0.235], [0.035, 0.19], [0, 0.02]], x + 0.20, 0.795, z + 0.04, 28); K.add(en, new THREE.TorusGeometry(0.05, 0.007, 8, 18, Math.PI), x + 0.275, 0.91, z + 0.04, 0, 0, -Math.PI / 2); solid(x - 0.31, x + 0.31, 0, 0.79, z - 0.2, z + 0.2); shelf(x, 0.795, z, 0.31, 0.2);
  }
  { // braided rug
    const rug = noisy(new THREE.MeshStandardMaterial({ roughness: 1 }), 'vec2 e = vec2((P.x + 0.95) / 1.05, (P.z - 0.35) / 0.72); float rr = length(e) * 15.0 + (nz(P, 8.0) - 0.5) * 0.5, b = floor(rr), a = atan(e.y, e.x), br = sin(a * (b * 9.0 + 12.0)) * 0.5 + 0.5, f = abs(fract(rr) - 0.5) * 2.0; float h = fract(sin(b * 12.98) * 4375.5); vec3 k = h < 0.28 ? vec3(0.27, 0.05, 0.035) : h < 0.5 ? vec3(0.075, 0.11, 0.135) : h < 0.74 ? vec3(0.40, 0.32, 0.20) : vec3(0.15, 0.09, 0.05); diffuseColor.rgb = k * mix(0.65, 1.15, br) * mix(1.0, 0.45, smoothstep(0.75, 1.0, f)); gH = (1.0 - f * f) * 0.005 + br * 0.0015;');
    K.add(rug, new THREE.CircleGeometry(1, 72).scale(1.05, 0.72, 1).rotateX(-Math.PI / 2), -0.95, 0.0285, 0.35); K.add(rug, new THREE.CylinderGeometry(1, 1.005, 0.011, 72, 1, true).scale(1.05, 1, 0.72), -0.95, 0.0235, 0.35);
  }
  { // lantern on a chain over the table: it can be shot at and swings
    const o = fromHouse(0.35, -0.75), g = new THREE.Group(), i = new THREE.Group(), N = kit(), Ln = 0.50; g.position.set(o[0], cy + 2.70, o[1]); g.rotation.y = CABIN.yaw + Math.PI / 2; scene.add(g); g.add(i); i.rotation.order = 'ZYX';
    for (let k = 0; k < 7; k++) N.add(iron, new THREE.TorusGeometry(0.017, 0.0032, 6, 12).scale(0.7, 1.25, 1), 0, -0.02 - k * 0.038, 0, 0, k % 2 ? Math.PI / 2 : 0, 0); N.add(iron, new THREE.TorusGeometry(0.085, 0.0035, 6, 24, Math.PI), 0, -0.385, 0);
    N.turn(iron, [[0, 0.16], [0.028, 0.158], [0.032, 0.13], [0.055, 0.115], [0.058, 0.105], [0, 0.105]], 0, -Ln, 0, 26); N.turn(iron, [[0, -0.135], [0.072, -0.135], [0.076, -0.125], [0.070, -0.085], [0.045, -0.07], [0, -0.07]], 0, -Ln, 0, 28); for (const s of [-1, 1]) N.cyl(iron, 0.004, 0.004, 0.25, s * 0.066, -Ln - 0.01, 0, 0, 0, 0, 8);
    N.add(new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 4.2, 1.5) }), new THREE.SphereGeometry(0.014, 12, 10).scale(1, 2.1, 0.6), 0, -Ln - 0.02, 0); N.build(i, false);
    const gl = new THREE.Mesh(new THREE.LatheGeometry([[0.040, -0.07], [0.056, -0.03], [0.058, 0.02], [0.042, 0.075], [0.036, 0.105]].map(([a, b]) => new THREE.Vector2(a, b)), 28), new THREE.MeshPhysicalMaterial({ color: 0xffe2b4, roughness: 0.05, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, emissive: 0xffa040, emissiveIntensity: 0.25 })); gl.position.y = -Ln; gl.renderOrder = 3; i.add(gl);
    PLATES.push({ g: i, a: 0.02, w: 0, tw: 0, tv: 0, L: Ln, r: 0.085, m: 2.6, ball: 1, n: new V3(HN, 0, HC), o: new V3(o[0], cy + 2.70, o[1]), touch: {} });
  }
}
/* one side of a mule deer's rack: the main beam forks twice; the base sits at the origin, +x forward, s = side */
function antlerGeos(s, k = 1) {
  const tube = (pts, r0, r1) => {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0] * k, p[1] * k, p[2] * k * s))), n = 14, g = new THREE.TubeGeometry(c, n, 1, 8, false), p = g.attributes.position;
    for (let i = 0; i <= n; i++) { const q = c.getPointAt(i / n), rr = lerp(r0, r1, Math.pow(i / n, 0.9)) * k; for (let j = 0; j <= 8; j++) { const m = i * 9 + j; p.setXYZ(m, q.x + (p.getX(m) - q.x) * rr, q.y + (p.getY(m) - q.y) * rr, q.z + (p.getZ(m) - q.z) * rr); } } g.computeVertexNormals(); return g;
  };
  return [tube([[0, 0, 0], [-0.03, 0.06, 0.05], [-0.04, 0.16, 0.14], [0.0, 0.27, 0.20]], 0.017, 0.013), tube([[0.0, 0.265, 0.198], [0.06, 0.36, 0.22], [0.10, 0.47, 0.20]], 0.013, 0.004), tube([[0.055, 0.35, 0.22], [0.11, 0.40, 0.24], [0.17, 0.44, 0.235]], 0.009, 0.003), tube([[0.0, 0.265, 0.198], [-0.06, 0.35, 0.26], [-0.09, 0.47, 0.27]], 0.012, 0.004), tube([[-0.055, 0.34, 0.255], [-0.12, 0.40, 0.30], [-0.17, 0.46, 0.30]], 0.009, 0.003), tube([[-0.02, 0.07, 0.055], [0.02, 0.11, 0.055], [0.035, 0.145, 0.05]], 0.008, 0.003)];
}
const antlerMat = () => antlerMat.m || (antlerMat.m = noisy(new THREE.MeshStandardMaterial({ roughness: 0.6 }), 'float a = fbm3(P, 30.0); diffuseColor.rgb = mix(vec3(0.20, 0.145, 0.09), vec3(0.52, 0.45, 0.34), smoothstep(0.35, 0.65, a)); gH = a * 0.002;'));
