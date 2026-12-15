/* =====================================================================
   The two-wheeled cart: hitched behind the horse it carries up to CART.max animals and hides.
   Cart frame: +x = towards the horse, axle at x = 0, ground at y = 0.
   ===================================================================== */
const CART = { on: false, hitched: false, roll: null, x: 0, z: 0, yaw: 0, y: 0, pitch: -0.36, lean: 0, v: 0, w: 0, tension: 0, spin: 0, bump: 0, cargo: [], max: 8, L: 2.5, pin: -0.28, self: false, snd: 0 };
const cartDir = () => fwd(CART.yaw), cartLocal = (x, z) => { const c = Math.cos(CART.yaw), s = Math.sin(CART.yaw), dx = x - CART.x, dz = z - CART.z; return { x: dx * c - dz * s, z: dx * s + dz * c }; };
function buildHaulCart() {
  const M = TOWN.models.woz, W = TOWN.models.kolo; if (!M || !W) return; const m = TOWN.mat[0], g = CART.g = new THREE.Group(), body = CART.body = new THREE.Group(), add = (geo, to) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  add(M.geo, body); g.add(body); CART.wheels = [-1, 1].map(s => { const w = add(W.geo, body); w.position.set(0, M.meta.axle, s * M.meta.track); return w; }); scene.add(g); CART.meta = M.meta; CART.on = true;
  CART.tack = buildHarness();
  const at = [[-19, -9.5, 0.25], [-18, 3, 0.1], [-24, -4, 0.6], [13, 16, 1.2]].map(p => ({ x: p[0], z: p[1], yaw: p[2] })), p = at.find(q => cartFree(q.x, q.z, q.yaw)) || at[0]; CART.x = p.x; CART.z = p.z; CART.yaw = p.yaw; CART.home = p; placeCart(1, 0);
}
/* ---------------- harness: two leather loops simulated around the horse ----------------
   They follow the torso bones, sag a little under their own weight and are pushed out of an ellipsoid hull of the
   horse's barrel, so the leather lies on the coat instead of sinking through it. */
const HARNESS = { on: false, loops: [], coll: [] };
const HARNESS_PROF = [[-0.5, 0, -0.6, -0.4], [-0.5, 0.6, -0.85, 0.5], [-0.38, 1, -0.25, 1], [0.38, 1, 0.25, 1], [0.5, 0.6, 0.85, 0.5], [0.5, 0, 0.6, -0.4]];
const TORSO_COLL = [ // bone, rest centre (horse space), radii (x along body, y up, z across); a little larger than the coat
  ['hips', [-0.62, 1.335, 0], [0.27, 0.245, 0.235]], ['hips', [-0.42, 1.305, 0], [0.28, 0.288, 0.263]],
  ['spine', [-0.12, 1.235, 0], [0.30, 0.304, 0.295]], ['spine', [0.12, 1.20, 0], [0.28, 0.322, 0.30]],
  ['chest', [0.36, 1.235, 0], [0.29, 0.366, 0.265]], ['chest', [0.60, 1.22, 0], [0.24, 0.296, 0.24]],
  ['chest', [0.56, 1.07, -0.18], [0.20, 0.14, 0.10]], ['chest', [0.56, 1.07, 0.18], [0.20, 0.14, 0.10]],
  ['hips', [-0.46, 1.08, -0.17], [0.21, 0.19, 0.11]], ['hips', [-0.46, 1.08, 0.17], [0.21, 0.19, 0.11]],
];
function torsoWeights(x) { // same blend along the barrel as the horse's own skin
  if (x < -0.42) return [['hips', 1]];
  if (x < -0.18) { const f = smoothstep(-0.42, -0.18, x); return [['hips', 1 - f], ['spine', f]]; }
  if (x < 0.12) return [['spine', 1]];
  if (x < 0.36) { const f = smoothstep(0.12, 0.36, x); return [['spine', 1 - f], ['chest', f]]; }
  return [['chest', 1]];
}
function buildHarness() {
  useModel(HORSE_M); const H = HORSE, tack = new THREE.Group(), defs = [
    { c: [-0.05, 1.13, 0], u: vnorm([1, 0.04, 0]), v: [0, 0, 1], n: 96, lift: 0.010, maxD: 1.4, width: 0.046 },   // breast strap round the barrel
    { c: [-0.02, 1.2, 0], u: [0, 1, 0], v: [0, 0, 1], n: 64, lift: 0.034, maxD: 0.5, width: 0.038 },             // girth over the back and under the belly
  ];
  for (const d of defs) {
    const L = loopOnSurface(d.c, d.u, d.v, d.n, d.lift, 0, TAU, d.maxD), geo = strapGeo(L.pts, L.nr, d.width, 0.006, true);
    dress(geo, { color: '#2e1a0e', rough: 0.5, bump: 2, pat: [0.3, 0.15, 0.05] });
    const mesh = new THREE.Mesh(geo, H.matD); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; tack.add(mesh);
    const rest = L.pts.map(p => new V3(p[0], p[1], p[2])), restN = L.nr.map(n => new V3(n[0], n[1], n[2])), bw = rest.map(p => torsoWeights(p.x)), len = [];
    for (let i = 0; i < d.n; i++) len.push(rest[(i + 1) % d.n].distanceTo(rest[i]));
    HARNESS.loops.push({ n: d.n, width: d.width, thick: 0.006, rest, restN, bw, len, p: rest.map(v => v.clone()), prev: rest.map(v => v.clone()), v: rest.map(() => new V3()), tgt: rest.map(v => v.clone()), tgtN: restN.map(v => v.clone()), geo, mesh, P: geo.attributes.position.array, N: geo.attributes.normal.array });
  }
  tack.visible = false; scene.add(tack); return tack;
}
function updateHarness(dt) {
  const tack = CART.tack; if (!tack || !tack.visible) { HARNESS.on = false; return; }
  const H = HORSE, pose = {};
  for (const name of ['hips', 'spine', 'chest']) { const b = H.by[name]; b.matrixWorld.decompose(_v1, _q1, _v2); pose[name] = { p: _v1.clone(), q: _q1.clone(), rest: new V3(...H.worldPos[name]) }; }
  if (!HARNESS.coll.length) for (const [name, c, r] of TORSO_COLL) HARNESS.coll.push({ name, rest: new V3(...c), r, c: new V3(), q: new Q4(), iq: new Q4() });
  for (const C of HARNESS.coll) { const P = pose[C.name]; C.c.copy(C.rest).sub(P.rest).applyQuaternion(P.q).add(P.p); C.q.copy(P.q); C.iq.copy(P.q).invert(); }
  // where every strap point wants to be (skinned to the torso bones) and its outward normal
  for (const L of HARNESS.loops) {
    for (let i = 0; i < L.n; i++) {
      const rp = L.rest[i], rn = L.restN[i]; let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0;
      for (const [name, w] of L.bw[i]) { const P = pose[name]; _v1.copy(rp).sub(P.rest).applyQuaternion(P.q).add(P.p); px += _v1.x * w; py += _v1.y * w; pz += _v1.z * w; _v2.copy(rn).applyQuaternion(P.q); nx += _v2.x * w; ny += _v2.y * w; nz += _v2.z * w; }
      L.tgt[i].set(px, py, pz); L.tgtN[i].set(nx, ny, nz).normalize();
    }
    if (!HARNESS.on) for (let i = 0; i < L.n; i++) { L.p[i].copy(L.tgt[i]); L.prev[i].copy(L.tgt[i]); L.v[i].set(0, 0, 0); }
  }
  HARNESS.on = true;
  const sub = 2, h = Math.min(dt, 0.05) / sub, Ks = 150, Cd = 16;
  for (let s = 0; s < sub; s++) {
    for (const L of HARNESS.loops) {
      for (let i = 0; i < L.n; i++) {
        const p = L.p[i], t = L.tgt[i], v = L.v[i];
        if (p.distanceToSquared(t) > 6.25) { p.copy(t); v.set(0, 0, 0); continue; } // teleport / remount
        v.x += (t.x - p.x) * Ks * h; v.y += (t.y - p.y) * Ks * h - 5.5 * h; v.z += (t.z - p.z) * Ks * h;
        v.multiplyScalar(Math.exp(-Cd * h)); p.addScaledVector(v, h);
      }
      for (let it = 0; it < 2; it++) {
        for (let i = 0; i < L.n; i++) { // leather keeps its length
          const a = L.p[i], b = L.p[(i + 1) % L.n], len = L.len[i]; _v1.subVectors(b, a); const l = _v1.length() || 1e-6, k = (l - len) / l * 0.42; a.addScaledVector(_v1, k); b.addScaledVector(_v1, -k);
        }
        for (let i = 0; i < L.n; i++) { // push out of the horse hull, never through the coat
          const p = L.p[i];
          for (const C of HARNESS.coll) {
            _v1.subVectors(p, C.c).applyQuaternion(C.iq); const x = _v1.x, y = _v1.y, z = _v1.z, ex = x / C.r[0], ey = y / C.r[1], ez = z / C.r[2], e = ex * ex + ey * ey + ez * ez;
            if (e < 1) { const l = Math.hypot(x, y, z) || 1e-4, k = 1 / Math.sqrt(Math.max(e, 1e-6)) + 0.012 / l; _v2.set(x * k, y * k, z * k).applyQuaternion(C.q); p.copy(C.c).add(_v2); }
          }
        }
      }
      const P = L.P, N = L.N, prof = HARNESS_PROF, K = prof.length;
      for (let i = 0; i < L.n; i++) {
        const p = L.p[i], nrm = L.tgtN[i]; _v1.subVectors(L.p[(i + 1) % L.n], L.p[(i - 1 + L.n) % L.n]).normalize(); _v2.crossVectors(_v1, nrm).normalize(); _v3.crossVectors(_v2, _v1).normalize();
        for (let k = 0; k < K; k++) {
          const [s, u, ns, nu] = prof[k], idx = (i * K + k) * 3;
          P[idx] = p.x + _v2.x * s * L.width + _v3.x * u * L.thick; P[idx + 1] = p.y + _v2.y * s * L.width + _v3.y * u * L.thick; P[idx + 2] = p.z + _v2.z * s * L.width + _v3.z * u * L.thick;
          const nx = _v2.x * ns + _v3.x * nu, ny = _v2.y * ns + _v3.y * nu, nz = _v2.z * ns + _v3.z * nu, nl = Math.hypot(nx, ny, nz) || 1;
          N[idx] = nx / nl; N[idx + 1] = ny / nl; N[idx + 2] = nz / nl;
        }
      }
      L.geo.attributes.position.needsUpdate = true; L.geo.attributes.normal.needsUpdate = true;
    }
  }
}
function cartFree(x, z, yaw) { const f = fwd(yaw); CART.self = true; let ok = true; for (const o of [0.5, -0.9]) { const q = { x: x + f.x * o, z: z + f.z * o }, X = q.x, Z = q.z; if (collide(q, 0.85, heightAt(q.x, q.z), 2.6) && Math.hypot(q.x - X, q.z - Z) > 0.04) ok = false; } CART.self = false; return ok && waterDepth(x, z) < 0.5; }
const behindHorse = () => { const f = fwd(HS.yaw), d = CART.pin - CART.L; return { x: HS.pos.x + f.x * d, z: HS.pos.z + f.z * d, yaw: HS.yaw }; };
function placeCart(k, dt) { // height from both wheels, tilt from the shafts: held by the horse, or lying on the ground
  const f = cartDir(), T = CART.meta.track, rx = -f.z, rz = f.x, hl = heightAt(CART.x - rx * T, CART.z - rz * T), hr = heightAt(CART.x + rx * T, CART.z + rz * T), y = (hl + hr) / 2, tip = CART.meta.tip, pin = { x: CART.x + f.x * tip[0], z: CART.z + f.z * tip[0] };
  const up = CART.hitched ? HS.y + tip[1] + (CART.roll ? -0.6 * (1 - CART.roll.t / CART.roll.T) : 0) : heightAt(pin.x, pin.z) + 0.05, want = Math.atan2(up - y - tip[1], tip[0]), lean = Math.atan2(hl - hr, 2 * T); CART.pitch += (want - CART.pitch) * k; CART.lean += (lean - CART.lean) * k; CART.y = y;
  const v = Math.abs(CART.v); CART.bump = v > 0.3 ? wob(CART.spin * 2.1, 5) * Math.min(0.022, v * 0.004) : CART.bump * 0.9; const g = CART.g; g.position.set(CART.x, y + CART.bump, CART.z); g.rotation.set(0, CART.yaw, 0);
  const r = CART.meta.axle, p = CART.pitch, l = CART.lean + CART.bump * 0.8; CART.body.rotation.set(l, 0, p, 'XZY'); CART.body.position.set(Math.sin(p) * r, r - Math.cos(p) * r, 0); for (const w of CART.wheels) w.rotation.z = -CART.spin - p; g.updateMatrixWorld(true); void dt;
}
function updateCart(dt) { // in every sub-step, right after the horse has moved
  if (!CART.on) return; const R = CART.roll;
  if (R) { // wheeled up behind the horse
    R.t += dt; const u = Math.min(1, R.t / R.T), e = u * u * (3 - 2 * u), q = behindHorse(), x0 = CART.x, z0 = CART.z; CART.x = lerp(R.x, q.x, e); CART.z = lerp(R.z, q.z, e); CART.yaw = R.yaw + angDiff(q.yaw, R.yaw) * e; const f = cartDir(), s = (CART.x - x0) * f.x + (CART.z - z0) * f.z; CART.v = s / dt; CART.spin += s / CART.meta.axle; HS.speed *= 0.5;
    if (u >= 1) { CART.roll = null; CART.tack.visible = true; CART.x = q.x; CART.z = q.z; CART.yaw = q.yaw; CART.v = HS.vel.x * Math.cos(q.yaw) - HS.vel.z * Math.sin(q.yaw); CART.w = 0; CART.tension = 0; leatherSound(); clankSound(CART.g.position, 0.3); } placeCart(damp(12, dt), dt); return;
  }
  if (CART.hitched) {
    // the two shafts join the horse's harness at the pin: an elastic-damped bar that pulls and pushes both ways
    const hf = fwd(HS.yaw), cf = cartDir(), crx = Math.sin(CART.yaw), crz = Math.cos(CART.yaw);
    const hx = HS.pos.x + hf.x * CART.pin, hz = HS.pos.z + hf.z * CART.pin;
    const vhx = HS.vel.x - HS.yawRate * CART.pin * hf.z, vhz = HS.vel.z + HS.yawRate * CART.pin * hf.x; // hitch point on the moving, turning horse
    const px = CART.x + cf.x * CART.L, pz = CART.z + cf.z * CART.L, ef = (hx - px) * cf.x + (hz - pz) * cf.z, vhf = vhx * cf.x + vhz * cf.z;
    const mass = 165 + 26 * CART.cargo.length, mH = 430;                                 // empty cart, each carcass, and the horse it pushes against
    let T = 15000 * ef + 3400 * (vhf - CART.v); T = clamp(T, -9000, 14000); CART.tension = T;
    const gF = heightAt(CART.x + cf.x * 0.9, CART.z + cf.z * 0.9), gB = heightAt(CART.x - cf.x * 0.9, CART.z - cf.z * 0.9), grade = (gF - gB) / 1.8;
    let a = T / mass - GRAV * grade / Math.sqrt(1 + grade * grade) * 0.55; a -= Math.sign(CART.v) * (0.36 + 0.05 * Math.abs(CART.v)); // pull, slope, rolling drag
    CART.v = clamp(CART.v + a * dt, -3.5, 15); CART.x += cf.x * CART.v * dt; CART.z += cf.z * CART.v * dt;
    // the shafts steer the cart: the axle aims at the hitch point, never more than 14 degrees off the horse
    let des = Math.atan2(-(hz - CART.z), hx - CART.x); des = HS.yaw + clamp(angDiff(des, HS.yaw), -0.24, 0.24);
    const ky = clamp(120 * 220 / mass, 35, 120), cy = 2 * Math.sqrt(ky) * 0.95;
    CART.w = clamp(CART.w + (angDiff(des, CART.yaw) * ky - CART.w * cy) * dt, -3.5, 3.5); CART.yaw += CART.w * dt;
    // reaction on the horse: tension along the shafts and the drag of a cart that does not want to turn
    HS.vel.x -= T * cf.x / mH * dt; HS.vel.z -= T * cf.z / mH * dt;
    HS.speed = clamp(HS.speed - T * (cf.x * hf.x + cf.z * hf.z) / mH * dt, -1, cartCap(14));
    const ay = angDiff(CART.yaw, HS.yaw); HS.yawRate += (clamp(ay, -0.3, 0.3) * 4.2 * (mass / 260) - (HS.yawRate - CART.w) * 0.25) * dt;
    // the wheels may not roll through a wall or a tree
    CART.self = true; const f = cartDir();
    for (const o of [0.55, -0.95]) { const q = { x: CART.x + f.x * o, z: CART.z + f.z * o }, X = q.x, Z = q.z; if (collide(q, 0.86, CART.y, 2.6)) { const ex = q.x - X, ez = q.z - Z, l = Math.hypot(ex, ez); if (l < 1e-5) continue; HS.pos.x += ex; HS.pos.z += ez; CART.x += ex; CART.z += ez; const into = (HS.vel.x * ex + HS.vel.z * ez) / l; if (into < 0) { HS.vel.x -= ex / l * into; HS.vel.z -= ez / l * into; HS.speed = clamp(HS.vel.x * hf.x + HS.vel.z * hf.z, -1, 14); if (into < -1.2) thudSound(CART.g.position, 1, clamp(-into / 6, 0.2, 1)); } } }
    CART.self = false;
    CART.spin += CART.v * dt / CART.meta.axle; placeCart(damp(14, dt), dt);
    CART.snd -= dt * Math.abs(CART.v); if (CART.snd < 0) { CART.snd = 2.5 + Math.random() * 4; cartKnock(CART.v, CART.g.position); }
  } else { CART.v = 0; CART.w = 0; CART.tension = 0; placeCart(damp(6, dt), dt); }
}
const cartCap = v => CART.hitched ? Math.min(v, 6.4 - CART.cargo.length * 0.12) : v; // a horse in shafts trots and canters, no more
function unhitch() { if (!CART.hitched) return; CART.hitched = false; CART.roll = null; CART.tack.visible = false; HARNESS.on = false; CART.v = CART.w = CART.tension = 0; leatherSound(); thudSound(CART.g.position, 1, 0.5); }
function hitch() {
  const q = behindHorse(), d = Math.hypot(q.x - CART.x, q.z - CART.z); if (!cartFree(q.x, q.z, q.yaw)) { toast('Za koniem nie ma miejsca na wóz. Ustaw go na wolnej przestrzeni.'); return; }
  CART.hitched = true; CART.roll = { x: CART.x, z: CART.z, yaw: CART.yaw, t: 0, T: 1.1 + d / 3.2 }; HS.speed = 0; leatherSound();
}
function nearCart(m = 0.85) { if (!CART.on || CART.roll || CW.mode !== 'foot') return false; const l = cartLocal(CW.pos.x, CW.pos.z); return Math.abs(CW.y - CART.y) < 1 && l.x > -1.5 - m && l.x < 1.15 + m && Math.abs(l.z) < 0.85 + m; }
function cartLoad(act) { // E with something on his shoulders, next to the cart
  const c = GAME.carry; if (!c || !nearCart()) return ''; if (CART.cargo.length >= CART.max) return ''; if (act) { if (c.A) c.A.carried = 'cart'; CART.cargo.push(c); GAME.carry = null; thudSound(CART.g.position, 1, 0.5); CW.crouchV = 1.2; } return `połóż na wóz: ${c.name} (${CART.cargo.length + (act ? 0 : 1)}/${CART.max})`;
}
function cartUse(act) { // E with free hands
  if (GAME.carry || BAG.skin || !CART.on || CART.roll || CW.mode !== 'foot') return ''; const l = cartLocal(CW.pos.x, CW.pos.z), shafts = l.x > 1 && l.x < 3.1 && Math.abs(l.z) < 1.3; if (!nearCart() && !(shafts && !CART.hitched)) return '';
  if (CART.hitched) { if (Math.abs(HS.speed) > 0.3) return ''; if (act) unhitch(); return 'odepnij wóz od konia'; }
  if (Math.hypot(HS.pos.x - CART.x, HS.pos.z - CART.z) > 11) return act ? (toast('Przyprowadź konia bliżej wozu.'), ' ') : 'zaprzęgnij konia (koń jest za daleko)'; if (act) hitch(); return 'zaprzęgnij konia do wozu';
}
function cartUnload(act) { // G: the topmost one comes down
  const c = CART.cargo[CART.cargo.length - 1]; if (!c || GAME.carry || BAG.skin || GUN.reload || CW.vault || !nearCart() || Math.abs(CART.v) > 0.5) return ''; if (act) { CART.cargo.pop(); handsFree(); if (c.A) c.A.carried = 'cow'; GAME.carry = c; CW.crouchV = 1.6; leatherSound(); } return 'zdejmij z wozu: ' + c.name;
}
/* where the i-th thing lies: two side by side, then the next layer; heads to alternate ends */
function cartSlot(i) { const l = i >> 1, s = i & 1 ? 1 : -1; return { x: -0.18 + (l & 1 ? 0.10 : -0.06), y: CART.meta.bed[2] + 0.17 + l * 0.235, z: s * 0.29 * (l > 1 ? 0.82 : 1), turn: (i & 1) !== (l & 1) ? Math.PI : 0, side: s }; }
const _cq = new Q4();
function poseOnCart(A, t) { // limp on its side, legs folded back
  const i = CART.cargo.findIndex(c => c.A === A); if (i < 0) return; const P = cartSlot(i), B = A.B, set = (b, x, y, z) => B[b].rotation.set(x, y, z), g = A.group, j = Math.sin(t * 9 + i) * Math.min(0.02, Math.abs(CART.v) * 0.004), flip = P.turn ? -P.side : P.side;
  CART.body.getWorldQuaternion(_cq); g.quaternion.copy(_cq).multiply(_q1.setFromAxisAngle(AY, P.turn)).multiply(_q2.setFromAxisAngle(AX, -1.42 * flip + j)); set('hips', 0, 0, 0.10); set('spine', 0, 0, -0.10); set('chest', 0, 0, -0.12); set('neck1', 0, 0.12 * flip, -0.30 + j * 2); set('neck2', 0, 0.1 * flip, -0.35); set('head', 0, 0, 0.35);
  A.legs.forEach((L, k) => { set(L.up, 0.03 * k, 0, L.front ? -0.75 : 0.85); set(L.b1, 0, 0, L.front ? 1.15 : -1.35); set(L.b2, 0, 0, L.front ? -1.25 : 1.15); set(L.b3, 0, 0, -0.3); });
  const w = CART.body.localToWorld(new V3(P.x, P.y, P.z)); g.position.set(0, 0, 0); g.updateMatrixWorld(true); const o = B.spine.getWorldPosition(_v2); g.position.copy(w).sub(o); g.updateMatrixWorld(true);
}
function poseCartRolls() { CART.cargo.forEach((c, i) => { if (!c.mesh) return; const P = cartSlot(i); CART.body.localToWorld(c.mesh.position.set(P.x, P.y, P.z)); CART.body.getWorldQuaternion(c.mesh.quaternion).multiply(_q1.setFromAxisAngle(AY, Math.PI / 2)); }); }
function cartCollide(p, r, feet, head) { // the box and wheels, for people and for a horse that is not in the shafts
  if (!CART.on || CART.self || CART.roll || (CART.hitched && head > 2.4)) return false; const dx = p.x - CART.x, dz = p.z - CART.z; if (dx * dx + dz * dz > (2 + r) ** 2 || feet > CART.y + 1.4 || feet + head < CART.y) return false;
  const l = cartLocal(p.x, p.z), cx = clamp(l.x, -1.45, 1.15), cz = clamp(l.z, -0.88, 0.88), ex = l.x - cx, ez = l.z - cz, d = Math.hypot(ex, ez); if (d >= r) return false; let x, z;
  if (d > 1e-5) { x = l.x + ex / d * (r - d); z = l.z + ez / d * (r - d); } else { const k = 0.88 - Math.abs(l.z) < Math.min(l.x + 1.45, 1.15 - l.x); x = k ? l.x : l.x < -0.15 ? -1.45 - r : 1.15 + r; z = k ? Math.sign(l.z || 1) * (0.88 + r) : l.z; }
  const c = Math.cos(CART.yaw), s = Math.sin(CART.yaw); p.x = CART.x + x * c + z * s; p.z = CART.z - x * s + z * c; return true;
}
function cartRay(o, d, max) { // bullets stop in the boards
  if (!CART.on) return null; const a = cartLocal(o.x, o.z), c = Math.cos(CART.yaw), s = Math.sin(CART.yaw), O = [a.x, o.y - CART.y, a.z], V = [d.x * c - d.z * s, d.y, d.x * s + d.z * c], lo = [-1.42, 0.75, -0.72], hi = [1.14, 1.46, 0.72]; let t0 = 1e-3, t1 = max, ax = -1;
  for (let i = 0; i < 3; i++) { if (Math.abs(V[i]) < 1e-9) { if (O[i] < lo[i] || O[i] > hi[i]) return null; continue; } let u = (lo[i] - O[i]) / V[i], v = (hi[i] - O[i]) / V[i]; if (u > v) [u, v] = [v, u]; if (u > t0) { t0 = u; ax = i; } t1 = Math.min(t1, v); } if (t0 > t1 || ax < 0) return null;
  const n = [0, 0, 0]; n[ax] = -Math.sign(V[ax]); return { t: t0, n: new V3(n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c), mat: 'wood' };
}
