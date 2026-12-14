/* =====================================================================
   Getting on and off the horse, the way a western rider does it.
   Up:   he stands at the horse's shoulder facing its tail, near hand on the horn with the reins, far hand turns the stirrup;
         near boot in; far hand to the cantle; a bounce off the far foot; stands up over the saddle; far leg back and over the
         croup while that hand moves to the swell; sits down softly and finds the other stirrup.
   Down: far boot out, leg back over the croup, hand to the cantle, belly against the saddle, near boot out, slides down on bent knees.
   Key poses sit in saddle space [x forward, y up, o outwards on the side he mounts from], so both sides share one set of keys.
   ===================================================================== */
const DEG = Math.PI / 180;
function track(K, t, out) { // smooth curve through the keys [time, ...values]; never overshoots, and holds still between equal keys
  const n = K.length, m = K[0].length - 1; let i = 0; while (i < n - 2 && t > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], h = b[0] - a[0], u = clamp((t - a[0]) / h, 0, 1), p = K[i - 1], q = K[i + 2];
  for (let c = 1; c <= m; c++) {
    const d = (b[c] - a[c]) / h, e = p ? (a[c] - p[c]) / (a[0] - p[0]) : 0, g = q ? (q[c] - b[c]) / (q[0] - b[0]) : 0;
    const ma = e * d > 0 ? 2 * e * d / (e + d) : 0, mb = d * g > 0 ? 2 * d * g / (d + g) : 0;
    out[c - 1] = a[c] + (b[c] - a[c]) * u * u * (3 - 2 * u) + h * (ma * u * (1 - u) * (1 - u) - mb * u * u * (1 - u));
  }
  return out;
}
const ONE = [0], track1 = (K, t) => track(K, t, ONE)[0];
// a grip: [time, wrist x y o, fingers point along x y o, thumb points along x y o, fist]
const GRIP = {
  horn: [0.268, 1.750, 0.086, 0.30, -0.22, -0.93, -0.95, 0, -0.3, 0.74],
  cantle: [-0.150, 1.728, 0.140, -0.12, -0.30, -0.95, 1, 0, -0.1, 0.52],
  swell: [0.165, 1.715, 0.030, 0.86, -0.42, -0.28, 0.2, 0.1, 1, 0.42],
  iron: [0.060, 1.085, 0.440, 0.10, -0.42, -0.90, 0.4, 0.9, -0.1, 0.66],
};
const MOUNT = {
  T: 3.0, rate: 1.14, spot: [0.35, 0.70], psi: 128,
  face: s => [[0, s.psi], [0.40, 128], [0.75, 112], [1.04, 97], [1.36, 90], [1.78, 84], [2.02, 54], [2.24, 20], [2.48, 3], [3, 0]],
  hip: s => [[0, ...s.hip], [0.32, 0.33, 0.935, 0.72], [0.66, 0.29, 0.945, 0.74], [0.84, 0.25, 0.900, 0.73], [0.97, 0.21, 0.985, 0.71], [1.14, 0.17, 0.915, 0.72], [1.22, 0.165, 0.908, 0.715], [1.42, 0.14, 1.13, 0.61], [1.62, 0.10, 1.52, 0.49], [1.80, 0.075, 1.75, 0.38], [1.95, 0.055, 1.812, 0.30], [2.12, 0.045, 1.835, 0.17], [2.28, 0.045, 1.80, 0.055], [2.48, 0.055, 1.712, 0], [2.58, 0.060, 1.690, 0], [2.78, 0.060, 1.706, 0]],
  near: s => [[0, ...s.near], [0.24, ...s.near], [0.40, 0.30, 0.46, 0.52], [0.53, 0.20, 0.84, 0.43], [0.64, 0.175, 1.03, 0.445], [0.78, 0.17, 1.005, 0.44]],
  far: s => [[0, ...s.far], [0.86, ...s.far], [0.98, (s.far[0] + 0.10) / 2, s.far[1] + 0.085, (s.far[2] + 0.76) / 2], [1.10, 0.10, 0.10, 0.76], [1.26, 0.10, 0.10, 0.76], [1.37, 0.095, 0.19, 0.75], [1.52, 0.05, 0.50, 0.68], [1.70, -0.03, 0.88, 0.56], [1.84, -0.18, 1.13, 0.49], [1.98, -0.50, 1.50, 0.42], [2.10, -0.76, 1.84, 0.22], [2.19, -0.80, 1.97, -0.02], [2.30, -0.66, 1.84, -0.30], [2.44, -0.28, 1.36, -0.47], [2.60, -0.03, 1.06, -0.43], [2.72, 0.02, 0.995, -0.375], [2.86, 0.085, 1.005, -0.352]],
  farRise: [1.75, 2.50], sole: [[0, 1], [1.30, 1], [1.46, 0], [2.50, 0], [2.74, 1]], heel: [[0, 0], [0.86, 0], [0.98, -0.45], [1.10, -0.05], [1.26, -0.12], [1.40, -0.85], [2.5, 0], [2.8, 0.16]],
  nearIn: [0.62, 0.78], nearOut: null, nearFace: s => [[0, s.psi], [0.40, 124], [0.78, 118], [1.36, 102], [1.80, 86], [2.10, 48], [2.40, 8], [2.80, -12.6]], farFace: s => [[0, s.psi + 6], [0.86, s.psi + 6], [1.06, 92], [2.4, 40], [2.7, 12.6]],
  nearKnee: s => [[0, Math.cos(s.psi * DEG), 0.2, -Math.sin(s.psi * DEG)], [0.36, 0.35, 0.8, -0.1], [0.62, 0.95, 0.55, 0.15], [1.25, 1, 0.5, 0.30], [1.62, 0.9, 0.35, 0.25], [1.85, 0.9, 0.1, 0.2], [2.2, 0.9, 0.1, 0.5], [3, 0.8, 0.2, 0.55]],
  farKnee: s => [[0, Math.cos(s.psi * DEG), 0, -Math.sin(s.psi * DEG)], [1.10, -0.1, 0.1, -1], [1.60, 0.2, 0, -1], [1.90, 0.3, -0.9, -0.4], [2.10, 0.4, -0.7, -0.7], [2.30, 0.75, 0, -0.9], [2.60, 0.9, 0.2, -0.6]],
  pelvis: [[0, 0], [0.32, 0.18], [0.70, 0.15], [0.97, 0.16], [1.20, 0.30], [1.50, 0.24], [1.80, 0.42], [2.10, 0.66], [2.30, 0.52], [2.50, 0.26], [2.70, 0.10], [3, 0.06]],
  spine: [[0, 0], [0.35, 0.24], [0.72, 0.20], [0.97, 0.12], [1.20, 0.18], [1.60, 0.22], [1.86, 0.30], [2.10, 0.26], [2.36, 0.22], [2.58, 0.24], [2.78, 0.08], [3, 0.03]],
  look: [[0, 0, 0], [0.30, 0, -0.30], [0.74, 0, -0.26], [1.04, 0.10, 0.22], [1.36, 0.15, 0.30], [1.80, 0.60, 0.22], [2.10, 0.45, 0.50], [2.45, 0.05, 0.28], [2.70, 0, 0.05]],
  handNear: [[0.04, 0.34, 'horn'], [2.60, 2.92, null]],
  handFar: [[0.16, 0.42, 'iron'], [0.76, 1.00, 'cantle'], [1.86, 2.08, 'swell'], [2.52, 2.84, null]],
  ride: [1.5, 2.6], start: 0.24, end: [2.62, 3.0], up: [1.30, 2.30], foot: [1.30, 1.50],
  iron: s => [[0, 0], [0.34, 0], [0.62, 100], [0.78, 112], [1.36, 102], [1.80, 86], [2.10, 48], [2.40, 12], [2.80, 0]],
  load: [[0, 0], [1.28, 0], [1.50, 0.040], [1.92, 0.046], [2.22, 0.010], [2.46, -0.010], [2.8, 0]],
};
const DISMOUNT = {
  T: 2.4, rate: 1.05, spot: [0.10, 0.86], psi: 76,
  face: () => [[0, 0], [0.34, 8], [0.70, 42], [0.96, 74], [1.20, 88], [1.62, 86], [2.1, 78], [2.4, 76]],
  hip: () => [[0, 0.060, 1.706, 0], [0.28, 0.06, 1.745, 0.015], [0.55, 0.05, 1.825, 0.12], [0.80, 0.05, 1.820, 0.27], [1.02, 0.06, 1.78, 0.37], [1.20, 0.07, 1.75, 0.41], [1.36, 0.08, 1.58, 0.52], [1.50, 0.09, 1.28, 0.65], [1.63, 0.10, 0.99, 0.75], [1.78, 0.10, 0.80, 0.80], [2.08, 0.10, 0.925, 0.85], [2.4, 0.10, 0.935, 0.86]],
  near: s => [[0.98, 0.15, 1.005, 0.44], [1.12, 0.14, 1.00, 0.56], [1.26, 0.14, 0.88, 0.66], [1.42, (0.14 + s.near[0]) / 2, 0.58, 0.72], [1.62, s.near[0], s.near[1] + 0.07, s.near[2]], [1.72, ...s.near]],
  far: s => [[0, 0.085, 1.005, -0.352], [0.13, 0.00, 1.03, -0.42], [0.34, -0.32, 1.36, -0.47], [0.48, -0.66, 1.80, -0.28], [0.58, -0.80, 1.97, 0], [0.70, -0.74, 1.80, 0.26], [0.86, -0.44, 1.40, 0.43], [1.04, -0.12, 1.08, 0.50], [1.22, -0.04, 0.92, 0.58], [1.42, (s.far[0] - 0.04) / 2, 0.58, 0.72], [1.62, s.far[0], s.far[1] + 0.07, s.far[2]], [1.72, ...s.far]],
  farRise: [0.10, 0.95], sole: [[0, 1], [0.16, 0], [1.40, 0], [1.60, 1]], heel: [[0, 0.16], [0.2, 0], [1.40, -0.6], [1.60, -0.42], [1.72, 0]],
  nearIn: null, nearOut: [1.00, 1.16], nearFace: () => [[0, -12.6], [0.40, 0], [0.75, 48], [1.02, 84], [1.62, 80]], farFace: () => [[0, 12.6], [0.5, 40], [1.2, 88], [1.62, 84]],
  nearKnee: () => [[0, 0.8, 0.2, 0.55], [0.6, 0.9, 0.1, 0.5], [0.95, 0.9, 0.1, 0.2], [1.20, 0.6, 0.1, -0.5], [1.5, 0.25, 0.1, -1]],
  farKnee: () => [[0, 0.9, 0.2, -0.6], [0.30, 0.75, 0, -0.9], [0.52, 0.4, -0.7, -0.7], [0.76, 0.3, -0.9, -0.4], [1.04, 0.2, 0, -1], [1.5, 0.15, 0.1, -1]],
  pelvis: [[0, 0.06], [0.30, 0.42], [0.58, 0.66], [0.90, 0.48], [1.16, 0.36], [1.40, 0.16], [1.63, 0.12], [1.78, 0.34], [2.1, 0.05], [2.4, 0]],
  spine: [[0, 0.03], [0.30, 0.22], [0.58, 0.26], [1.0, 0.28], [1.30, 0.20], [1.63, 0.10], [1.78, 0.24], [2.1, 0.04], [2.4, 0]],
  look: [[0, 0, 0.05], [0.4, 0.2, 0.40], [0.75, 0.4, 0.40], [1.05, 0.2, 0.2], [1.30, 0, -0.25], [1.70, 0, -0.10], [2.1, 0, 0.02]],
  handNear: [[0.0, 0.20, 'horn'], [1.46, 1.84, null]],
  handFar: [[0.0, 0.22, 'swell'], [0.62, 0.88, 'cantle'], [1.36, 1.76, null]],
  ride: null, start: 0.16, end: [1.80, 2.4], up: [0.95, 1.60], foot: [1.40, 1.60],
  iron: () => [[0, 0], [0.40, 0], [0.75, 48], [1.02, 84], [1.16, 96], [1.40, -30], [1.66, 18], [1.95, -7], [2.3, 0]],
  load: [[0, 0], [0.30, 0.006], [0.75, 0.044], [1.18, 0.044], [1.36, -0.012], [1.62, 0.006], [1.9, 0]],
};
const toSaddle = w => { const sp = HORSE.worldPos.spine, v = HORSE.by.spine.worldToLocal(_v3.copy(w)), sd = CW.side || -1; return [v.x + sp[0], v.y + sp[1], (v.z + sp[2]) * sd]; };
function startMount() {
  holsterNow(); const h = fwd(HS.yaw); CW.mode = 'mount'; CW.mt = 0; CW.side = -(CW.pos.x - HS.pos.x) * h.z + (CW.pos.z - HS.pos.z) * h.x > 0 ? 1 : -1;
  const a = toSaddle(CW.pos), b = MOUNT.spot, c = [lerp(a[0], b[0], 0.5), Math.max(1.0, a[2], Math.abs(a[0]) > 0.7 ? 1.15 : 0)], len = Math.hypot(a[0] - b[0], a[2] - b[1]);
  CW.mv = { K: MOUNT, go: true, a: [a[0], a[2]], b, c: len < 0.5 ? [(a[0] + b[0]) / 2, Math.max((a[2] + b[1]) / 2, 0.7)] : c, T: 0.22 + len / 1.75, t: 0 };
  HL_.lookT.yaw = -CW.side * 0.55; HL_.lookT.pitch = 0.02; HL_.lookTimer = 1.5;                  // the horse glances round at him
}
function startDismount() { holsterNow(); CW.mode = 'dismount'; CW.mt = 0; CW.side = dismountSide(); beginMove(DISMOUNT); }
/* Freeze the pose he is in and lay the keys from there: planted boots stay exactly where they stand. */
function beginMove(K) {
  const B = COW.by, sd = CW.side, up = K === MOUNT, n = sd < 0 ? 'L' : 'R', f = sd < 0 ? 'R' : 'L', s = { psi: K.psi };
  COW.group.updateMatrixWorld(true);
  if (up) { s.psi = wrapA(CW.yaw - HS.yaw) * sd / DEG; if (s.psi < -20) s.psi += 360; s.hip = toSaddle(B.hips.getWorldPosition(new V3()).add(_v1.set(0, -0.03, 0))); s.near = toSaddle(B['foot' + n].getWorldPosition(new V3())); s.far = toSaddle(B['foot' + f].getWorldPosition(new V3())); }
  else { // where he will stand, and with it where the boots come down
    const p = horsePointWorld([K.spot[0], 0, K.spot[1] * sd], new V3()), yaw = HS.yaw + sd * K.psi * DEG, d = fwd(yaw); s.p = p; s.yaw = yaw; p.y = groundAt(p.x, p.z, HS.y + 0.5);
    const at = k => { const q = new V3(p.x - d.z * 0.112 * k + d.x * 0.02, 0, p.z + d.x * 0.112 * k + d.z * 0.02); q.y = groundAt(q.x, q.z, p.y) + 0.09; return q; };
    s.plant = [at(-1), at(1)]; s.near = toSaddle(s.plant[sd < 0 ? 0 : 1]); s.far = toSaddle(s.plant[sd < 0 ? 1 : 0]);
  }
  const k = {}; for (const i of ['face', 'hip', 'near', 'far', 'nearFace', 'farFace', 'nearKnee', 'farKnee', 'iron']) k[i] = K[i](s);
  CW.mv = { K, k, s, t: 0, n, f, over: BAG.cargo.length ? 1 : 0, A: snapPose(COW.bones), ga: toSaddle(COW.group.position), qa: HORSE.by.spine.getWorldQuaternion(new Q4()).invert().multiply(COW.group.quaternion) };
}
const ramp = (r, t) => r ? smoothstep(r[0], r[1], t) : 0;
function updateMount(dt, t) {
  const up = CW.mode === 'mount', sd = CW.side || -1; let M = CW.mv; CW.mt += dt; CW.acc.set(0, 0, 0); INPUT.use = INPUT.jump = false;
  if (M.go) { // walks round to the stirrup and turns to face the horse's flank
    M.t += dt; const u = Math.min(1, M.t / M.T), e = 1 - Math.pow(1 - u, 1.6), w0 = (1 - e) * (1 - e), w1 = 2 * e * (1 - e), w2 = e * e, p = horsePointWorld([w0 * M.a[0] + w1 * M.c[0] + w2 * M.b[0], 0, (w0 * M.a[1] + w1 * M.c[1] + w2 * M.b[1]) * sd], new V3());
    const dx = p.x - CW.pos.x, dz = p.z - CW.pos.z, v = Math.hypot(dx, dz) / dt, left = (1 - e) * Math.hypot(M.a[0] - M.b[0], M.a[1] - M.b[1]), goal = HS.yaw + sd * MOUNT.psi * DEG, d = angDiff(left > 0.5 ? Math.atan2(-dz, dx) : goal, CW.yaw);
    const tr = clamp(d * 7, -5.5, 5.5); CW.yawV += (tr - CW.yawV) * damp(16, dt); CW.yaw += CW.yawV * dt; CW.vel.set(dx / dt, 0, dz / dt); if (v > 3.4) CW.vel.multiplyScalar(3.4 / v); CW.speed += (Math.min(3.4, v) - CW.speed) * damp(11, dt); CW.pos.x = p.x; CW.pos.z = p.z; CW.y = heightAt(p.x, p.z); CW.grounded = true; CW.vy = 0;
    COW.group.position.set(CW.pos.x, CW.y, CW.pos.z); COW.group.rotation.set(0, CW.yaw, 0); poseFoot(dt, CW.y, t);
    if (u >= 1 && (Math.abs(angDiff(goal, CW.yaw)) < 0.12 && CW.speed < 0.2 && CW.feet.every(F => F.down) || M.t > M.T + 0.9)) beginMove(MOUNT);
    return;
  }
  const { K, k, s, n, f } = M, B = COW.by, was = M.t, T = M.t = Math.min(K.T, M.t + dt * K.rate), hit = a => was < a && T >= a, o3 = [0, 0, 0];
  const at = (v, dy = 0) => spineToWorld([v[0], v[1] + dy, v[2] * sd], new V3()), dir = v => new V3(v[0], v[1], v[2] * sd).applyQuaternion(qs).normalize(), qs = HORSE.by.spine.getWorldQuaternion(new Q4()), yawQ = a => new Q4().setFromAxisAngle(AY, HS.yaw + sd * a * DEG);
  CW.speed = 0; CW.vel.set(0, 0, 0); CW.yawV = 0; CW.vy = 0; CW.grounded = true;
  // the pose he arrives in: live, so that he flows straight into riding or standing
  let P1, p1, q1; const fin = ramp(K.end, T), grounded = up ? 1 - ramp(K.foot, T) : ramp(K.foot, T);
  if (up) { placeOnSaddle(); poseRide(dt, t); }
  else if (T > 1.2) {
    CW.pos.copy(s.p); CW.y = s.p.y; CW.yaw = s.yaw; if (was <= 1.2) CW.feet.forEach((F, i) => { F.plant.copy(s.plant[i]).y -= 0.09; F.foot.copy(F.plant); F.from.copy(F.plant); F.yaw = s.yaw; F.init = F.down = true; });
    COW.group.position.set(s.p.x, s.p.y, s.p.z); COW.group.rotation.set(0, s.yaw, 0); poseFoot(dt, s.p.y, t);
  } else { placeOnSaddle(); poseRide(dt, t); }
  P1 = snapPose(COW.bones); p1 = COW.group.position.clone(); q1 = COW.group.quaternion.clone();
  // trunk: pelvis on its path, turned and tipped; the spine folds over the saddle
  const ws = up ? ramp(K.up, T) : 1 - ramp(K.up, T), base = up ? ramp(K.ride, T) : smoothstep(1.3, 1.8, T), psi = track1(k.face, T), over = M.over * Math.pow(Math.sin(Math.PI * ramp(K.farRise, T)), 0.7), pel = track1(K.pelvis, T) + 0.20 * over, // a higher, wider swing when game is tied behind the saddle
    sp = track1(K.spine, T), [ly, lp] = track(K.look, T, [0, 0]);
  blendPose(COW.bones, M.A, P1, base); for (const b of [B.hips, B.spine, B.chest, B.neck, B.head]) { b.quaternion.identity(); b.position.copy(b.userData.rest); }
  const turn = yawQ(0).slerp(qs, ws), q = turn.clone().multiply(_q1.setFromAxisAngle(AY, sd * psi * DEG)).multiply(_q1.setFromAxisAngle(AZ, -pel)), hip = at(track(k.hip, T, o3), 0.03 * over);
  const flat = v => { const w = at([v[0], 0, v[2]]); return (heightAt(w.x, w.z) - w.y) * grounded; }; if (grounded > 0) hip.y += flat(o3);
  const twist = up ? 0.14 * smoothstep(1.7, 2.0, T) * (1 - smoothstep(2.2, 2.5, T)) : 0.14 * smoothstep(0.3, 0.6, T) * (1 - smoothstep(0.8, 1.1, T));
  B.spine.rotation.set(0, sd * -twist, -sp * 0.55); B.chest.rotation.set(0, sd * -twist, -sp * 0.45); B.neck.rotation.set(0, -sd * ly * 0.4, lp * 0.45 + (pel + sp) * 0.30); B.head.rotation.set(0, -sd * ly * 0.6, lp * 0.55 + (pel + sp) * 0.28);
  COW.group.quaternion.copy(q); COW.group.position.copy(hip).sub(_v2.set(0, 0.94, 0).applyQuaternion(q)); COW.group.updateMatrixWorld(true);
  // legs
  const leg = (S, foot, knee, yaw, pitch, sole, loose) => {
    const a = B['thigh' + S].getWorldPosition(new V3()); ik2(B['thigh' + S], B['shin' + S], B['foot' + S], foot, a.add(dir(knee))); B['foot' + S].rotation.set(0, 0, loose);
    if (sole > 0) { B['foot' + S].updateMatrixWorld(true); const g = turn.clone().multiply(_q1.setFromAxisAngle(AY, sd * yaw * DEG)).multiply(_q2.setFromAxisAngle(AZ, pitch)); B['foot' + S].getWorldQuaternion(_hq); setWorldQuat(B['foot' + S], _hq.slerp(g, sole)); }
  };
  { // near boot: on the ground, lifted over the tread from outside, in to the ball of the foot; deeper as he sits
    const st = SADDLE.stirrup(1), y = track1(k.nearFace, T), inn = (K.nearIn ? ramp(K.nearIn, T) : 1) * (1 - ramp(K.nearOut, T)), back = up ? lerp(0.095, 0.035, smoothstep(2.1, 2.7, T)) : lerp(0.035, 0.095, smoothstep(0.1, 0.5, T)), c = Math.cos(y * DEG), z = Math.sin(y * DEG);
    const v = track(k.near, T, [0, 0, 0]), w = at([st[0] - c * back, st[1] + 0.085, st[2] + z * back]), g = at(v); g.y += flat(v); g.lerp(w, inn);
    const free = 1 - inn, step = up ? Math.sin(Math.PI * smoothstep(0.24, 0.66, T)) : 0, stand = up ? smoothstep(1.4, 1.8, T) * (1 - smoothstep(2.0, 2.4, T)) : smoothstep(0.4, 0.8, T) * (1 - smoothstep(1.0, 1.2, T));
    const pitch = inn * (lerp(0.16, -0.10, stand) - (up ? 0.16 * (1 - smoothstep(2.2, 2.7, T)) * (1 - stand) : 0)) + free * (up ? 0.22 * step : track1(K.heel, T));
    leg(n, g, track(k.nearKnee, T, [0, 0, 0]), y, pitch, up ? 1 : Math.max(inn, smoothstep(1.40, 1.60, T)), -0.5);
  }
  { // far leg: the springboard, then the one that travels
    const v = track(k.far, T, [0, 0, 0]); v[2] += Math.sign(v[2]) * 0.17 * over * smoothstep(0.08, 0.32, Math.abs(v[2])); const g = at(v, 0.32 * over); g.y += flat(v);
    leg(f, g, track(k.farKnee, T, [0, 0, 0]), track1(k.farFace, T), track1(K.heel, T), track1(K.sole, T), -0.5);
  }
  // hands: both always carry something until he is down
  for (const [S, list] of [[n, K.handNear], [f, K.handFar]]) {
    const H = B['hand' + S], p0 = H.getWorldPosition(new V3()), h0 = H.getWorldQuaternion(new Q4()), side = S === 'L' ? -1 : 1, pos = p0.clone(), qt = h0.clone(); let w = 0, fist = 0.3;
    for (const [a, b, g] of list) {
      const e = smoothstep(a, b, T); if (e <= 0) continue; const arc = Math.sin(Math.PI * e);
      if (g) { const G = GRIP[g], tp = at(G), d = dir(G.slice(3, 6)), th = dir(G.slice(6, 9)), tq = handQuat(d, th, new Q4()); pos.lerp(tp, e).addScaledVector(dir([0, 0.75, 0.55]), arc * (w > 0.5 ? 0.10 : 0.05)); qt.slerp(tq, e); w = Math.max(w, e); fist = lerp(fist, G[9], e); if (arc > 0) fist = lerp(fist, 0.18, arc * 0.7); }
      else { pos.lerp(p0, e).addScaledVector(dir([0, 0.2, 0.8]), arc * 0.06); qt.slerp(h0, e); w = 1 - e; fist = lerp(fist, 0.3, e); }
    }
    if (w <= 0) continue;
    const sh = B['uarm' + S].getWorldPosition(new V3()), far = pos.distanceTo(sh) - 0.525; if (far > 0) { const cl = B['clav' + S].getWorldPosition(new V3()); aimBone(B['clav' + S], cl, sh, sh.clone().addScaledVector(new V3().subVectors(pos, sh).normalize(), Math.min(0.085, far * 1.15) * w)); B['uarm' + S].getWorldPosition(sh); }
    const body = new V3(-0.45, -0.75, side * 0.55).applyQuaternion(COW.group.quaternion); ik2(B['uarm' + S], B['farm' + S], H, pos, sh.clone().add(body)); setWorldQuat(H, qt); fingers(S, fist, undefined, 0.55);
    if (M.dbg) M.dbg[S] = H.getWorldPosition(new V3()).distanceTo(pos);
  }
  // in from the pose he started in, out into the live one
  const st = smoothstep(0, K.start, T); if (st < 1) { const A1 = snapPose(COW.bones), gp = COW.group.position.clone(), gq = COW.group.quaternion.clone(); blendPose(COW.bones, M.A, A1, st); COW.group.position.copy(at(M.ga)).lerp(gp, st); COW.group.quaternion.copy(qs).multiply(M.qa).slerp(gq, st); }
  if (fin > 0) { const A1 = snapPose(COW.bones); blendPose(COW.bones, A1, P1, fin); COW.group.position.lerp(p1, fin); COW.group.quaternion.slerp(q1, fin); }
  COW.group.updateMatrixWorld(true);
  const hp = B.hips.getWorldPosition(_v1); CW.pos.set(hp.x, CW.pos.y, hp.z); CW.y = up ? heightAt(hp.x, hp.z) : CW.y; CW.yaw = up ? HS.yaw + sd * psi * DEG : CW.yaw;
  // the horse and the saddle feel it
  HORSE.stirrups[sd < 0 ? 0 : 1].rotation.y = Math.PI / 2 + sd * track1(k.iron, T) * DEG; HS.tugT = sd * track1(K.load, T);
  if (up) { if (hit(0.74) || hit(1.40)) leatherSound(); if (hit(1.10)) stepSound(CW.pos, 2); if (hit(1.36)) { stepSound(CW.pos, 3.5); dustPuff(CW.pos.x, CW.y, CW.pos.z, 2, 0.5); } if (hit(2.50)) { leatherSound(); HS.sagV = -0.16; HL_.lookT.yaw = 0; } }
  else { if (hit(0.10) || hit(1.20)) leatherSound(); if (hit(1.62)) { stepSound(s.p, 4.5); dustPuff(s.p.x, s.p.y, s.p.z, 3, 0.6); } if (hit(1.22)) HS.sagV = 0.10; }
  if (T >= K.T) {
    HORSE.stirrups[sd < 0 ? 0 : 1].rotation.y = Math.PI / 2; HS.tugT = 0; CW.mv = null;
    if (up) { CW.mode = 'ride'; for (const F of CW.feet) F.init = false; } else { CW.mode = 'foot'; CW.pos.copy(s.p); CW.y = s.p.y; CW.yaw = s.yaw; }
  }
}
