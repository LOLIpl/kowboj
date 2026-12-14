
/* =====================================================================
   Bodies touching things: steel plates swing away from a shoulder, cans and
   bottles get kicked or ridden over, light furniture slides and topples.
   Everything pushes back on the one who walked into it.
   ===================================================================== */
const _t1 = new V3(), _t2 = new V3(), _t3 = new V3();
function platePos(P, out) { return out.copy(P.o).addScaledVector(P.n, P.L * Math.sin(P.a)).addScaledVector(AY, -P.L * Math.cos(P.a)); }
function plateNormal(P, out) { const s = Math.sin(P.tw), c = Math.cos(P.tw); return out.set(P.n.x * c + P.n.z * s, 0, P.n.z * c - P.n.x * s).multiplyScalar(Math.cos(P.a)).addScaledVector(AY, Math.sin(P.a)).normalize(); }
/* a bullet: momentum over the moment of inertia about the hook, always away from the shooter; off-centre hits also twist the plate */
function hitPlate(P, p, d, J = 11) {
  plateNormal(P, _t1); const into = d.dot(_t1), I = P.m * (P.L * P.L + P.r * P.r * 0.25); platePos(P, _t2);
  const lat = (p.x - _t2.x) * P.n.z - (p.z - _t2.z) * P.n.x, arm = P.o.y - p.y;
  P.w = clamp(P.w + J * into * Math.max(0.2, arm) / I, -7, 7); P.tv += J * into * lat / (P.m * P.r * P.r * 0.25 + 0.02) * 0.25; P.still = 0;
}
/* somebody (an upright capsule) against one plate; returns true while they touch */
function bodyPlate(P, who, px, pz, y0, y1, R, vel, mass) {
  const n = P.n, tx = n.z, tz = -n.x, rx = px - P.o.x, rz = pz - P.o.z, lat = rx * tx + rz * tz, dn = rx * n.x + rz * n.z, S = P.touch[who] || (P.touch[who] = { side: 0, over: false });
  if (Math.abs(lat) > P.r + R || Math.abs(dn) > P.L + R + 0.3) { S.side = 0; S.over = false; return false; }
  const vn = vel.x * n.x + vel.z * n.z;
  if (S.over) { if (Math.abs(dn) < P.L * 0.75) { P.a = S.side * Math.max(1.18, P.a * S.side); P.w = S.side * Math.max(0, P.w * S.side); return true; } S.over = false; S.side = 0; return false; }   // it rides over his hat and drops behind him
  platePos(P, _t1); const half = R * Math.sqrt(Math.max(0, 1 - Math.max(0, (Math.abs(lat) - P.r) / R) ** 2)) + 0.012, pn = P.L * Math.sin(P.a), rel = pn - dn, ve = P.r * Math.cos(P.a);
  if (_t1.y - ve > y1 || _t1.y + ve < y0) { S.side = 0; return false; }
  if (!S.side) S.side = Math.abs(rel) > 0.03 ? Math.sign(rel) : Math.sign(vn) || 1;
  const pen = half - rel * S.side; if (pen <= 0) { S.side = Math.sign(rel) || S.side; return false; }
  const want = dn + S.side * half; if (Math.abs(want) > P.L * 0.90 && Math.sign(want) === S.side) { S.over = true; return true; }
  const c = Math.max(0.3, Math.cos(P.a)), hit = (vn - P.w * P.L * c) * S.side;
  P.a = Math.asin(clamp(want / P.L, -0.95, 0.95)); P.still = 0;
  if (hit > 0) {
    P.w = clamp(P.w + S.side * hit * 1.12 / (P.L * c), -6, 6); P.tv += S.side * lat / P.r * hit * 3;
    const k = hit * P.m / (P.m + mass); vel.x -= n.x * S.side * k; vel.z -= n.z * S.side * k;
    if (hit > 0.45) { clankSound(_t1, Math.min(1.4, hit * 0.45)); if (hit > 1.4) gongSound(_t1, P.r, Math.min(0.7, hit * 0.12)); if (who === 'cow') { CW.flV -= S.side * Math.sign(n.x * fwd(CW.yaw).x + n.z * fwd(CW.yaw).z || 1) * hit * 1.1; } }
  }
  const lean = P.m * GRAV * Math.sin(P.a) * c / mass * GAME.h * 1.6; vel.x -= n.x * lean; vel.z -= n.z * lean;      // the weight of the lifted plate pushes back
  if (who === 'cow') touchWith(_t2.copy(_t1).addScaledVector(n, -S.side * 0.02));
  return true;
}
function touchWith(p) { // he puts a hand on what he is pushing
  const f = fwd(CW.yaw), dx = p.x - CW.pos.x, dz = p.z - CW.pos.z; if (dx * f.x + dz * f.z < 0.02) return; const r = -dx * f.z + dz * f.x;
  CW.hand.side = r > 0.04 && !GUN.inHand ? 1 : -1; CW.hand.p.copy(p); CW.hand.on = 0.12;
}
function updatePlates(dt) {
  const n = 2, h = dt / n;
  for (const P of PLATES) {
    for (let i = 0; i < n; i++) {
      P.w += (-GRAV / P.L * Math.sin(P.a) - P.w * 0.30 - Math.sign(P.w) * Math.min(Math.abs(P.w) * 3, 0.05)) * h; P.a += P.w * h; if (Math.abs(P.a) > 1.75) { P.a = Math.sign(P.a) * 1.75; P.w *= -0.3; }
      P.tv += (-P.tw * 34 - P.tv * 1.1) * h; P.tw = clamp(P.tw + P.tv * h, -0.9, 0.9);
    }
    P.g.rotation.set(0, P.tw, -P.a);
  }
}

/* ---------------- light things that slide, spin and fall over: chairs, buckets, small crates ---------------- */
const MOVERS = [];
function addMover(g, x, y, z, yaw, o) { // o: r radius, h height, m mass, half: half depth when lying, mat
  g.rotation.order = 'YXZ'; const M = { g, p: new V3(x, y, z), v: new V3(), yaw, w: 0, tilt: 0, tv: 0, dir: 0, sleep: 1, home: [x, y, z, yaw], mat: 'wood', ...o }; scene.add(g); placeMover(M); MOVERS.push(M); return M;
}
const _mq = new Q4();
function placeMover(M) {
  const s = Math.sin(M.tilt), q = M.g.quaternion; q.setFromAxisAngle(AY, M.yaw);
  if (M.tilt > 1e-3) q.premultiply(_mq.setFromAxisAngle(_t3.set(Math.sin(M.dir), 0, Math.cos(M.dir)), -M.tilt));     // falls towards (cos dir, -sin dir)
  M.g.position.copy(M.p); M.g.position.y += M.half * Math.abs(s);
}
function shoveMover(M, nx, nz, v, high) { // pushed along (nx, nz) at v m/s; high pushes and hard ones topple it
  const vn = M.v.x * nx + M.v.z * nz; if (v > vn) { M.v.x += nx * (v - vn); M.v.z += nz * (v - vn); } M.sleep = 0;
  if (M.tilt < 0.02 && M.tip !== 0 && v * high > 1.9) { M.dir = Math.atan2(-nz, nx); M.tilt = 0.03; M.tv = Math.min(5, v * high * 1.15); thudSound(M.p, 1); }
  M.w += (Math.random() - 0.5) * v * 1.4;
}
const MT = { x: 0, z: 0 };
function updateMovers(dt) {
  for (const M of MOVERS) {
    const near = Math.hypot(M.p.x - CW.pos.x, M.p.z - CW.pos.z); if (near > 60) continue;
    if (CW.mode === 'foot' && near < M.r + 0.24 && near > 1e-4 && CW.y < M.p.y + (M.tilt > 1 ? M.half * 2 : M.h) && CW.y > M.p.y - 1.2 && !CW.vault) {
      const nx = (M.p.x - CW.pos.x) / near, nz = (M.p.z - CW.pos.z) / near, ov = M.r + 0.24 - near, vn = CW.vel.x * nx + CW.vel.z * nz;
      M.p.x += nx * ov * 0.85; M.p.z += nz * ov * 0.85; CW.pos.x -= nx * ov * 0.15; CW.pos.z -= nz * ov * 0.15;
      if (vn > 0.1) { if (M.sleep > 0.3) thudSound(M.p, 1, 0.35); const k = M.m / (M.m + 80); CW.vel.x -= nx * vn * k; CW.vel.z -= nz * vn * k; shoveMover(M, nx, nz, vn, clamp(M.h, 0.3, 0.9)); }
    }
    for (const [o, r] of [[0.75, 0.40], [0, 0.42], [-0.7, 0.42]]) { const f = fwd(HS.yaw), hx = HS.pos.x + f.x * o, hz = HS.pos.z + f.z * o, dx = M.p.x - hx, dz = M.p.z - hz, d = Math.hypot(dx, dz); if (d < r + M.r && d > 1e-4) { M.p.x += dx / d * (r + M.r - d); M.p.z += dz / d * (r + M.r - d); shoveMover(M, dx / d, dz / d, Math.max(0.3, (HS.vel.x * dx + HS.vel.z * dz) / d) * 1.15, 1); } }
    if (M.sleep > 0.5) continue;
    const g = groundAt(M.p.x, M.p.z, M.p.y + 0.2), air = M.p.y > g + 0.01, sp = Math.hypot(M.v.x, M.v.z);
    if (air) M.v.y -= GRAV * dt; else if (sp > 0) { const f = Math.max(0, sp - (M.tilt > 1 ? 3.2 : 4.6) * dt) / sp; M.v.x *= f; M.v.z *= f; }
    M.p.addScaledVector(M.v, dt); if (M.p.y < g) { if (M.v.y < -1.5) thudSound(M.p, 1); M.p.y = g; M.v.y = 0; } if (!air && g < M.p.y) M.p.y = g;
    M.yaw += M.w * dt; M.w *= Math.exp(-(air ? 0.3 : 5) * dt);
    if (M.tilt > 0) { // an inverted pendulum until it lies on the ground
      const crit = Math.atan2(M.half, M.h * 0.5); if (M.tilt < 1.5) { M.tv += GRAV / (M.h * 0.75) * Math.sin(M.tilt - crit) * 1.5 * dt; M.tilt += M.tv * dt; if (M.tilt <= 0) { M.tilt = 0; M.tv = 0; thudSound(M.p, 1, 0.5); } if (M.tilt >= 1.5) { M.tilt = 1.5; thudSound(M.p, 1, 0.9); dustPuff(M.p.x, M.p.y, M.p.z, 3, 0.5); } }
    }
    const x0 = MT.x = M.p.x, z0 = MT.z = M.p.z; if (collide(MT, M.r * 0.9, M.p.y, 0.5)) { const ex = MT.x - x0, ez = MT.z - z0, l = Math.hypot(ex, ez) || 1, into = (M.v.x * ex + M.v.z * ez) / l; M.p.x = MT.x; M.p.z = MT.z; if (into < 0) { M.v.x -= ex / l * into * 1.3; M.v.z -= ez / l * into * 1.3; } }
    for (const N of MOVERS) if (N !== M) { const dx = N.p.x - M.p.x, dz = N.p.z - M.p.z, d = Math.hypot(dx, dz), m = M.r + N.r; if (d < m && d > 1e-4 && Math.abs(N.p.y - M.p.y) < 0.6) { const o = (m - d) / 2; N.p.x += dx / d * o; N.p.z += dz / d * o; M.p.x -= dx / d * o; M.p.z -= dz / d * o; const v = (M.v.x * dx + M.v.z * dz) / d; if (v > 0.2) { shoveMover(N, dx / d, dz / d, v * 0.6, 0.5); M.v.x *= 0.6; M.v.z *= 0.6; } } }
    const busy = sp > 0.02 || Math.abs(M.w) > 0.02 || air || (M.tilt > 0 && M.tilt < 1.5); M.sleep = busy ? 0 : M.sleep + dt; placeMover(M);
  }
}

/* ---------------- cans, bottles and spent cases underfoot ---------------- */
function kick(b, nx, nz, ov, v, up) {
  b.p.x += nx * ov; b.p.z += nz * ov; const bn = b.v.x * nx + b.v.z * nz, add = v * 1.2 - bn; if (b.still > 0.2 && v > 0.15) b.type === 'can' ? clankSound(b.p, clamp(v * 0.25, 0.12, 0.8)) : tinkSound(b.p);
  if (add > 0) { b.v.x += nx * add; b.v.z += nz * add; b.v.y += up * add; b.w.x += nz * add * 9; b.w.z -= nx * add * 9; b.w.y += rnd(add * 3); }
  b.still = 0; b.gone = 0; b.hits = Math.max(1, b.hits);
}
function kickBodies() {
  const foot = CW.mode === 'foot', hf = fwd(HS.yaw);
  for (const b of BODIES) {
    if (b.dead > 0) continue; const dx = b.p.x - CW.pos.x, dz = b.p.z - CW.pos.z, d = Math.hypot(dx, dz);
    if (foot && d < 0.6) {
      const y = b.p.y - CW.y;
      if (y > 0.32 && y < 1.75) { const m = 0.17 + b.r; if (d < m && d > 1e-4) kick(b, dx / d, dz / d, m - d, Math.max(0.35, (CW.vel.x * dx + CW.vel.z * dz) / d), 0.1); }
      else if (y > -0.2 && y <= 0.32) for (const F of CW.feet) { const f = fwd(F.yaw), ex = b.p.x - F.foot.x - f.x * 0.06, ez = b.p.z - F.foot.z - f.z * 0.06, e = Math.hypot(ex, ez), m = 0.10 + b.r; if (e < m && e > 1e-4) kick(b, ex / e, ez / e, m - e, Math.max(0.3, CW.speed * (F.down ? 0.5 : 1.5)), 0.30); }
    }
    const hx = b.p.x - HS.pos.x, hz = b.p.z - HS.pos.z; if (hx * hx + hz * hz > 4) continue; const u = hx * hf.x + hz * hf.z, w = -hx * hf.z + hz * hf.x, y = b.p.y - HS.y, hv = Math.abs(HS.speed);
    if (y > 0.8 && y < 1.65 && u > -1.1 && u < 1.15 && Math.abs(w) < 0.33) { const s = Math.abs(u) > 0.75 ? 0 : 1; s ? kick(b, -hf.z * Math.sign(w), hf.x * Math.sign(w), 0.34 - Math.abs(w), 0.6, 0.1) : kick(b, hf.x * Math.sign(u), hf.z * Math.sign(u), 0.05, Math.max(0.5, hv), 0.15); }
    else if (y < 0.4) for (const L of LEGS) { const ex = b.p.x - L.foot.x, ez = b.p.z - L.foot.z, e = Math.hypot(ex, ez); if (e > 0.12 + b.r || e < 1e-4 || L.foot.y > b.p.y + 0.15) continue; if (L.down && b.type === 'bottle' && hv > 0.4) { shatter(b, AY, 1.5); break; } kick(b, ex / e, ez / e, 0.12 + b.r - e, Math.max(0.6, hv * 0.9), 0.35); }
  }
}
function updateTouch(dt) {
  GAME.h = dt; CW.hand.on = Math.max(0, CW.hand.on - dt); CW.hand.w += ((CW.hand.on > 0 ? 1 : 0) - CW.hand.w) * damp(CW.hand.on > 0 ? 14 : 7, dt);
  CW.flV += (-CW.fl * 70 - CW.flV * 11) * dt; CW.fl = clamp(CW.fl + CW.flV * dt, -0.35, 0.35);           // he rocks when he bumps into something heavy
  if (CW.mode === 'foot') for (const P of PLATES) if (P.o.distanceToSquared(CW.pos) < 25) bodyPlate(P, 'cow', CW.pos.x, CW.pos.z, CW.y + 0.1, CW.y + 1.84, 0.17, CW.vel, 80);
  kickBodies(); updateMovers(dt); updateDoor(dt);
}
