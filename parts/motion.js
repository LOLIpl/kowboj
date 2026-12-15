
/* =====================================================================
   IK helpers (world space, bones with identity rest orientation)
   ===================================================================== */
function aimBone(bone, origin, from, to) {
  _v1.subVectors(from, origin); _v2.subVectors(to, origin);
  if (_v1.lengthSq() < 1e-12 || _v2.lengthSq() < 1e-12) return;
  _v1.normalize(); _v2.normalize();
  _q1.setFromUnitVectors(_v1, _v2);
  bone.getWorldQuaternion(_q2); bone.parent.getWorldQuaternion(_q3);
  _q2.premultiply(_q1);
  bone.quaternion.copy(_q3.invert().multiply(_q2));
  bone.updateMatrixWorld(true);
}
function ik2(A, B, Cb, target, pole) {
  const a = A.getWorldPosition(new V3()), b = B.getWorldPosition(new V3()), c = Cb.getWorldPosition(new V3());
  const l1 = a.distanceTo(b), l2 = b.distanceTo(c);
  const n = new V3().subVectors(target, a); let d = n.length(); n.normalize();
  d = clamp(d, Math.abs(l1 - l2) + 1e-4, (l1 + l2) * 0.998);
  const p = new V3().subVectors(pole, a); p.addScaledVector(n, -p.dot(n));
  if (p.lengthSq() < 1e-10) p.set(0, 1, 0).addScaledVector(n, -n.y);
  p.normalize();
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  const bDes = a.clone().addScaledVector(n, cosA * l1).addScaledVector(p, sinA * l1);
  aimBone(A, a, b, bDes);
  B.getWorldPosition(b); Cb.getWorldPosition(c);
  aimBone(B, b, c, a.clone().addScaledVector(n, d));
}
function setWorldQuat(bone, qWorld) {
  bone.parent.getWorldQuaternion(_q3);
  bone.quaternion.copy(_q3.invert().multiply(qWorld));
  bone.updateMatrixWorld(true);
}
function resetPose(bones) { for (const b of bones) { b.quaternion.identity(); b.position.copy(b.userData.rest); } }
function snapPose(bones) { return bones.map(b => [b.quaternion.clone(), b.position.clone()]); }
function blendPose(bones, A, B, w) { bones.forEach((b, i) => { b.quaternion.copy(A[i][0]).slerp(B[i][0], w); b.position.copy(A[i][1]).lerp(B[i][1], w); }); }
const GRAV = 9.81;

/* =====================================================================
   Horse: gaits. Each hoof is planted in the world for its whole stance and
   swings to where the shoulder / hip is going to be.
   ===================================================================== */
const GAITS = [
  // off = when in the stride each hoof LANDS: left hind, left fore, right hind, right fore (canter and gallop written for the right lead)
  { v: 0.0, period: 1.20, duty: 0.66, liftF: 0.09, liftH: 0.08, bob: 0.0, rock: 0, flex: 0, ww: 1, wt: 0, wc: 0, off: [0, 0.25, 0.5, 0.75] },
  { v: 1.7, period: 1.12, duty: 0.62, liftF: 0.12, liftH: 0.10, bob: 0.004, rock: 0.026, flex: 0, ww: 1, wt: 0, wc: 0, off: [0, 0.25, 0.5, 0.75] },   // four even beats
  { v: 3.9, period: 0.72, duty: 0.41, liftF: 0.23, liftH: 0.19, bob: 0.038, rock: 0, flex: 0, ww: 0, wt: 1, wc: 0, off: [0, 0.5, 0.5, 1.0] },         // diagonal pairs, a moment in the air
  { v: 6.8, period: 0.60, duty: 0.35, liftF: 0.31, liftH: 0.25, bob: 0.062, rock: 0.075, flex: 0.075, ww: 0, wt: 0, wc: 1, off: [0, 0.30, 0.28, 0.52] }, // three beats and a suspension
  { v: 13.0, period: 0.46, duty: 0.23, liftF: 0.42, liftH: 0.35, bob: 0.046, rock: 0.045, flex: 0.13, ww: 0, wt: 0, wc: 1, off: [0, 0.34, 0.13, 0.48] }, // transverse gallop, one suspension, legs gathered
];
function gaitParams(v) {
  let i = 0; while (i < GAITS.length - 2 && v > GAITS[i + 1].v) i++;
  const a = GAITS[i], b = GAITS[i + 1], f = clamp((v - a.v) / (b.v - a.v), 0, 1);
  const L = k => lerp(a[k], b[k], f), fo = i === 3 ? f : smoothstep(0.30, 0.70, f);   // a horse is in one gait or the other, hardly ever between
  return { period: L('period'), duty: L('duty'), liftF: L('liftF'), liftH: L('liftH'), bob: L('bob'), rock: L('rock'), flex: L('flex'), ww: lerp(a.ww, b.ww, fo), wt: lerp(a.wt, b.wt, fo), wc: lerp(a.wc, b.wc, fo),
    off: a.off.map((x, k) => { const d = (((b.off[k] - x) % 1) + 1.5) % 1 - 0.5; return x + d * fo; }) };
}
const gaitName = v => v < -0.2 ? 'Cofanie' : v < 0.3 ? 'Postój' : v < 2.8 ? 'Stęp' : v < 5.3 ? 'Kłus' : v < 9.0 ? 'Galop' : 'Cwał';
const LEGS = [];
function setupLegs() {
  const W = HORSE.worldPos;
  const d2 = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), at2 = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const mk = (S, front) => {
    const up = front ? 'scap' + S : 'fem' + S, b1 = front ? 'fore' + S : 'tib' + S, b2 = front ? 'fcan' + S : 'hcan' + S, b3 = front ? 'fpas' + S : 'hpas' + S, b4 = front ? 'fhoof' + S : 'hhoof' + S;
    const J0 = W[up], J1 = W[b1], J2 = W[b2], J3 = W[b3];
    return { S, up, b1, b2, b3, b4, front, J0, J1, J2, J3, z: J3[2], l1: d2(J1, J2), l2: d2(J2, J3), a12: at2(J1, J2), a23: at2(J2, J3), a03: at2(J0, J3), bend: front ? 1 : -1,
      foot: new V3(), from: new V3(), plant: new V3(), down: true, init: false };
  };
  LEGS.push(mk('L', false), mk('L', true), mk('R', false), mk('R', true)); // LH LF RH RF
}
/* a point given in the animal's own space, seen from the bone its leg hangs on (pelvis or rib cage, however they are turned right now) */
function legSpace(g, up, L, x, y, z, out) {
  g.localToWorld(out.set(x, y, z)); up.parent.worldToLocal(out);
  const r = up.userData.rest; out.x += L.J0[0] - r.x; out.y += L.J0[1] - r.y; out.z += L.J0[2] - r.z; return out;
}
function solveLeg(L, Tx, Ty, B) {
  const { J0, J1 } = L;
  let th0 = Math.atan2(Ty - J0[1], Tx - J0[0]) - L.a03; th0 = 0.52 * Math.tanh(th0 * 0.80 / 0.52);
  const c0 = Math.cos(th0), s0 = Math.sin(th0);
  const j1x = J0[0] + c0 * (J1[0] - J0[0]) - s0 * (J1[1] - J0[1]), j1y = J0[1] + s0 * (J1[0] - J0[0]) + c0 * (J1[1] - J0[1]);
  const dx = Tx - j1x, dy = Ty - j1y;
  const d = clamp(Math.hypot(dx, dy), Math.abs(L.l1 - L.l2) + 1e-3, (L.l1 + L.l2) * 0.9995);
  const phi = Math.atan2(dy, dx);
  const a = Math.acos(clamp((L.l1 * L.l1 + d * d - L.l2 * L.l2) / (2 * L.l1 * d), -1, 1));
  const dir1 = phi + L.bend * a;
  const j2x = j1x + L.l1 * Math.cos(dir1), j2y = j1y + L.l1 * Math.sin(dir1);
  const dir2 = Math.atan2(j1y + d * Math.sin(phi) - j2y, j1x + d * Math.cos(phi) - j2x);
  const c1 = dir1 - L.a12, c2 = dir2 - L.a23;
  B[L.up].rotation.z = wrapA(th0);
  B[L.b1].rotation.z = wrapA(c1 - th0);
  B[L.b2].rotation.z = wrapA(c2 - c1);
  return wrapA(c2);
}
const HS = { tug: 0, tugV: 0, tugT: 0, sag: 0, sagV: 0, pos: new V3(5, 0, 2), y: null, vy: 0, vel: new V3(), air: 0, grounded: true, land: 0, yaw: 0.45, speed: 0, yawRate: 0, boost: 0, phase: 0, pitch: 0, roll: 0, bob: 0,
             exert: 0, breathPh: 0, accel: 0, spook: 0, rev: 0, lead: 1, leadW: 1, leadT: 0, rock: 0, tailV: 0, tailA: 0, gear: 0, hold: 0, gy: undefined, refuse: 0, wet: 0, stam: 1, tired: false, down: 0 };
const HL_ = { rng: mulberry32(2024), look: { yaw: 0, pitch: 0, roll: 0 }, lookT: { yaw: 0, pitch: 0, roll: 0 }, lookTimer: 2,
  ears: { L: { yaw: 0, pitch: 0, ty: 0, tp: 0, timer: 1 }, R: { yaw: 0, pitch: 0, ty: 0, tp: 0, timer: 2.5 } },
  swish: 0, swishTimer: 5, swishDir: 1, snortTimer: 10 };
const HTMP = { x: 0, z: 0 };

function updateHorseMotion(dt, ctrl) {
  if (HS.y === null) HS.y = heightAt(HS.pos.x, HS.pos.z);
  const f0 = fwd(HS.yaw);
  const depth = waterDepth(HS.pos.x, HS.pos.z); HS.wet = depth;
  let tgt = 0, turn = 0, brake = false;
  if (ctrl) {
    const w = key('KeyW', 'ArrowUp'), s = key('KeyS', 'ArrowDown'), a = key('KeyA', 'ArrowLeft'), d = key('KeyD', 'ArrowRight'), sh = key('ShiftLeft', 'ShiftRight');
    HS.hold = sh ? HS.hold + dt : 0;
    if (INPUT.gait) { INPUT.gait = false; if (w) HS.gear = HS.gear === 2 ? 1 : 2; }
    if (w) { HS.boost = sh && HS.hold > 0.28 ? 1 : 0; if (HS.boost) HS.gear = 2; if (HS.boost && HS.tired) HS.boost = 0; tgt = HS.boost ? 13 * lerp(0.84, 1, smoothstep(0, 0.5, HS.stam)) : [1.7, 3.9, HS.tired ? 6.2 : 7.2][HS.gear]; if (HS.lame) tgt = Math.min(tgt, 1.7); tgt = cartCap(tgt); }
    else { HS.boost = 0; if (HS.speed < 1) HS.gear = 0; tgt = s ? (HS.speed > 0.4 ? 0 : -1.0) : 0; brake = s; }
    turn = (a ? 1 : 0) - (d ? 1 : 0);
    if (INPUT.jump && HS.grounded && HS.speed > 2.2 && !CART.hitched) { HS.vy = 4.7; HS.grounded = false; HS.air = 0; HS.y += 0.02; hoofSound(HS.pos, 10); }
  } else { HS.boost = 0; HS.gear = 0; HS.hold = 0; INPUT.gait = false; }
  if (HS.spook > 0) { HS.spook = Math.max(0, HS.spook - dt); if (!ctrl && HS.spook > 0.6) tgt = 2.6; }
  // the ground decides how fast he is willing to go
  const hF = heightAt(HS.pos.x + f0.x * 0.7, HS.pos.z + f0.z * 0.7), hB = heightAt(HS.pos.x - f0.x * 0.7, HS.pos.z - f0.z * 0.7), grade = (hF - hB) / 1.4;
  if (tgt > 0) { tgt *= 1 - clamp(grade * 1.25, 0, 0.72); tgt *= 1 - clamp((-grade - 0.16) * 1.5, 0, 0.6); if (depth > 0.15) tgt = Math.min(tgt, lerp(6, 1.6, smoothstep(0.15, 0.9, depth))); }
  // he sees trees and fences coming: checks his speed unless asked to jump
  HS.refuse = Math.max(0, HS.refuse - dt);
  if (HS.grounded && HS.speed > 2.5) {
    const reach = 1.5 + HS.speed * 0.34; HTMP.x = HS.pos.x + f0.x * reach; HTMP.z = HS.pos.z + f0.z * reach;
    if (collide(HTMP, 0.35, HS.y, 2.6)) HS.refuse = 0.25;
    if (HS.refuse > 0) { tgt = Math.min(tgt, 1.6); brake = true; }
  }
  { const w = Math.abs(HS.speed); HS.stam = clamp(HS.stam + (w > 8.6 ? -1 / 42 : w > 5.3 ? 1 / 220 : w > 2.8 ? 1 / 60 : 1 / 28) * dt, 0, 1); if (HS.stam < 0.03) HS.tired = true; else if (HS.stam > 0.4) HS.tired = false; }
  const prev = HS.speed;
  if (HS.grounded) {
    const up = Math.abs(tgt) > Math.abs(HS.speed), rate = up ? Math.min(3.4, 22 / (Math.abs(HS.speed) + 2.5)) : brake ? 6.5 : 3.2;
    HS.speed += clamp(tgt - HS.speed, -rate * dt, rate * dt);
    HS.speed -= GRAV * grade / Math.hypot(1, grade) * 0.16 * dt * smoothstep(0.3, 1.5, Math.abs(HS.speed));
  }
  HS.accel = lerp(HS.accel, (HS.speed - prev) / Math.max(dt, 1e-4), damp(6, dt));
  // turning is limited by grip: about half a g sideways
  const v = Math.abs(HS.speed), turnMax = HS.grounded ? Math.min(CART.hitched ? 0.8 : 1.45, (CART.hitched ? 3.4 : 5.2) / Math.max(v, 0.1)) : 0.15;
  HS.yawRate += (turn * turnMax * (HS.speed < -0.1 ? -1 : 1) - HS.yawRate) * damp(HS.grounded ? 4.5 : 1, dt);
  HS.yaw += HS.yawRate * dt;
  const f = fwd(HS.yaw), grip = HS.grounded ? 9 : 0.4;
  HS.vel.x += (f.x * HS.speed - HS.vel.x) * damp(grip, dt); HS.vel.z += (f.z * HS.speed - HS.vel.z) * damp(grip, dt);
  { // steep banks: hooves slide downhill
    const n = normalAt(HS.pos.x, HS.pos.z), st = Math.hypot(n.x, n.z) / n.y;
    if (HS.grounded && st > 0.7) { const k = (st - 0.7) * 7 * dt; HS.vel.x += n.x * k * 6; HS.vel.z += n.z * k * 6; }
  }
  HS.pos.x += HS.vel.x * dt; HS.pos.z += HS.vel.z * dt;
  const feet = HS.y + (HS.grounded ? 0 : 0.52);
  for (const [o, r] of [[0.95, 0.42], [0.15, 0.46], [-0.62, 0.46]]) {
    const p = HTMP; p.x = HS.pos.x + f.x * o; p.z = HS.pos.z + f.z * o; const x0 = p.x, z0 = p.z;
    if (collide(p, r, feet, 2.6)) {
      const ex = p.x - x0, ez = p.z - z0, l = Math.hypot(ex, ez) || 1, nx = ex / l, nz = ez / l, into = HS.vel.x * nx + HS.vel.z * nz;
      HS.pos.x += ex; HS.pos.z += ez;
      HS.yaw += clamp((-f.z * nx + f.x * nz) * -0.6 * l * o, -0.05, 0.05);     // glance off instead of sticking
      if (into < 0) { HS.vel.x -= nx * into; HS.vel.z -= nz * into; HS.speed = clamp(HS.vel.x * f.x + HS.vel.z * f.z, -1, 14); }
    }
  }
  // vertical: follow the ground, leave it over a crest or on a jump, land with the weight going into the legs
  const gF = heightAt(HS.pos.x + f.x * 0.7, HS.pos.z + f.z * 0.7), gB = heightAt(HS.pos.x - f.x * 0.7, HS.pos.z - f.z * 0.7), gy = (gF + gB) / 2;
  HS.land = Math.max(0, HS.land - dt * 2.6);
  const gv = clamp((gy - (HS.gy ?? gy)) / dt, -9, 9); HS.gy = gy;                          // how fast the ground itself rises or falls under him
  if (HS.grounded) {
    HS.vy = lerp(HS.vy, gv, damp(10, dt));
    const T = 0.22, ahead = heightAt(HS.pos.x + HS.vel.x * T, HS.pos.z + HS.vel.z * T), ballistic = HS.y + HS.vy * T - 0.5 * GRAV * T * T;
    if (v > 8 && !CART.hitched && HS.vy > 0.8 && ahead < ballistic - 0.22) { HS.grounded = false; HS.air = 0; }   // only over a real crest, on the way up
    else { HS.y += gv * dt; HS.y += (gy - HS.y) * damp(14, dt); }
  }
  if (!HS.grounded) {
    HS.air += dt; HS.vy -= GRAV * dt; HS.y += HS.vy * dt;
    if (HS.y <= gy) { if (HS.vy < -8.2) { const k = (-HS.vy - 8.2) / 9; harm('horse', k); if (ctrl) harm('cow', k * 0.6); } HS.land = clamp(-HS.vy / 6, 0.15, 1); HS.y = gy; HS.vy = 0; HS.grounded = true; if (HS.air > 0.2) { hoofSound(HS.pos, 12); dustPuff(HS.pos.x, gy, HS.pos.z, 10, 1.2); } else HS.land = 0; for (const L of LEGS) { L.plant.copy(L.foot); L.from.copy(L.foot); L.down = false; } }
  }
  const gp = Math.atan2(gF - gB, 1.4), tp = HS.grounded ? gp : clamp(HS.vy * 0.075, -0.32, 0.36);
  HS.pitch += (tp - HS.pitch) * damp(HS.grounded ? 8 : 5, dt);
  HS.roll += (clamp(-HS.yawRate * HS.speed * 0.034, -0.2, 0.2) - HS.roll) * damp(4, dt);
  const g = HORSE.group;
  g.position.set(HS.pos.x, HS.y - 0.10 * Math.sin(HS.land * Math.PI) * 0.8, HS.pos.z);
  // a man hanging on one stirrup drags the saddle over; the back gives as he sits
  if (CW.mode === 'foot' || CW.mode === 'ride') HS.tugT = 0;
  HS.tugV += ((HS.tugT - HS.tug) * 130 - HS.tugV * 15) * dt; HS.tug += HS.tugV * dt; HS.sagV += (-HS.sag * 150 - HS.sagV * 16) * dt; HS.sag += HS.sagV * dt; g.position.y += HS.sag;
  g.rotation.set(HS.roll + HS.tug, HS.yaw, HS.pitch, 'YZX');
  g.updateMatrixWorld(true);
}

function animateHorse(t, dt, ridden) {
  const B = HORSE.by, A = HL_, r = A.rng, ease = k => 1 - Math.exp(-dt * k), g = HORSE.group;
  const ve = Math.abs(HS.speed), turning = Math.abs(HS.yawRate) > 0.12;
  let far = 0; for (const L of LEGS) if (L.init) { _v3.set(L.J3[0] + 0.07, 0, L.z); g.localToWorld(_v3); far = Math.max(far, Math.hypot(L.plant.x - _v3.x, L.plant.z - _v3.z)); }
  HS.down = lerp(HS.down || 0, clamp(-HS.pitch, 0, 0.5), damp(4, dt)); HS.av = lerp(HS.av ?? ve, ve, damp(ve > (HS.av ?? ve) ? 6 : 4, dt));
  const animV = Math.max(HS.av > 0.05 ? HS.av : 0, turning ? 0.9 : 0, HS.grounded && far > 0.13 ? 0.8 : 0);   // keeps stepping until he stands square
  HS.rev += ((HS.speed < -0.12 ? 1 : 0) - HS.rev) * damp(7, dt); const gp = gaitParams(animV), rv = HS.rev;
  if (rv > 0.01) { gp.period = lerp(gp.period, 0.92, rv); gp.duty = lerp(gp.duty, 0.57, rv); gp.liftF = lerp(gp.liftF, 0.10, rv); gp.liftH = lerp(gp.liftH, 0.085, rv); gp.rock *= 1 - rv; gp.off = gp.off.map((o, i) => lerp(o, [0, 0.46, 0.5, 0.96][i], rv)); } // reining back: short steps in diagonal pairs
  gp.period *= 1 - 0.75 * HS.down; gp.duty = Math.min(0.7, gp.duty * (1 + 0.5 * HS.down));
  const m = smoothstep(0.04, 0.5, animV), go = m > 0.01 && HS.grounded;
  if (go) HS.phase = (HS.phase + dt / gp.period) % 1;
  const ph = HS.phase, gal = smoothstep(5, 11, ve), mv = smoothstep(0.04, 0.8, ve);
  // the inside foreleg leads in a turn; he changes when the turn lasts (a flying change)
  if (gp.wc < 0.2) { if (Math.abs(HS.yawRate) > 0.1) HS.lead = HS.yawRate < 0 ? 1 : -1; HS.leadW = HS.lead; HS.leadT = 0; }
  else { HS.leadT = HS.yawRate * HS.lead > 0.35 ? HS.leadT + dt : 0; if (HS.leadT > 0.7) { HS.lead = -HS.lead; HS.leadT = 0; } HS.leadW += (HS.lead - HS.leadW) * damp(7, dt); }
  const mir = 0.5 - 0.5 * HS.leadW, sd = HS.leadW * gp.wc;
  if (gp.wc > 0 && mir > 0.001) { const R = gp.off.slice(); for (let i = 0; i < 4; i++) { const d = (((R[(i + 2) % 4] - R[i]) % 1) + 1.5) % 1 - 0.5; gp.off[i] = R[i] + d * mir * gp.wc; } }
  const c1 = a => Math.cos(TAU * (ph - a)), c2_ = a => Math.cos(2 * TAU * (ph - a));
  // trot: lowest in the middle of each diagonal's stance; canter and gallop: one leap a stride, highest with all four feet off the ground
  const bob = mv * (gp.bob * (gp.wc * c1(0.93) - (gp.wt + gp.ww) * c2_(gp.duty * 0.5)) - 0.012 - 0.03 * gal);
  // walk: withers and croup are two bouncing balls half a beat apart; canter: the forehand rises as the hind feet land and drops on the leading fore
  const rock = mv * gp.rock * (gp.wc * c1(0.10) + gp.ww * c2_(0.06));
  const flex = mv * gp.flex * c1(0.95);                                          // loins: rounded with the hind legs under him in the air, hollow as he stretches
  B.root.position.x = 1.35 * rock; B.root.position.y = bob; B.root.rotation.z = rock; HS.bob = bob; HS.rock = rock;
  B.hips.rotation.set(mv * (0.042 * gp.ww + 0.026 * gp.wt) * Math.sin(TAU * (ph - 0.06)), -HS.yawRate * 0.05 - mv * (0.050 * gp.ww + 0.020 * gp.wt) * c1(0) + 0.035 * sd * mv, flex);
  B.spine.rotation.set(-B.hips.rotation.x * 0.7, (-B.hips.rotation.y - HS.yawRate * 0.05) * 0.8, -flex * 1.05);
  B.chest.rotation.set(-mv * 0.018 * gp.ww * Math.sin(TAU * (ph - 0.31)), HS.yawRate * 0.06 - mv * (0.036 * gp.ww + 0.012 * gp.wt) * c1(0.25), flex * 0.15);
  g.updateMatrixWorld(true);
  const pzH = rock + B.hips.rotation.z, pzF = pzH + B.spine.rotation.z + B.chest.rotation.z, loadA = lerp(0.10, 0.36, smoothstep(1.5, 8, ve)), over = lerp(0.15, 0.85, smoothstep(2.5, 7, ve)), stanceT = gp.duty * gp.period, swingT = (1 - gp.duty) * gp.period;
  for (let i = 0; i < 4; i++) {
    const L = LEGS[i], p = (ph - gp.off[i] + 4) % 1, nx = L.J3[0] + 0.07;
    const home = new V3(nx, 0, L.z); g.localToWorld(home);
    if (!L.init) { L.plant.copy(home); L.plant.y = heightAt(home.x, home.z); L.from.copy(L.plant); L.foot.copy(L.plant); L.init = true; L.down = true; }
    let lift = 0, sw = 0, pw = 0, hw = 0;                                          // pw, hw: how far the pastern and the hoof are tipped
    if (!HS.grounded) { // tucked over the fence, reaching for the landing
      const u = clamp(0.5 - HS.vy / 9, 0, 1), tx = L.front ? lerp(0.10, 0.34, u) : lerp(-0.30, -0.10, u), ty = L.front ? lerp(0.42, 0.10, u) : lerp(0.12, 0.34, u);
      home.set(nx + tx, ty, L.z); g.localToWorld(home); L.foot.lerp(home, ease(14)); L.plant.copy(L.foot); L.from.copy(L.foot); sw = 0.75; L.down = false;
    } else if (go) {
      if (p < gp.duty) {
        if (!L.down) { L.down = true; L.plant.copy(L.foot); L.plant.y = heightAt(L.plant.x, L.plant.z); tread(L.plant.x, L.plant.z, 0.34); if (ve > 0.3 || turning) { hoofSound(L.plant, ve); if (ve > 3) dustPuff(L.plant.x, L.plant.y, L.plant.z, ve > 7 ? 2 : 1, 0.5 + ve * 0.05); if (HS.wet > 0.05) splash(L.plant.x, L.plant.z, ve); } }
        L.foot.copy(L.plant); const s = p / gp.duty, roll = smoothstep(0.80, 1, s) * mv * (1 - rv); hw = -0.62 * roll; pw = loadA * mv * Math.pow(Math.sin(Math.PI * Math.min(1, s * 1.04)), 0.8) - 0.40 * roll; // the fetlock sinks under the weight, then the hoof rolls over its toe
      } else {
        if (L.down) { L.down = false; L.from.copy(L.foot); }
        const u = (p - gp.duty) / (1 - gp.duty), e = u * u * (3 - 2 * u) + over * u * u * u * (1 - u), lead = (1 - u) * swingT + stanceT * 0.5;
        // where the hoof should land: the neutral point carried on by the body's velocity and turn
        const a = HS.yawRate * lead, ca = Math.cos(a), sa = Math.sin(a), rx = home.x - HS.pos.x, rz = home.z - HS.pos.z;
        let lx = HS.pos.x + rx * ca + rz * sa + HS.vel.x * lead, lz = HS.pos.z - rx * sa + rz * ca + HS.vel.z * lead;
        if (p - gp.duty < 0.12 || !L.to) { // choose the landing spot; when standing or turning a correction over 0.45 m is split into two steps
          const ddx = lx - L.from.x, ddz = lz - L.from.z, dl = Math.hypot(ddx, ddz); L.cut = ve < 0.25 && dl > 0.45 ? Math.max(0.5, 0.45 / dl) : 1; L.to = true;
        }
        lx = lerp(L.from.x, lx, L.cut); lz = lerp(L.from.z, lz, L.cut);
        L.foot.set(lerp(L.from.x, lx, e), 0, lerp(L.from.z, lz, e));
        L.foot.y = lerp(L.from.y, heightAt(lx, lz), e); L.foot.y = Math.max(L.foot.y, heightAt(L.foot.x, L.foot.z) - 0.02);
        lift = (L.front ? gp.liftF : gp.liftH) * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 1.15) * lerp(0.55, 1, mv); sw = Math.sin(Math.PI * Math.pow(u, 0.62)); { const r0 = (1 - u) ** 3 * mv * (1 - rv); hw = -0.62 * r0; pw = -0.40 * r0; }
      }
    }
    _v3.copy(L.foot); g.worldToLocal(_v3);
    const reach = 0.98; let x = clamp(_v3.x - 0.07, L.J3[0] - reach, L.J3[0] + reach), y = L.J3[1] + clamp(_v3.y, -0.30, 0.55) + lift, dz = clamp(_v3.z - L.z, -0.30, 0.30) * lerp(1, 0.35, gal);
    { const cp = Math.cos(pw), sp = Math.sin(pw), ch = Math.cos(hw), sh = Math.sin(hw); x += 0.16 - (0.07 * cp + 0.10 * sp) - (0.09 * ch + 0.092 * sh); y += -0.192 - (0.07 * sp - 0.10 * cp) - (0.09 * sh - 0.092 * ch); }
    legSpace(g, B[L.up], L, x, y, L.z + dz, _v3); const hgt = L.J0[1] - _v3.y, th = Math.atan2(_v3.z - L.J0[2], hgt), pz = L.front ? pzF : pzH;
    const c2 = solveLeg(L, _v3.x, L.J0[1] - hgt / Math.cos(th), B);
    B[L.up].rotation.x = -th;
    { const fold = smoothstep(0.25, 1.25, Math.abs(B[L.b1].rotation.z)) * (L.front ? 0.10 : 0.20); L.sq = lerp(L.sq || 0, fold, ease(18)); B[L.up].scale.z = 1 - L.sq; B[L.b1].scale.z = 1 / (1 - L.sq); }
    const fw = sw * Math.max(mv, HS.grounded ? 0.4 : 0.8);
    B[L.b3].rotation.z = lerp(pw - c2 - pz, L.front ? -1.25 : -0.95, fw); if (B[L.b4]) B[L.b4].rotation.z = lerp(hw - pw, -0.22, fw);
  }
  // head, neck and the horse's own attention
  A.lookTimer -= dt;
  if (A.lookTimer <= 0) { A.lookT.yaw = (r() - 0.5) * 0.7; A.lookT.pitch = r() < 0.2 && ve < 0.1 && !ridden ? -1.15 : (r() - 0.55) * 0.22; A.lookT.roll = (r() - 0.5) * 0.08; A.lookTimer = 3.5 + r() * 6; }
  const alert = smoothstep(0, 0.6, HS.spook);
  for (const k of ['yaw', 'pitch', 'roll']) A.look[k] += (A.lookT[k] * (1 - alert) + (k === 'pitch' ? alert * 0.28 : 0) - A.look[k]) * ease(alert > 0 ? 7 : 1.1);
  const iw = 1 - mv, Lk = A.look, jp = HS.grounded ? 0 : clamp(HS.vy * 0.05, -0.2, 0.2);
  // the head balances him: two dips a stride at the walk, still at the trot, one long swing against the body at the canter and gallop
  const nod = mv * (-gp.ww * 0.075 * c2_(0.12) - gp.wt * 0.012 * c2_(0.30) + gp.wc * lerp(0.10, 0.13, gal) * c1(0.04) - gp.wc * rock * 0.6), stop = clamp(-HS.accel * 0.035, -0.05, 0.22);
  const steer = HS.yawRate * 0.2;
  const tir = (1 - smoothstep(0.1, 0.5, HS.stam)) * (1 - alert);
  B.neck1.rotation.set(0, Lk.yaw * 0.35 * iw + steer * 0.5 + wob(t * 0.5, 1) * 0.015, Lk.pitch * 0.5 * iw - 0.09 * gal + nod * 0.6 + stop - 0.07 * rv + jp - HS.pitch * 0.35 - tir * 0.16 + wob(t * 0.4, 2) * 0.012);
  B.neck2.rotation.set(Lk.roll * 0.4 * iw, Lk.yaw * 0.4 * iw + steer * 0.4, Lk.pitch * 0.4 * iw - 0.05 * gal + nod * 0.4);
  B.head.rotation.set(Lk.roll * iw + wob(t * 0.6, 5) * 0.02, Lk.yaw * 0.3 * iw + steer * 0.3, Lk.pitch * 0.15 * iw + 0.15 * gal - nod * 0.5 - stop * 0.8 - 0.12 * rv + wob(t * 0.6, 6) * 0.02);
  // breathing, faster after hard work
  const ex = Math.max(gal, 1 - HS.stam); HS.exert += (ex - HS.exert) * dt * (ex > HS.exert ? 0.25 : 0.05);
  HS.breathPh += dt / (4.6 - 2.8 * HS.exert);
  const br = 0.5 - 0.5 * Math.cos(HS.breathPh * TAU);
  horseU.uBreath.value = br * (0.0075 + 0.006 * HS.exert);
  B.chest.position.y = B.chest.userData.rest.y + br * 0.0015;
  // ears
  for (const S of ['L', 'R']) {
    const e = A.ears[S], sg = S === 'L' ? 1 : -1;
    e.timer -= dt;
    if (alert > 0.1) { e.ty = 0.9; e.tp = 0.55; e.timer = 0.4; }
    if (e.timer <= 0) {
      const mode = r();
      if (m > 0.5) { if (ridden && mode < 0.3) { e.ty = 0.6; e.tp = 0.25; } else { e.ty = (r() - 0.4) * 0.2; e.tp = -0.05 + gal * 0.35; } }
      else if (mode < 0.5) { e.ty = (r() - 0.3) * 0.25; e.tp = (r() - 0.5) * 0.15; }
      else if (mode < 0.85) { e.ty = 0.5 + r() * 0.5; e.tp = 0.15 + r() * 0.2; }
      else { e.ty = 0.2; e.tp = 0.45; }
      e.timer = 1.2 + r() * 4.5;
    }
    const k = ease(e.timer > 1 ? 7 : 4);
    e.yaw += (e.ty - e.yaw) * k; e.pitch += (e.tp - e.pitch) * k;
    B['ear' + S].rotation.set(-sg * e.pitch * 0.25, sg * e.yaw, -e.pitch * 0.6);
  }
  // tail: a damped pendulum dragged about by the quarters, plus the odd swish
  A.swishTimer -= dt;
  if (A.swishTimer <= 0 && m < 0.6) { A.swish = 1; A.swishDir = r() < 0.5 ? -1 : 1; A.swishTimer = r() < 0.35 ? 1.5 + r() : 4 + r() * 7; }
  TAIL.sw = Math.sin((1 - A.swish) * TAU) * Math.sin(A.swish * Math.PI) * A.swishDir; TAIL.gal = gal;
  A.swish = Math.max(0, A.swish - dt * 0.7);
  HS.tailV += ((-HS.yawRate * 0.42 * (0.4 + ve * 0.08) + mv * 0.10 * Math.sin(TAU * ph) - HS.tailA) * 46 - HS.tailV * 5) * dt; HS.tailA = clamp(HS.tailA + HS.tailV * dt, -0.8, 0.8);
  const swv = Math.sin((1 - A.swish) * TAU) * Math.sin(A.swish * Math.PI) * A.swishDir;
  const lag = k2 => Math.sin((1 - A.swish) * TAU - k2) * Math.sin(A.swish * Math.PI) * A.swishDir;
  const sway = wob(t * 0.35, 9) * 0.06 + HS.tailA * 0.5;
  const lift = -0.02 - 0.20 * gal - 0.05 * smoothstep(1, 5, ve), flow = gal * 0.25;
  B.tail1.rotation.set(0, sway * 0.5 + swv * 0.22, lift - Math.abs(swv) * 0.07);
  B.tail2.rotation.set(0, sway * 0.4 + swv * 0.17, -0.10 * flow);
  B.tail3.rotation.set(0, sway * 0.3 + swv * 0.13, -0.10 * flow);
  const fl = Math.sin(t * 9) * 0.05 * gal;
  B.tail4.rotation.set(-(sway * 0.6 + lag(0.4) * 0.24), 0, -0.36 * flow - 0.08 * mv + wob(t * 0.3, 11) * 0.02);
  B.tail5.rotation.set(-(sway * 0.5 + lag(0.8) * 0.2) + fl, 0, -0.34 * flow - 0.06 * mv + wob(t * 0.31, 12) * 0.02);
  B.tail6.rotation.set(-(sway * 0.4 + lag(1.2) * 0.18) + fl * 1.5, 0, -0.28 * flow);
  updateTail(dt);
  if (m < 0.1) { A.snortTimer -= dt; if (A.snortTimer <= 0) { if (r() < 0.22) neighSound(); else snortSound(); A.snortTimer = 12 + r() * 18; } }
}
/* the tail is a hanging chain: the dock is held by muscle, the hair falls, trails in the wind of his own speed and lags in the turns */
const TAIL = { p: null, v: null, q: null, len: [], K: [70, 34, 12, 4.5, 2.2, 1.4] };
function updateTail(dt) {
  const B = HORSE.by, W = HORSE.worldPos, g = HORSE.group, N = 6, h = Math.min(dt, 1 / 30), tip = [W.tail6[0] - 0.008, W.tail6[1] - 0.24, 0];
  const at = i => i < N ? W['tail' + (i + 1)] : tip;
  if (!TAIL.p) { TAIL.p = []; TAIL.v = []; TAIL.q = []; for (let i = 0; i <= N; i++) { TAIL.p.push(new V3(1e9, 0, 0)); TAIL.v.push(new V3()); TAIL.q.push(new V3()); if (i) TAIL.len.push(Math.hypot(at(i)[0] - at(i - 1)[0], at(i)[1] - at(i - 1)[1])); } }
  const { p, v, q, len, K } = TAIL; B.tail1.updateWorldMatrix(true, true);
  for (let i = 0; i < N; i++) B['tail' + (i + 1)].getWorldPosition(q[i]); B.tail6.localToWorld(q[N].set(-0.008, -0.24, 0));
  if (p[0].distanceTo(q[0]) > 1.5) for (let i = 0; i <= N; i++) { p[i].copy(q[i]); v[i].copy(HS.vel); }
  p[0].copy(q[0]); const tq = GAME.t, gl = TAIL.gal || 0, sd = _v2.set(0, 0, 1).transformDirection(g.matrixWorld).clone(), leg = []; // hind legs: hock and the two bones around it
  for (const S of ['L', 'R']) { const a = B['tib' + S].getWorldPosition(new V3()), b = B['hcan' + S].getWorldPosition(new V3()), c = B['hpas' + S].getWorldPosition(new V3()); leg.push([a, b, 0.125], [b, c, 0.075]); }
  for (let i = 1; i <= N; i++) {
    const a = v[i], o = _v3.copy(p[i]).clone(), drag = 1 - Math.exp(-(0.45 + 0.10 * i) * h); a.y -= GRAV * h; a.x += (0.6 - a.x) * drag; a.y -= a.y * drag; a.z += (0.25 - a.z) * drag;
    a.addScaledVector(sd, (TAIL.sw || 0) * (9 + i * 4) * h + gl * i * 1.6 * Math.sin(tq * 11 - i * 0.9) * h); a.y += gl * (0.9 + 0.5 * Math.sin(tq * 7.3 - i)) * i * h; // the swish runs down the hair; at speed the air plays with it
    p[i].addScaledVector(a, h).lerp(q[i], 1 - Math.exp(-K[i - 1] * (1 + 0.9 * gl) * h));
    if (i > 2) for (const [A0, B0, R] of leg) { _v1.subVectors(B0, A0); const u = clamp(_v2.subVectors(p[i], A0).dot(_v1) / _v1.lengthSq(), 0, 1); _v2.copy(A0).addScaledVector(_v1, u); const d = p[i].distanceTo(_v2); if (d < R && d > 1e-4) p[i].sub(_v2).multiplyScalar(R / d).add(_v2); }
    const l = g.worldToLocal(_v1.copy(p[i])); const mx = at(i)[0] + 0.05; if (l.x > mx) { l.x = mx; p[i].copy(g.localToWorld(l)); }       // stays behind the quarters
    _v1.subVectors(p[i], p[i - 1]).setLength(len[i - 1]); p[i].copy(p[i - 1]).add(_v1);
    a.subVectors(p[i], o).divideScalar(h); if (a.length() > 30) a.setLength(30);
  }
  for (let i = 1; i <= N; i++) { const b = B['tail' + i], o = b.getWorldPosition(new V3()), c = i < N ? B['tail' + (i + 1)].getWorldPosition(new V3()) : b.localToWorld(new V3(-0.008, -0.24, 0)); aimBone(b, o, c, o.clone().add(p[i]).sub(p[i - 1])); }
}
function spineToWorld(p, out) {
  const sp = HORSE.worldPos.spine;
  out.set(p[0] - sp[0], p[1] - sp[1], p[2] - sp[2]);
  return HORSE.by.spine.localToWorld(out);
}

/* =====================================================================
   Cowboy: momentum-based walking / running with planted feet, aiming,
   riding, mounting
   ===================================================================== */
const CW = { pos: new V3(), vel: new V3(), acc: new V3(), yaw: 0, yawV: 0, speed: 0, phase: 0, vy: 0, yOff: 0, y: 0, grounded: true, mode: 'foot', mt: 0, from: null, landT: 0, crouch: 0, crouchV: 0, fl: 0, flV: 0, hand: { on: 0, w: 0, side: -1, p: new V3() },
  feet: [0, 1].map(() => ({ foot: new V3(), from: new V3(), plant: new V3(), yaw: 0, down: true, init: false })), blink: 2.6, blinkT: 0 };
const RIDER = { lean: 0, bob: 0, sway: 0 };
const SIDES = [['L', -1], ['R', 1]];
const camFwd = new V3();

function fingers(S, curl, index, thumb) { // curl 0 = flat, 1 = fist
  const B = COW.by, s = S === 'L' ? -1 : 1;
  for (let f = 0; f < 4; f++) {
    const c = f === 0 && index !== undefined ? index : curl, k = c * (0.92 + f * 0.05) + 0.02 * f;
    B['f' + f + 'a' + S].rotation.set(s * 1.25 * k, 0, (f - 1.4) * 0.05 * (1 - c));
    B['f' + f + 'b' + S].rotation.x = s * 1.55 * k; B['f' + f + 'c' + S].rotation.x = s * 1.05 * k;
  }
  B['tha' + S].rotation.set(s * (0.15 + 0.75 * thumb), s * 0.5 * thumb, -0.35 * thumb); B['thb' + S].rotation.set(s * 0.35 * thumb, 0, -0.75 * thumb);
}
function headLook(B, charYaw, dt) {
  const da = angDiff(CAM.yaw, charYaw); CW.look = (CW.look || 0) + (clamp(da, -1.15, 1.15) * smoothstep(3.05, 2.3, Math.abs(da)) - (CW.look || 0)) * damp(11, dt); // facing the camera he looks straight ahead
  const rel = CW.look, pt = clamp(-CAM.pitch * 0.5 + 0.06, -0.35, 0.3) + (GUN.aimW > 0.3 ? -CAM.pitch * 0.4 : 0);
  B.neck.rotation.y += rel * 0.28; B.head.rotation.y += rel * 0.45; B.neck.rotation.z += pt * 0.3; B.head.rotation.z += pt * 0.45;
  const t = GAME.t, dart = wob(t * 2.3, 3) * 0.10;
  for (const e of COW.eyes) e.rotation.set(0, clamp(rel * 0.25 + dart, -0.45, 0.45), pt * 0.3 + wob(t * 1.7, 8) * 0.05);
  CW.blink -= dt; if (CW.blink < 0) { CW.blinkT = 0.16; CW.blink = 1.5 + Math.random() * 4.5; }
  CW.blinkT = Math.max(0, CW.blinkT - dt); const bl = Math.sin(clamp(CW.blinkT / 0.16, 0, 1) * Math.PI), squint = 0.10;
  for (const l of COW.lids) l.rotation.z = lerp(0.08 - squint, -0.66, bl);
}
/* The foot rolls over the heel when it lands and over the ball when it leaves: where the ankle goes for a given pitch. */
function footRoll(pitch, out) {
  const a = Math.abs(pitch), c = Math.cos(a), s = Math.sin(a);
  if (pitch < 0) { out.x = 0.125 - 0.125 * c + 0.09 * s; out.y = 0.125 * s + 0.09 * c - 0.09; const e = smoothstep(0.55, 1.05, a); out.x += 0.045 * e; out.y += 0.026 * e; } else { out.x = 0.05 * c - 0.09 * s - 0.05; out.y = 0.05 * s + 0.09 * c - 0.09; }
  return out;
}
const FROLL = { x: 0, y: 0 };
/* Left heel lands at phase 0, right at 0.5. Four poses a step, as the walk-cycle guides teach them: contact, down (lowest, knee gives),
   passing, up (highest, heel leaves the ground). Pelvis and shoulders turn against each other; elbow and wrist trail the upper arm. */
/* How a man walks and runs. The tables are joint angles in degrees over one stride, after the usual clinical gait curves:
   thigh = angle of the thigh to the plumb line (+ forward), knee = its flexion, pitch = the sole to the ground (+ toes up).
   Stance (u 0-1 from heel strike to toe-off) only needs the sole, the foot itself stands still on the ground;
   swing (u 0-1 from toe-off to heel strike) is taken from the angles, so the knee folds and the foot clears the ground as it should. */
const GAIT = {
  walk: { pitchSt: [[0, 20], [0.10, 9], [0.19, 0], [0.50, 0], [0.62, -5], [0.75, -15], [0.87, -33], [1, -60]], thigh: [[0, -9], [0.21, 9], [0.34, 17], [0.47, 23], [0.60, 27], [0.74, 28.5], [0.87, 28], [1, 27]], knee: [[0, 43], [0.14, 55], [0.27, 60], [0.42, 55], [0.56, 41], [0.70, 24], [0.85, 9], [0.94, 4], [1, 6]], pitchSw: [[0, -60], [0.13, -59], [0.30, -42], [0.45, -23], [0.60, -6], [0.75, 8], [0.90, 18], [1, 20]] },
  run: { pitchSt: [[0, 5], [0.14, 0], [0.48, -2], [0.66, -15], [0.83, -36], [1, -62]], thigh: [[0, -19], [0.12, -22], [0.28, -8], [0.43, 14], [0.57, 32], [0.71, 41], [0.86, 39], [1, 29]], knee: [[0, 20], [0.14, 44], [0.28, 80], [0.43, 99], [0.57, 90], [0.71, 61], [0.86, 30], [1, 20]], pitchSw: [[0, -62], [0.20, -86], [0.40, -92], [0.55, -68], [0.70, -34], [0.85, -6], [1, 5]] },
};
const LEG = { a: Math.hypot(0.43, 0.02), b: Math.hypot(0.42, 0.02), hip: 0.94 }; LEG.l = LEG.a + LEG.b;
const cadenceOf = (v, rn) => lerp(0.62 + 0.27 * v, 1.20 + 0.068 * v, rn), dutyOf = (v, rn) => lerp(0.61, clamp(0.43 - 0.032 * v, 0.27, 0.36), rn); // strides a second; share of it a foot spends on the ground
/* the same swing for people who only ever walk straight on: the ankle ahead of the hip and above the ground, and the sole */
const WS = { x: 0, y: 0, pitch: 0 };
function walkSwing(u, reach, hipH, m) {
  const G = GAIT.walk, k = Math.min(1, reach / 0.9), A = v => [track1(G.thigh, v) * DEG * k + (1 - k) * 0.24 * Math.sin(Math.PI * v), track1(G.knee, v) * DEG * lerp(0.2, 1, k) + (1 - k) * 0.5 * Math.sin(Math.PI * v)], X = a => LEG.a * Math.sin(a[0]) + LEG.b * Math.sin(a[0] - a[1]), Y = a => hipH - LEG.a * Math.cos(a[0]) - LEG.b * Math.cos(a[0] - a[1]);
  const c = A(u), c0 = A(0), c1 = A(1), pS = lerp(0.25, 1, k) * m, r0 = { ...footRoll(-60 * DEG * pS, FROLL) }, r1 = { ...footRoll(20 * DEG * pS, FROLL) }, w0 = 1 - smoothstep(0, 0.62, u), w1 = smoothstep(0.36, 1, u);
  WS.pitch = track1(G.pitchSw, u) * DEG * lerp(0.35, 1, k) * m; WS.x = X(c) + (-0.6 * reach + r0.x - X(c0)) * w0 + (0.4 * reach + r1.x - X(c1)) * w1; WS.y = Y(c) + (0.09 + r0.y - Y(c0)) * w0 + (0.09 + r1.y - Y(c1)) * w1;
  WS.y = Math.max(WS.y, 0.02 * Math.sin(Math.PI * u) - Math.min(0.125 * Math.sin(WS.pitch) - 0.09 * Math.cos(WS.pitch), -0.06 * Math.sin(WS.pitch) - 0.09 * Math.cos(WS.pitch))); return WS;
}
function poseFoot(dt, groundY, t) {
  const B = COW.by; resetPose(COW.bones);
  const f = fwd(CW.yaw), rx = -f.z, rz = f.x;                                     // character right vector (x, z)
  const sp = CW.speed, vf = CW.vel.x * f.x + CW.vel.z * f.z, vr = CW.vel.x * rx + CW.vel.z * rz;
  const m = smoothstep(0.05, 0.75, sp), rn = CW.rn = clamp((CW.rn || 0) + clamp(smoothstep(1.95, 3.1, sp) - (CW.rn || 0), -5 * dt, 5 * dt), 0, 1), air = CW.grounded ? 0 : 1, aw = GUN.aimW;
  // the legs walk where he goes: the pelvis turns towards it (up to 50 degrees), and beyond a right angle he goes backwards
  const going = sp > 0.15 ? Math.atan2(-vr, vf) : 0; if (sp > 0.15) CW.rev = Math.abs(going) > (CW.rev ? 1.55 : 1.85); else if (sp < 0.05) CW.rev = false;
  const ly = sp > 0.15 ? clamp(CW.rev ? angDiff(going, Math.PI) : going, -0.87, 0.87) * smoothstep(0.15, 0.6, sp) : 0; CW.legY = (CW.legY || 0) + (ly - (CW.legY || 0)) * damp(9, dt);
  const lf = fwd(CW.yaw + CW.legY), lrx = -lf.z, lrz = lf.x, ua = CW.vel.x * lf.x + CW.vel.z * lf.z, ur = CW.vel.x * lrx + CW.vel.z * lrz, dir = ua < -0.02 ? -1 : 1;
  const turning = Math.abs(CW.yawV) > 0.7 && sp < 0.35, away = CW.feet.some(F => F.init && (!F.down || F.off > 0.055 || Math.abs(angDiff(F.yaw, CW.yaw)) > 0.42)), stepping = CW.grounded && (sp > 0.06 || turning || away);
  const duty = dutyOf(sp, rn); if (stepping && !CW.stepped) { // he sets off with the foot that is further behind
    const b = CW.feet.map(F => ((F.plant.x - CW.pos.x) * lf.x + (F.plant.z - CW.pos.z) * lf.z) * dir), o = sp > 0.06 ? b[0] > b[1] + 0.02 : (CW.feet[1].off || 0) + Math.abs(angDiff(CW.feet[1].yaw, CW.yaw)) * 0.2 > (CW.feet[0].off || 0) + Math.abs(angDiff(CW.feet[0].yaw, CW.yaw)) * 0.2; CW.phase = ((dir > 0 ? duty + 0.002 : 0.998) + (o ? 0.5 : 0)) % 1; }
  CW.stepped = stepping; const flip = CW.dir !== undefined && CW.dir !== dir; CW.dir = dir;
  const cadence = stepping ? Math.max(cadenceOf(sp, rn) * (1 + 0.35 * Math.min(1, Math.abs(ur) / 0.6) * (1 - rn) + (dir < 0 ? 0.12 : 0)), sp < 0.35 ? turning ? 1.5 : 1.25 : 0) : 0, stanceT = duty / Math.max(cadence, 0.9);
  if (stepping) CW.phase = (((CW.phase + dt * cadence * dir) % 1) + 1) % 1;
  const ph = CW.phase, aP = ph * TAU, reach = Math.abs(ua) * stanceT, k = clamp(reach / lerp(0.90, 0.86, rn), 0, 1.1), up2 = m * (1 - 0.6 * aw);
  // a spring under the pelvis soaks up landings and stops
  CW.crouchV += (-CW.crouch * 190 - CW.crouchV * 17) * dt; CW.crouch = clamp(CW.crouch + CW.crouchV * dt, -0.05, 0.30);
  const af = CW.acc.x * f.x + CW.acc.z * f.z, ar = CW.acc.x * rx + CW.acc.z * rz;
  const brk = clamp(-af * 0.05 - 0.2, 0, 1) * smoothstep(1.8, 3.5, sp), lean = (CW.rev ? -0.02 : lerp(0.03, 0.15, rn)) * m * (1 - brk) + clamp(af * 0.010, -0.07, 0.10) - CW.fl, roll = clamp(ar * 0.008 + CW.yawV * sp * 0.020, -0.16, 0.16);
  if (brk > 0.3 && CW.grounded && Math.random() < dt * 22) dustPuff(CW.pos.x + f.x * 0.3, groundY, CW.pos.z + f.z * 0.3, 1, 0.6);
  const idle = (1 - m) * (1 - aw), shift = Math.tanh(2.4 * Math.sin(t * 0.33)) * idle * (stepping ? 0 : 1); CW.shift = (CW.shift || 0) + (shift - (CW.shift || 0)) * damp(5, dt); const sh = CW.shift;
  // height of the hips: walking he vaults over a nearly straight leg (highest at mid-stance, lowest with both feet down), running he sinks at mid-stance and flies between steps
  const hW = -0.013 * k * k - 0.002 - 0.021 * k * k * Math.cos((ph - 0.025) * TAU * 2), hR = -0.040 - 0.034 * Math.cos((ph - duty / 2) * TAU * 2), h = lerp(hW, hR, rn) * lerp(0.4, 1, m) - CW.crouch - 0.04 * brk - air * 0.02 - 0.010 * idle - aw * 0.03 * (1 - m);
  // the pelvis goes over the standing leg, drops on the side of the swinging one and turns with the leading one; the rib cage turns against it and the face stays ahead
  const pelY = lerp(0.085, 0.13, rn) * up2 * k, ribY = lerp(0.085, 0.17, rn) * up2 * k, obl = m * lerp(0.060, 0.065, rn) * Math.sin(aP + 0.63), give = lerp(0.018, 0.028, rn) * up2 * Math.cos((ph - lerp(0.07, 0.14, rn)) * TAU * 2);
  B.hips.position.y += h; B.hips.position.z += 0.034 * sh - m * lerp(0.023, 0.010, rn) * Math.sin(aP - 0.30);
  B.hips.rotation.set(-0.055 * sh + roll * 0.4 + obl, CW.legY - pelY * Math.cos(aP), -lean * 0.45, 'YXZ');
  B.spine.rotation.set(0.060 * sh + roll * 0.3 - obl * 1.15, 0.05 * sh - CW.legY * 0.6 + (pelY + ribY * 0.5) * Math.cos(aP - 0.12), -lean * 0.35 + 0.02 * idle - give);
  B.chest.rotation.set(0.030 * sh + roll * 0.2 - obl * 0.2, -CW.legY * 0.4 + ribY * 0.5 * Math.cos(aP - 0.30), -lean * 0.2 + 0.012 * Math.sin(t * 1.6) - 0.015 - give * 0.5);
  B.neck.rotation.set(-0.02 * sh, -0.5 * ribY * Math.cos(aP - 0.30), lean * 0.4 + give * 0.8); B.head.rotation.set(obl * 0.25, -0.5 * ribY * Math.cos(aP - 0.40), lean * 0.5 + give * 0.7);
  // each arm goes with the opposite leg; walking it hangs and swings from the shoulder, a little more forward than back, running it is bent square
  const swing = lerp(0.34, 0.62, rn) * Math.min(1, k + 0.1), bias = lerp(0.02, -0.10, rn) * m, cA = Math.cos(aP - 0.16), vA = Math.sin(aP - 0.16), cE = Math.cos(aP - 0.60), sL = -swing * m * cA + bias, sR = swing * m * cA + bias;
  const elL = m * lerp(0.08 + 0.24 * Math.max(0, -cE), 1.45 - 0.20 * cE, rn), elR = m * lerp(0.08 + 0.24 * Math.max(0, cE), 1.45 + 0.20 * cE, rn);
  B.clavL.rotation.set(0, 0, sL * 0.14); B.clavR.rotation.set(0, 0, sR * 0.14);
  B.uarmL.rotation.set(-0.075 + air * 0.6 + 0.04 * rn, -0.1, sL - 0.05); B.uarmR.rotation.set(0.065 - air * 0.6 - 0.04 * rn, 0.1, sR - 0.05);
  B.farmL.rotation.set(-0.05, 0, 0.20 + elL); B.farmR.rotation.set(0.05, 0, 0.20 + elR);
  B.handL.rotation.set(0.05, 0, 0.05 - 0.14 * m * vA); B.handR.rotation.set(-0.05, 0, 0.05 + 0.14 * m * vA);
  fingers('L', lerp(0.30, 0.72, rn), undefined, 0.35); fingers('R', lerp(0.30, 0.72, rn), undefined, 0.35);
  headLook(B, CW.yaw, dt);
  COW.group.updateMatrixWorld(true);
  /* Feet. Everything is drawn as a function of the phase, in the frame of the legs. A standing foot is nailed to the ground; only what is left
     over (he sped up, he turned) is let out slowly or in the next swing, so no step is ever broken off and both legs always do the same. */
  const want = [], base = lerp(lerp(0.112, 0.082, m), 0.050, rn) + aw * (1 - m) * 0.06, Sz = ur * stanceT, wide = Math.max(base, Math.abs(Sz) * 0.5 + 0.06 * m), gy = COW.group.position.y, hipY = gy + LEG.hip + h, W2 = GAIT.walk, R2 = GAIT.run, deg = (a, b, u) => lerp(track1(a, u), track1(b, u), rn) * DEG;
  for (let i = 0; i < 2; i++) {
    const [S, s] = SIDES[i], F = CW.feet[i], p = (ph + (s > 0 ? 0.5 : 0)) % 1, stag = aw * (1 - m) * (s > 0 ? 0.13 : -0.13) + 0.005, x0 = lerp(0.40, 0.41, rn) * reach + stag, x1 = x0 - reach;   // where the foot lands and where it leaves, ahead of the hip
    const spot = (x, z, o) => o.set(CW.pos.x + lf.x * x + lrx * z, 0, CW.pos.z + lf.z * x + lrz * z), zAt = q => wide * s + Sz * (0.5 - (dir > 0 ? q : 1 - q)), yawTo = CW.yaw + CW.legY * 0.85;
    if (!F.init) { spot(stag, wide * s, F.plant); F.plant.y = groundAt(F.plant.x, F.plant.z, CW.y); F.foot.copy(F.plant); F.from.copy(F.plant); F.yaw = CW.yaw; F.init = F.down = true; F.off = 0; F.r = [0, 0, 0, 0, 0]; F.a = null; }
    const R = F.r, late = damp(9, dt); for (let j = 0; j < 5; j++) R[j] -= R[j] * late;            // what is left of a correction: along, across, up, sole, heading
    let pitch = 0, A = null;
    if (air) { const u = clamp(0.5 - CW.vy / 8, 0, 1), x = (s > 0 ? 0.16 : -0.14) * m, g = groundAt(CW.pos.x, CW.pos.z, CW.y); spot(x + 0.02, 0.10 * s, _v3); _v3.y = gy + lerp(0.10, 0.02, u) + (s > 0 ? 0.10 : 0); F.foot.lerp(_v3, damp(16, dt)); F.foot.y = Math.max(F.foot.y, g); F.plant.copy(F.foot); F.from.copy(F.foot); F.down = false; R.fill(0); F.yaw = CW.yaw; pitch = -0.35; A = new V3(F.foot.x, F.foot.y + 0.09, F.foot.z); }
    else {
      const raw = clamp(dir > 0 ? (p - duty) / (1 - duty) : (1 - p) / (1 - duty), 0, 1); if (flip) F.w = 1 - (F.w || 0);
      if (!F.down) F.w = p >= duty ? Math.min(Math.max(raw, F.w), F.w + dt * cadence / (1 - duty) * 1.8) : F.w + dt * cadence * 0.9;       // how far the foot has swung; it never goes back and never lands half-way
      const on = F.down ? !stepping || p < duty : p < duty && ((dir > 0 ? p < duty * 0.5 : p > duty * 0.5) && F.w > 0.75 || F.w > 0.93), was = F.a, lag = F.p0 || 0;
      if (on) {
        const q = p / duty, id = spot(stepping ? x0 - reach * q : stag, stepping ? zAt(q) : wide * s, new V3());
        if (!F.down) { F.down = true; if (was) { const g0 = fwd(F.yaw), o = footRoll(lag, FROLL).x; F.plant.set(was.x - g0.x * o, 0, was.z - g0.z * o); } else F.plant.copy(id); R[0] = R[1] = R[2] = 0; R[3] = 1e3; F.yaw = F.y1 === undefined ? yawTo : F.y1; tread(id.x, id.z, 0.26); F.plant.y = groundAt(id.x, id.z, CW.y); if (sp > 0.25 || turning) stepSound(F.plant, sp); if (sp > 3.2) dustPuff(F.plant.x, F.plant.y, F.plant.z, 1, 0.5); if (waterDepth(F.plant.x, F.plant.z) > 0.04) splash(F.plant.x, F.plant.z, sp); }
        let ex = id.x - F.plant.x, ez = id.z - F.plant.z; const e = Math.hypot(ex, ez), g = stepping ? Math.max(damp(1.2 + 5 * Math.min(1, e / 0.2), dt), e > 0.20 ? Math.min(e - 0.20, dt * 2.2) / e : 0) : 0; F.plant.x += ex * g; F.plant.z += ez * g; F.off = e * (1 - g); // nailed down, but never more than 20 cm from where it belongs
        const dy = angDiff(yawTo, F.yaw); if (Math.abs(dy) > 0.70) F.yaw = yawTo - Math.sign(dy) * 0.70; F.plant.y = groundAt(F.plant.x, F.plant.z, CW.y); F.foot.copy(F.plant);
        pitch = stepping ? deg(W2.pitchSt, R2.pitchSt, q) * lerp(0.25, 1, Math.min(1, k)) * m : 0; if (R[3] > 1e2) R[3] = lag - pitch; pitch += R[3]; F.bend = 0;
      } else {
        if (F.down) F.w = Math.min(raw, 0.06); const w = clamp(F.w, 0, 1), u = dir > 0 ? w : 1 - w, e = w * w * (3 - 2 * w), xa = x1, xb = x0;
        const lift = F.down || !was; if (F.down) { F.down = false; F.from.copy(F.plant); }
        pitch = deg(W2.pitchSw, R2.pitchSw, u) * lerp(0.35, 1, Math.min(1, k)) * lerp(0.6, 1, m);
        // the ankle from thigh and knee, shifted at both ends so that it leaves and meets the ground exactly where the foot stands
        const kk = Math.min(1, k), hump = Math.sin(Math.PI * u), th = deg(W2.thigh, R2.thigh, u) * kk + (1 - kk) * 0.24 * hump, kn = deg(W2.knee, R2.knee, u) * lerp(0.2, 1, kk) + (1 - kk) * 0.50 * hump, fkx = a => LEG.a * Math.sin(a[0]) + LEG.b * Math.sin(a[0] - a[1]), fky = a => -LEG.a * Math.cos(a[0]) - LEG.b * Math.cos(a[0] - a[1]);
        const c = [th, kn], c0 = [deg(W2.thigh, R2.thigh, 0) * kk, deg(W2.knee, R2.knee, 0) * lerp(0.2, 1, kk)], c1 = [deg(W2.thigh, R2.thigh, 1) * kk, deg(W2.knee, R2.knee, 1) * lerp(0.2, 1, kk)], pS = lerp(0.25, 1, kk) * m, r0 = { ...footRoll(deg(W2.pitchSt, R2.pitchSt, 1) * pS, FROLL) }, r1 = { ...footRoll(deg(W2.pitchSt, R2.pitchSt, 0) * pS, FROLL) }, w0 = 1 - smoothstep(0, 0.62, u), w1 = smoothstep(0.36, 1, u);
        const x = fkx(c) + (xa + r0.x - fkx(c0)) * w0 + (xb + r1.x - fkx(c1)) * w1, z = lerp(zAt(dir > 0 ? 1 : 0), zAt(dir > 0 ? 0 : 1), e); spot(x, z, _v3); spot(dir > 0 ? x0 : x1, zAt(dir > 0 ? 0 : 1), _v2);
        const gEnd = groundAt(_v2.x, _v2.z, CW.y), gHere = Math.max(lerp(F.from.y, gEnd, e), groundAt(_v3.x, _v3.z, CW.y)), y0 = gHere + 0.09 + r0.y, y1 = gHere + 0.09 + r1.y, sP = Math.sin(pitch), cP = Math.cos(pitch), ball = 0.125 * sP - 0.09 * cP, low = Math.min(ball, ball + 0.055 * Math.sin(pitch * (1 - (F.bend = lerp(0.55, 0.25, smoothstep(0, 0.35, u))))), -0.06 * sP - 0.09 * cP);
        let y = hipY + fky(c) + (y0 - hipY - fky(c0)) * w0 + (y1 - hipY - fky(c1)) * w1; const turnTo = yawTo + clamp(CW.yawV * stanceT * 0.4, -0.45, 0.45) * e;
        if ((lift || flip) && was) { const dx = was.x + F.v.x - _v3.x, dz = was.z + F.v.z - _v3.z; R[0] = dx * lf.x + dz * lf.z; R[1] = dx * lrx + dz * lrz; R[2] = was.y + F.v.y - y; R[3] = lag - pitch; R[4] = angDiff(F.yaw, turnTo); } // a swing always begins where the foot is
        _v3.x += lf.x * R[0] + lrx * R[1]; _v3.z += lf.z * R[0] + lrz * R[1]; y += R[2]; const low0 = low; pitch += R[3];
        y = Math.max(y, gHere - low0 + 0.022 * hump); F.foot.set(_v3.x, y + low0, _v3.z); F.yaw = F.y1 = turnTo + R[4]; A = new V3(_v3.x, y, _v3.z); F.off = 1;
      }
    }
    F.p0 = pitch; want.push({ S, s, F, pitch, A });
  }
  // no leg is longer than it is: the hips come down if a standing foot would be out of reach (slopes, steps, long strides)
  let sink = 0; for (const w of want) if (!w.A) { const { F, S } = w, ff = fwd(F.yaw), ro = footRoll(w.pitch, FROLL); w.A = new V3(F.foot.x + ff.x * ro.x, F.foot.y + 0.09 + ro.y, F.foot.z + ff.z * ro.x); const H = B['thigh' + S].getWorldPosition(_v1), d2 = (H.x - w.A.x) ** 2 + (H.z - w.A.z) ** 2, L2 = (LEG.l * 0.994) ** 2; sink = Math.max(sink, H.y - w.A.y - Math.sqrt(Math.max(0.1, L2 - d2))); }
  CW.sink = (CW.sink || 0) + (Math.min(sink, 0.35) - (CW.sink || 0)) * damp(sink > (CW.sink || 0) ? 38 : 9, dt); if (CW.sink > 1e-4) { B.hips.position.y -= CW.sink; COW.group.updateMatrixWorld(true); }
  for (const { S, s, F, pitch, A } of want) {
    if (!F.v) F.v = new V3(); if (F.a) F.v.subVectors(A, F.a); if (F.v.lengthSq() > 0.06) F.v.set(0, 0, 0); F.a = A.clone(); const ff = fwd(F.yaw), kf = fwd(CW.yaw + CW.legY * 0.9 + angDiff(F.yaw, CW.yaw + CW.legY * 0.9) * 0.5), n = F.foot.y > heightAt(F.foot.x, F.foot.z) + 0.05 ? AY : normalAt(F.foot.x, F.foot.z), H = B['thigh' + S].getWorldPosition(_v1), out = (0.04 + 0.10 * aw + 0.05 * idle) * s;
    ik2(B['thigh' + S], B['shin' + S], B['foot' + S], A, new V3(H.x + kf.x * 1.2 - kf.z * out, (H.y + A.y) / 2 + 0.1, H.z + kf.z * 1.2 + kf.x * out));
    const sl = air ? 0 : -Math.atan2(n.x * ff.x + n.z * ff.z, n.y) * (F.down ? 1 : 0.4);      // sole follows the ground
    _q1.setFromEuler(_e1.set(0, F.yaw - 0.12 * s, pitch + sl, 'YZX')); setWorldQuat(B['foot' + S], _q2.copy(_q1));
    B['toe' + S].rotation.z = clamp(-pitch, 0, 0.95) * (F.down ? lerp(0.95, 0.55, smoothstep(0.55, 1.05, -pitch)) : F.bend || 0.25);
  }
  B.holster.rotation.z = B.thighR.rotation.z * 0.35;
  if (CW.hand.w > 0.02 && !CW.vault) { // a palm against the plate, the door, whatever is in the way
    const H = CW.hand, S = H.side > 0 ? 'R' : 'L', s = H.side; if (S === 'L' || !GUN.inHand) { const h = B['hand' + S].getWorldPosition(new V3()), p = H.p.clone().add(_v1.set(-f.x * 0.05 + rx * 0.05 * s, -0.07, -f.z * 0.05 + rz * 0.05 * s)); ik2(B['uarm' + S], B['farm' + S], B['hand' + S], h.lerp(p, H.w), B['uarm' + S].getWorldPosition(new V3()).add(_v2.set(rx * 0.5 * s - f.x * 0.3, -0.45, rz * 0.5 * s - f.z * 0.3))); B['hand' + S].rotation.z += 1.15 * H.w; fingers(S, lerp(0.35, 0.10, H.w), undefined, 0.2); }
  }
}
function placeOnSaddle() {
  spineToWorld(SADDLE.seat, _v3);
  HORSE.by.spine.getWorldQuaternion(COW.group.quaternion);
  COW.group.position.copy(_v3).sub(_v1.set(0, 0.94, 0).applyQuaternion(COW.group.quaternion));
  COW.group.updateMatrixWorld(true);
}
function poseRide(dt, t) {
  const B = COW.by; resetPose(COW.bones);
  const g = smoothstep(4, 11, Math.abs(HS.speed)), tr = smoothstep(2.6, 3.8, HS.speed) * smoothstep(6.2, 5.0, HS.speed), air = HS.grounded ? 0 : 1;
  RIDER.lean += (clamp(HS.accel * 0.035, -0.16, 0.20) - RIDER.lean) * damp(3.5, dt);
  RIDER.bob += (-HS.bob * 0.55 + tr * 0.080 * (0.5 - 0.5 * Math.cos(TAU * (HS.phase - 0.06))) + g * 0.035 + air * 0.07 - HS.land * 0.05 - RIDER.bob) * damp(20, dt);   // sits the canter, posts the trot: up with one diagonal, down with the other
  RIDER.sway += (HS.roll * 0.7 - RIDER.sway) * damp(5, dt);
  B.hips.position.y += RIDER.bob; B.hips.position.x += air * 0.04 + g * 0.02;
  const rk = HS.rock || 0, po = tr * (0.5 - 0.5 * Math.cos(TAU * (HS.phase - 0.10))), wk = smoothstep(0.3, 1.4, Math.abs(HS.speed)) * (1 - smoothstep(2.2, 3.2, Math.abs(HS.speed)));
  B.hips.position.x += 0.035 * po; B.hips.rotation.set(-0.5 * HORSE.by.hips.rotation.x, 0, 0.06 + HS.pitch * -0.3 - rk * 0.55 - 0.10 * po + 0.035 * wk * Math.cos(2 * TAU * (HS.phase - 0.30)));
  const fwdLean = 0.03 + 0.31 * g + air * 0.28 + tr * 0.06 + HS.pitch * 0.5 - (HS.down || 0) * 0.85;
  B.spine.rotation.set(-RIDER.sway * 0.6, 0, -fwdLean * 0.55 + RIDER.lean * 0.6 - rk * 0.35 + 0.05 * po - 0.03 * wk * Math.cos(2 * TAU * (HS.phase - 0.34)));
  B.chest.rotation.set(-RIDER.sway * 0.3, 0, -fwdLean * 0.45 + RIDER.lean * 0.4 + 0.012 * Math.sin(t * 1.5) + 0.03 * g * Math.cos(TAU * (HS.phase - 0.15)));
  B.neck.rotation.z = 0.04 + fwdLean * 0.5; B.head.rotation.z = fwdLean * 0.35;
  headLook(B, HS.yaw, dt);
  COW.group.updateMatrixWorld(true);
  const gq = COW.group.quaternion;
  for (const [S, s] of SIDES) {
    const st = SADDLE.stirrup(s);
    spineToWorld([st[0] - 0.035 - 0.05 * g + 0.22 * (HS.down || 0), st[1] + 0.085, st[2]], _v3);
    const tgt = _v3.clone(), pole = new V3(0.8, 1.15, 0.50 * s); COW.group.localToWorld(pole);
    ik2(B['thigh' + S], B['shin' + S], B['foot' + S], tgt, pole);
    _q1.setFromEuler(_e1.set(0, -0.22 * s, 0.16)); setWorldQuat(B['foot' + S], _q2.copy(gq).multiply(_q1));
  }
  B.holster.rotation.z = 0.55;
  spineToWorld(SADDLE.rein, _v3); const hl = _v3.clone();
  hl.add(_v1.set(-0.16 * (HORSE.by.neck1.rotation.z + HORSE.by.neck2.rotation.z), -0.02, -0.03 * HS.yawRate).applyQuaternion(gq));
  const pl = new V3(-0.35, 0.9, -0.6); COW.group.localToWorld(pl);
  ik2(B.uarmL, B.farmL, B.handL, hl, pl); B.handL.rotation.set(0.35, 0.5, 0.1); fingers('L', 0.86, undefined, 0.75);
  const k1 = B.thighR.getWorldPosition(new V3()), k2 = B.shinR.getWorldPosition(new V3());
  const hr = k1.lerp(k2, 0.62).add(_v1.set(-0.02, 0.155 + 0.03 * g, 0.045).applyQuaternion(gq));
  const pr = new V3(-0.35, 1.0, 0.7); COW.group.localToWorld(pr);
  ik2(B.uarmR, B.farmR, B.handR, hr, pr); B.handR.rotation.set(-0.25, -0.35, 0.55); fingers('R', 0.34, undefined, 0.3);
}
function horsePointWorld(p, out) { out.set(p[0], p[1], p[2]); return HORSE.group.localToWorld(out); }

function updateCowboy(dt, t) {
  const B = COW.by;
  if (CW.mode === 'foot' && CW.vault) { updateVault(dt, t); poseGunArm(dt, t, CW.yaw); INPUT.jump = INPUT.use = false; }
  else if (CW.mode === 'foot') {
    const fk = (key('KeyW', 'ArrowUp') ? 1 : 0) - (key('KeyS', 'ArrowDown') ? 1 : 0), rk = (key('KeyD', 'ArrowRight') ? 1 : 0) - (key('KeyA', 'ArrowLeft') ? 1 : 0);
    const cf = fwd(CAM.yaw), crx = Math.sin(CAM.yaw), crz = Math.cos(CAM.yaw), aiming = GUN.aimW > 0.35;
    let dx = cf.x * fk + crx * rk, dz = cf.z * fk + crz * rk; const len = Math.hypot(dx, dz); if (len > 0.01) { dx /= len; dz /= len; }
    const n = normalAt(CW.pos.x, CW.pos.z), steep = Math.hypot(n.x, n.z) / n.y, climb = -(n.x * dx + n.z * dz) / n.y, depth = waterDepth(CW.pos.x, CW.pos.z);
    const load = GAME.carry && GAME.carry.style !== 'hand' ? 2.6 : 4.7; let tgt = len > 0.01 && !BAG.skin ? (aiming ? lerp(1.25, 0.90, clamp(Math.abs(rk) + Math.max(0, -fk), 0, 1)) : key('ShiftLeft', 'ShiftRight') && !CW.tired ? load * lerp(0.8, 1, smoothstep(0, 0.35, CW.stam)) : Math.min(1.5, load * 0.55)) : 0;
    const about = !aiming && len > 0.01 && CW.grounded && CW.speed > 1.7 && (CW.vel.x * dx + CW.vel.z * dz) / CW.speed < -0.25; if (about) tgt = 0;   // he pulls up first, then turns
    tgt *= 1 - clamp(climb * 0.85, -0.12, 0.75); if (depth > 0.1) tgt *= lerp(0.85, 0.35, smoothstep(0.1, 1.1, depth));
    const vx0 = CW.vel.x, vz0 = CW.vel.z, turnBy = len > 0.01 ? angDiff(Math.atan2(-dz, dx), CW.yaw) : 0;
    if (!aiming && len > 0.01) { const b = fwd(CW.yaw); tgt *= clamp((Math.cos(turnBy) + 0.15) / 1.15, 0, 1); dx = b.x; dz = b.z; }        // he walks where he faces: first the body turns, the path bends with it
    if (CW.grounded) {
      const ax = dx * tgt - CW.vel.x, az = dz * tgt - CW.vel.z, al = Math.hypot(ax, az), lim = (about ? 15 : len > 0.01 ? 10 : 12) * dt, k = al > lim ? lim / al : 1;
      CW.vel.x += ax * k; CW.vel.z += az * k;
      if (steep > 0.75) { const s = GRAV * (steep - 0.75) * 1.6 * dt; CW.vel.x += n.x * s; CW.vel.z += n.z * s; }     // too steep to hold: slide
    } else if (len > 0.01) { CW.vel.x += dx * 2.2 * dt; CW.vel.z += dz * 2.2 * dt; }
    CW.acc.lerp(_v1.set((CW.vel.x - vx0) / dt, 0, (CW.vel.z - vz0) / dt), damp(9, dt));
    CW.speed = Math.hypot(CW.vel.x, CW.vel.z);
    const wantYaw = aiming ? CAM.yaw + (ARMS[GUN.id].two ? -0.35 : 0.42) : len > 0.01 && !about ? CW.yaw + turnBy : CW.yaw, dyaw = angDiff(wantYaw, CW.yaw), yMax = aiming ? 9 : lerp(6.2, 3.8, smoothstep(1.2, 4.5, CW.speed)), yr = clamp(dyaw * (aiming ? 12 : 8), -yMax, yMax);
    CW.yawV = lerp(CW.yawV, yr, damp(aiming ? 18 : 13, dt)); if (aiming && Math.abs(dyaw) < 0.25 && CW.speed < 0.1) CW.yawV *= 0.5; CW.yaw += CW.yawV * dt;
    CW.pos.x += CW.vel.x * dt; CW.pos.z += CW.vel.z * dt;
    const gy0 = groundAt(CW.pos.x, CW.pos.z); if (CW.y === 0) CW.y = gy0;
    { const x0 = CW.pos.x, z0 = CW.pos.z; if (collide(CW.pos, 0.28, CW.y)) { const ex = CW.pos.x - x0, ez = CW.pos.z - z0, l = Math.hypot(ex, ez) || 1, into = (CW.vel.x * ex + CW.vel.z * ez) / l; if (into < 0) { CW.vel.x -= ex / l * into; CW.vel.z -= ez / l * into; } } }
    // keep out of the horse's body (capsule along its spine); a moving horse shoves
    { const hf = fwd(HS.yaw), ax = HS.pos.x - hf.x * 0.85, az = HS.pos.z - hf.z * 0.85, bx = HS.pos.x + hf.x * 1.15, bz = HS.pos.z + hf.z * 1.15;
      const ddx = bx - ax, ddz = bz - az, tt = clamp(((CW.pos.x - ax) * ddx + (CW.pos.z - az) * ddz) / (ddx * ddx + ddz * ddz), 0, 1);
      const ex = CW.pos.x - ax - ddx * tt, ez = CW.pos.z - az - ddz * tt, dd = Math.hypot(ex, ez), R = 0.64;
      if (dd < R && dd > 1e-5) { const nx = ex / dd, nz = ez / dd; CW.pos.x += nx * (R - dd); CW.pos.z += nz * (R - dd); const rel = (CW.vel.x - HS.vel.x) * nx + (CW.vel.z - HS.vel.z) * nz; if (rel < 0) { CW.vel.x -= nx * rel; CW.vel.z -= nz * rel; } } }
    const gY = groundAt(CW.pos.x, CW.pos.z, CW.y);
    if (INPUT.jump && CW.grounded && !aiming && !BAG.skin && !(GAME.carry && GAME.carry.style !== 'hand') && !tryVault()) { CW.vy = 3.9 * (CW.tired ? 0.72 : 1); CW.grounded = false; CW.crouchV = -0.6; tire(0.09); }
    INPUT.jump = false;
    if (CW.grounded) { if (gY < CW.y - 0.35) { CW.grounded = false; CW.vy = -0.5; } else CW.y += (gY - CW.y) * damp(gY > CW.y ? 22 : 16, dt); }
    if (!CW.grounded) {
      CW.vy -= GRAV * dt; CW.y += CW.vy * dt;
      if (CW.y <= gY) { harm('cow', (-CW.vy - 7.6) / 8); CW.crouchV = clamp(-CW.vy * 0.85, 0.6, 4.5); CW.y = gY; CW.vy = 0; CW.grounded = true; stepSound(CW.pos, 5); dustPuff(CW.pos.x, gY, CW.pos.z, 4, 0.7); for (const F of CW.feet) F.init = false; }
    }
    COW.group.position.set(CW.pos.x, CW.y, CW.pos.z); COW.group.rotation.set(0, CW.yaw, 0);
    poseFoot(dt, gY, t); poseGunArm(dt, t, CW.yaw); if (GAME.carry || BAG.skin) poseCarry(dt, t); if (down()) poseCollapse();
    if (INPUT.take) { INPUT.take = false; unloadGame(true); }
    if (INPUT.use) { if (footUse(true)) INPUT.use = false; }
    if (INPUT.use) { INPUT.use = false; if (!GAME.carry && !BAG.skin && nearHorse() && Math.abs(HS.speed) < 0.6 && !GUN.reload) { startMount(); } }
  } else if (CW.mode === 'mount' || CW.mode === 'dismount') {
    updateMount(dt, t);
  } else { // riding
    placeOnSaddle(); poseRide(dt, t); poseGunArm(dt, t, HS.yaw);
    CW.pos.set(COW.group.position.x, 0, COW.group.position.z); CW.yaw = HS.yaw; CW.vel.copy(HS.vel);
    if (INPUT.use) { INPUT.use = false; if (Math.abs(HS.speed) < 1.5 && HS.grounded && !GUN.reload) startDismount(); }
    INPUT.jump = false;
  }
  cowU.uBreath.value = (0.5 - 0.5 * Math.cos(t * TAU / (CW.speed > 3 || CW.stam < 0.5 ? 1.6 : 3.8))) * 0.004;
}
/* vaulting a fence, a rail or a crate: hand on top, legs swung over the side */
function tryVault() {
  const f = fwd(CW.yaw), o = { x: CW.pos.x, z: CW.pos.z }, best = { t: 1.35 + CW.speed * 0.12 }; let hit = null;
  const ok = (t, top) => { const r = top - CW.y; if (t > 0 && t < best.t && r > 0.28) { best.t = t; hit = r < 1.45 ? { t, top } : null; } };
  COL.ray(o, { x: f.x, z: f.z }, best.t, c => { const ox = o.x - c.x, oz = o.z - c.z, b = ox * f.x + oz * f.z, q = b * b - (ox * ox + oz * oz - c.r * c.r); if (q > 0) ok(-b - Math.sqrt(q), c.top); },
    s => { if (s.bot !== undefined) return; const ex = s.bx - s.ax, ez = s.bz - s.az, den = f.x * ez - f.z * ex; if (Math.abs(den) < 0.2) return; const wx = s.ax - o.x, wz = s.az - o.z, u = (wx * f.z - wz * f.x) / den; if (u > -0.02 && u < 1.02) ok((wx * ez - wz * ex) / den, s.top); });
  if (!hit) return false;
  for (const far of [0.75, 1.0, 1.3, 1.6]) {
    const p = { x: o.x + f.x * (hit.t + far), z: o.z + f.z * (hit.t + far) }, y = groundAt(p.x, p.z, CW.y), q = { x: p.x, z: p.z }; if (Math.abs(y - CW.y) > 1.2 || collide(q, 0.26, y)) continue;
    CW.vault = { t: 0, T: lerp(0.95, 0.72, smoothstep(1.5, 5, CW.speed)) + far * 0.1, x0: o.x, z0: o.z, y0: CW.y, x1: p.x, z1: p.z, y1: y, hand: new V3(o.x + f.x * hit.t + f.z * 0.24, hit.top + 0.03, o.z + f.z * hit.t - f.x * 0.24), run: CW.speed > 3.4 && hit.top - CW.y < 0.85, rise: Math.max(0.22, hit.top - CW.y - 0.50), sp: Math.max(1.2, CW.speed) };
    if (CW.vault.run) { CW.vault.T = 0.62 + far * 0.08; CW.vault.rise = Math.max(0.3, hit.top - CW.y - 0.16); } leatherSound(); tire(0.07); return true;
  }
  return false;
}
function updateVault(dt, t) {
  const V = CW.vault, B = COW.by, f = fwd(CW.yaw); V.t += dt; const u = clamp(V.t / V.T, 0, 1), s = V.run ? lerp(u, u * u * (3 - 2 * u), 0.3) : smoothstep(0.10, 0.96, u), k = smoothstep(0.02, 0.26, u) * smoothstep(1.0, 0.72, u); // up first, then across
  CW.pos.x = lerp(V.x0, V.x1, s); CW.pos.z = lerp(V.z0, V.z1, s); CW.y = lerp(V.y0, V.y1, smoothstep(0.35, 1, u)) + V.rise * Math.sin(Math.PI * Math.pow(u, 0.72)); CW.grounded = false; CW.vy = 1; CW.yawV = 0; CW.acc.set(0, 0, 0); CW.speed = V.sp; CW.vel.set(f.x * V.sp, 0, f.z * V.sp);
  COW.group.position.set(CW.pos.x, CW.y, CW.pos.z); COW.group.rotation.set(0, CW.yaw, 0); poseFoot(dt, CW.y, t);
  const mix = (b, x, y, z) => b.quaternion.slerp(_q1.setFromEuler(_e1.set(x, y, z, 'XYZ')), k);
  if (V.run) { // at a run over something low: a hurdle step, no hand
    const a = smoothstep(0.25, 0.75, u); mix(B.hips, 0, 0.12, -0.30); mix(B.spine, 0, -0.10, -0.22); mix(B.head, 0, 0, 0.25); mix(B.thighR, 0, 0, lerp(1.75, 0.75, a)); mix(B.shinR, 0, 0, lerp(-0.95, -0.15, a)); mix(B.footR, 0, 0, 0.1);
    mix(B.thighL, lerp(-0.15, -0.95, Math.sin(Math.PI * u)), 0, lerp(-0.35, 1.15, a)); mix(B.shinL, 0, 0, lerp(-1.1, -1.75, Math.sin(Math.PI * u))); mix(B.footL, 0, 0, -0.5); mix(B.uarmL, -0.5, 0, 0.9); mix(B.farmL, 0, 0, 0.9); mix(B.uarmR, 0.4, 0, -0.6); mix(B.farmR, 0, 0, 0.9);
    COW.group.updateMatrixWorld(true); if (u >= 1) endVault(V, 0.9); return;
  }
  mix(B.hips, -0.62, 0.10, -0.12); mix(B.spine, 0.10, 0, -0.22); mix(B.chest, 0.16, 0, -0.18); mix(B.head, 0.22, 0, 0.05);
  mix(B.thighL, -0.42, 0, 1.15); mix(B.shinL, 0, 0, -0.85); mix(B.thighR, -0.55, 0, 0.95); mix(B.shinR, 0, 0, -0.45); mix(B.footL, 0, 0, -0.25); mix(B.footR, 0, 0, -0.25); mix(B.uarmR, -0.75, 0, 0.25); mix(B.farmR, 0, 0, 0.7);
  COW.group.updateMatrixWorld(true);
  const w = smoothstep(0.02, 0.20, u) * smoothstep(0.82, 0.60, u);
  if (w > 0.01) { const h = B.handL.getWorldPosition(new V3()).lerp(_v3.copy(V.hand).add(new V3(0, 0.07, 0)), w), pole = B.uarmL.getWorldPosition(new V3()).add(new V3(-f.x * 0.6 + f.z * 0.3, 0, -f.z * 0.6 - f.x * 0.3)); ik2(B.uarmL, B.farmL, B.handL, h, pole); B.handL.rotation.z += 0.9 * w; fingers('L', lerp(0.3, 0.55, w), undefined, 0.4); }
  if (u >= 1) endVault(V, 1.5);
}
function endVault(V, c) { CW.vault = null; CW.y = V.y1; CW.vy = 0; CW.grounded = true; CW.crouchV = c; for (const F of CW.feet) F.init = false; stepSound(CW.pos, 5); dustPuff(CW.pos.x, CW.y, CW.pos.z, 4, 0.7); }
function footUse(act) { // E on foot: the house first, then whatever lies or is carried; the horse is asked last
  return houseUse(act) || townUse(act) || cartLoad(act) || (nearHorse() && !GAME.carry ? '' : gameUse(act) || cartUse(act) || folkUse(act) || questUse(act));
}
function dismountSide() { // down on the side he looks towards, unless something stands there
  const f = fwd(HS.yaw), c = fwd(CAM.yaw), want = -c.x * f.z + c.z * f.x > 0.35 ? 1 : -1, free = s => { const p = horsePointWorld([SADDLE.mount[0], 0, 0.9 * s], new V3()), q = { x: p.x, z: p.z }; return !collide(q, 0.26, HS.y) && waterDepth(p.x, p.z) < 0.5; }; return free(want) || !free(-want) ? want : -want;
}
function nearHorse() {
  return Math.hypot(CW.pos.x - HS.pos.x, CW.pos.z - HS.pos.z) < 2.3;
}

/* =====================================================================
   Reins: two leather ropes (Verlet) from the bit to the rider's hand or the horn
   ===================================================================== */
function makeRope(nSeg, radius, len) {
  const R = 6, nv = (nSeg + 1) * R, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const idx = [];
  for (let i = 0; i < nSeg; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + (j + 1) % R, c = a + R, d = b + R; idx.push(a, c, b, b, c, d); }
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x2c180c, roughness: 0.55 })); m.frustumCulled = false; m.castShadow = true;
  m.userData = { nSeg, R, radius, len, p: Array.from({ length: nSeg + 1 }, () => new V3()), o: Array.from({ length: nSeg + 1 }, () => new V3()), init: false };
  scene.add(m); return m;
}
function updateRope(m, a, b, len, dt, side) {
  const U = m.userData, { nSeg, R, radius, p, o } = U, seg = Math.max(len, a.distanceTo(b) * 1.005) / nSeg;
  if (!U.init || p[0].distanceTo(a) > 1.5) { for (let i = 0; i <= nSeg; i++) { p[i].lerpVectors(a, b, i / nSeg); p[i].y -= 0.1 * Math.sin(Math.PI * i / nSeg); o[i].copy(p[i]); } U.init = true; }
  const n1 = HORSE.by.neck1.getWorldPosition(new V3()), n2 = HORSE.by.head.getWorldPosition(new V3()), ax = new V3().subVectors(n2, n1), al = ax.lengthSq(), zr = new V3(0, 0, side).applyQuaternion(HORSE.group.quaternion);
  for (let i = 1; i < nSeg; i++) { _v1.subVectors(p[i], o[i]).multiplyScalar(0.94); o[i].copy(p[i]); p[i].add(_v1); p[i].y -= GRAV * dt * dt; }
  for (let it = 0; it < 14; it++) {
    p[0].copy(a); p[nSeg].copy(b);
    for (let i = 0; i < nSeg; i++) { _v1.subVectors(p[i + 1], p[i]); const l = _v1.length() || 1e-6, k = (l - seg) / l; const w0 = i === 0 ? 0 : 0.5, w1 = i + 1 === nSeg ? 0 : 0.5, s = w0 + w1 || 1; p[i].addScaledVector(_v1, k * w0 / s); p[i + 1].addScaledVector(_v1, -k * w1 / s); }
    if (it % 4 === 3) for (let i = 1; i < nSeg; i++) { // lie on the side of the neck, not inside it
      _v1.subVectors(p[i], n1); const u = clamp(_v1.dot(ax) / al, 0, 1); _v2.copy(n1).addScaledVector(ax, u); _v1.subVectors(p[i], _v2); const z = _v1.dot(zr), need = lerp(0.185, 0.10, u), r0 = _v1.length();
      if (r0 < 0.24 && z < need && i / nSeg < 0.92) p[i].addScaledVector(zr, (need - z) * 0.5);
    }
  }
  p[0].copy(a); p[nSeg].copy(b);
  const P = m.geometry.attributes.position.array, N = m.geometry.attributes.normal.array, tg = new V3(), nn = new V3(), bb = new V3();
  for (let i = 0; i <= nSeg; i++) {
    tg.subVectors(p[Math.min(i + 1, nSeg)], p[Math.max(i - 1, 0)]).normalize();
    nn.crossVectors(tg, AY); if (nn.lengthSq() < 1e-6) nn.set(1, 0, 0); nn.normalize(); bb.crossVectors(tg, nn);
    for (let j = 0; j < R; j++) {
      const an = j / R * TAU, cx = Math.cos(an), sx = Math.sin(an), k = (i * R + j) * 3, ox = nn.x * cx + bb.x * sx, oy = nn.y * cx + bb.y * sx, oz = nn.z * cx + bb.z * sx;
      P[k] = p[i].x + ox * radius; P[k + 1] = p[i].y + oy * radius * 1.8; P[k + 2] = p[i].z + oz * radius; N[k] = ox; N[k + 1] = oy; N[k + 2] = oz;
    }
  }
  m.geometry.attributes.position.needsUpdate = true; m.geometry.attributes.normal.needsUpdate = true;
}
const REINS = [];
function updateReins(dt) {
  const hp = HORSE.worldPos.head, held = CW.mode === 'ride';                                     // getting on or off he keeps them in the hand that holds the horn
  const end = held ? COW.by.handL.localToWorld(new V3(0.012, -0.085, 0.012)) : spineToWorld([SADDLE.horn[0] - 0.02, SADDLE.horn[1] - 0.035, 0], new V3());
  for (let k = 0; k < 2; k++) {
    const s = k ? 1 : -1, bit = SADDLE.bit(s), a = HORSE.by.head.localToWorld(new V3(bit[0] - hp[0], bit[1] - hp[1], bit[2] - hp[2]));
    const e2 = end.clone().addScaledVector(_v1.set(0, 0, s * 0.012).applyQuaternion(HORSE.group.quaternion), 1);
    updateRope(REINS[k], a, e2, held ? 1.12 : 1.32, Math.min(dt, 1 / 30), s);
  }
}
