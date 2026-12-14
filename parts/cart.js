/* =====================================================================
   The two-wheeled cart: hitched behind the horse it carries up to CART.max animals and hides.
   Cart frame: +x = towards the horse, axle at x = 0, ground at y = 0.
   ===================================================================== */
const CART = { on: false, hitched: false, roll: null, x: 0, z: 0, yaw: 0, y: 0, pitch: -0.36, lean: 0, v: 0, spin: 0, bump: 0, cargo: [], max: 8, L: 2.5, pin: -0.28, self: false, snd: 0 };
const cartDir = () => fwd(CART.yaw), cartLocal = (x, z) => { const c = Math.cos(CART.yaw), s = Math.sin(CART.yaw), dx = x - CART.x, dz = z - CART.z; return { x: dx * c - dz * s, z: dx * s + dz * c }; };
function buildHaulCart() {
  const M = TOWN.models.woz, W = TOWN.models.kolo; if (!M || !W) return; const m = TOWN.mat[0], g = CART.g = new THREE.Group(), body = CART.body = new THREE.Group(), add = (geo, to) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  add(M.geo, body); g.add(body); CART.wheels = [-1, 1].map(s => { const w = add(W.geo, body); w.position.set(0, M.meta.axle, s * M.meta.track); return w; }); scene.add(g); CART.meta = M.meta; CART.on = true;
  { // the harness: a breast strap that runs on along the flanks and round the rump, a back band, loops for the shafts
    useModel(HORSE_M); const H = HORSE, geos = [], a = loopOnSurface([-0.05, 1.13, 0], vnorm([1, 0.04, 0]), [0, 0, 1], 96, 0.010, 0, TAU, 1.4), b = loopOnSurface([-0.02, 1.2, 0], [0, 1, 0], [0, 0, 1], 64, 0.034);
    geos.push(strapGeo(a.pts, a.nr, 0.046, 0.006, true), strapGeo(b.pts, b.nr, 0.038, 0.006, true)); const G = skinnedPart(dress(mergeAny(geos), { color: '#2e1a0e', rough: 0.5, bump: 2, pat: [0.3, 0.15, 0.05] }), HORSE_M, H.skel, H.matD); H.group.add(G); G.visible = false; CART.tack = G;
  }
  const at = [[-19, -9.5, 0.25], [-18, 3, 0.1], [-24, -4, 0.6], [13, 16, 1.2]].map(p => ({ x: p[0], z: p[1], yaw: p[2] })), p = at.find(q => cartFree(q.x, q.z, q.yaw)) || at[0]; CART.x = p.x; CART.z = p.z; CART.yaw = p.yaw; CART.home = p; placeCart(1, 0);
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
    if (u >= 1) { CART.roll = null; CART.tack.visible = true; leatherSound(); clankSound(CART.g.position, 0.3); } placeCart(damp(12, dt), dt); return;
  }
  if (CART.hitched) {
    const hf = fwd(HS.yaw), px = HS.pos.x + hf.x * CART.pin, pz = HS.pos.z + hf.z * CART.pin, x0 = CART.x, z0 = CART.z; let a = angDiff(Math.atan2(-(pz - z0), px - x0), HS.yaw); a = clamp(a, -0.24, 0.24); a *= 1 - damp(0.8, dt); CART.yaw = HS.yaw + a; let f = cartDir(); CART.x = px - f.x * CART.L; CART.z = pz - f.z * CART.L;
    CART.self = true; for (const o of [0.55, -0.95]) { const q = { x: CART.x + f.x * o, z: CART.z + f.z * o }, X = q.x, Z = q.z; if (collide(q, 0.86, CART.y, 2.6)) { const ex = q.x - X, ez = q.z - Z, l = Math.hypot(ex, ez); if (l < 1e-5) continue; HS.pos.x += ex; HS.pos.z += ez; CART.x += ex; CART.z += ez; const into = (HS.vel.x * ex + HS.vel.z * ez) / l; if (into < 0) { HS.vel.x -= ex / l * into; HS.vel.z -= ez / l * into; HS.speed = clamp(HS.vel.x * hf.x + HS.vel.z * hf.z, -1, 14); if (into < -1.2) thudSound(CART.g.position, 1, clamp(-into / 6, 0.2, 1)); } } } CART.self = false;
    const s = (CART.x - x0) * f.x + (CART.z - z0) * f.z; CART.v = lerp(CART.v, s / dt, damp(20, dt)); CART.spin += s / CART.meta.axle; placeCart(damp(14, dt), dt);
    CART.snd -= dt * Math.abs(CART.v); if (CART.snd < 0) { CART.snd = 2.5 + Math.random() * 4; cartKnock(CART.v, CART.g.position); }
  } else { CART.v = 0; placeCart(damp(6, dt), dt); }
}
const cartCap = v => CART.hitched ? Math.min(v, 6.4 - CART.cargo.length * 0.12) : v; // a horse in shafts trots and canters, no more
function unhitch() { if (!CART.hitched) return; CART.hitched = false; CART.roll = null; CART.tack.visible = false; CART.v = 0; leatherSound(); thudSound(CART.g.position, 1, 0.5); }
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
