/* =====================================================================
   The one nobody believes in. A tall hunched figure in dark fur that now and
   then crosses the far pines, sees you long before you see it and walks away.
   Feet, head and fur are modelled here; senses, wounds and herds come from animals.js.
   ===================================================================== */
const FOOT_S = { hips: [-0.02, 1.12], chest: [0.03, 1.60], head: [0.10, 2.02] };
KIND.foot = { S: FOOT_S, h: 0.0165, hp: 9, r: 0.42, tall: 2.3, walk: 1.5, run: 7.8, flee: 52, see: 120, rc: 0.29, rn: 0.17, rh: 0.15, heart: [0.09, 1.64, 0.15], graze: [0, 0, 0, 0, 0], eye: [0.252, 2.122, 0.043, 0.0125], lie: 0.24 };
const FB = [['root', null, [0, 0, 0]], ['hips', 'root', [-0.02, 1.12, 0]], ['spine', 'hips', [0, 1.34, 0]], ['chest', 'spine', [0.03, 1.60, 0]], ['neck1', 'chest', [0.02, 1.90, 0]], ['head', 'neck1', [0.10, 2.02, 0]]];
for (const [X, s] of LR) FB.push(['uarm' + X, 'chest', [0.02, 1.83, 0.31 * s]], ['farm' + X, 'uarm' + X, [0, 1.44, 0.405 * s]], ['hand' + X, 'farm' + X, [0.06, 1.06, 0.435 * s]], ['thigh' + X, 'hips', [-0.02, 1.08, 0.14 * s]], ['shin' + X, 'thigh' + X, [0.04, 0.62, 0.16 * s]], ['foot' + X, 'shin' + X, [-0.03, 0.12, 0.17 * s]]);
function footModel() {
  const keep = [prims, lofts, BONE_DEFS], I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; prims = []; lofts = []; BONE_DEFS = FB; CUR_MAT = null;
  Ell([-0.03, 1.13, 0], [0.205, 0.19, 0.245], 0.10, 'hips'); Ell([0.03, 1.36, 0], [0.225, 0.24, 0.255], 0.10, 'spine'); Ell([0.03, 1.64, 0], [0.255, 0.27, 0.325], 0.12, 'chest'); Ell([-0.10, 1.80, 0], [0.19, 0.18, 0.26], 0.10, 'chest'); Cone([0.0, 1.86, 0], [0.10, 2.05, 0], 0.165, 0.130, 0.09, 'neck1');
  Ell([0.13, 2.13, 0], [0.130, 0.150, 0.113], 0.05, 'head'); Ell([0.075, 2.245, 0], [0.095, 0.080, 0.055], 0.07, 'head');
  CUR_MAT = 'face'; Ell([0.240, 2.158, 0], [0.034, 0.024, 0.084], 0.022, 'head'); Ell([0.225, 2.060, 0], [0.062, 0.056, 0.066], 0.035, 'head'); Ell([0.277, 2.098, 0], [0.024, 0.022, 0.033], 0.016, 'head'); Ell([0.215, 2.115, 0], [0.045, 0.050, 0.078], 0.02, 'head'); CUR_MAT = null; Ell([0.195, 2.008, 0], [0.070, 0.042, 0.066], 0.03, 'head');
  CUR_MAT = 'face'; Ell([0.292, 2.052, 0], [0.020, 0.0055, 0.045], 0.006, 'head', I3, 1); for (const s of [-1, 1]) { Ell([0.266, 2.124, 0.043 * s], [0.022, 0.015, 0.021], 0.012, 'head', I3, 1); Ell([0.298, 2.092, 0.012 * s], [0.009, 0.006, 0.007], 0.004, 'head', I3, 1); } CUR_MAT = null;
  for (const [X, s] of LR) {
    Ell([0.19, 1.69, 0.13 * s], [0.095, 0.12, 0.135], 0.06, 'chest'); Cone([-0.01, 1.97, 0.06 * s], [0.01, 1.85, 0.27 * s], 0.115, 0.105, 0.08, 'chest'); Ell([0.015, 1.80, 0.335 * s], [0.112, 0.135, 0.098], 0.07, 'uarm' + X); Cone([0.015, 1.78, 0.345 * s], [0.0, 1.44, 0.405 * s], 0.094, 0.070, 0.06, 'uarm' + X); Cone([0.005, 1.44, 0.405 * s], [0.055, 1.08, 0.433 * s], 0.080, 0.049, 0.04, 'farm' + X);
    CUR_MAT = 'palm'; Ell([0.072, 0.985, 0.437 * s], [0.052, 0.080, 0.032], 0.03, 'hand' + X); for (let i = 0; i < 4; i++) Cone([0.034 + i * 0.025, 0.920, 0.437 * s], [0.040 + i * 0.027, 0.805 + (i === 0 || i === 3 ? 0.018 : 0), 0.422 * s], 0.0175, 0.0150, 0.008, 'hand' + X); Cone([0.115, 1.00, 0.425 * s], [0.145, 0.915, 0.400 * s], 0.021, 0.016, 0.012, 'hand' + X); CUR_MAT = null;
    Ell([-0.115, 1.09, 0.115 * s], [0.130, 0.150, 0.115], 0.07, 'hips'); Cone([-0.02, 1.09, 0.135 * s], [0.04, 0.63, 0.158 * s], 0.158, 0.100, 0.08, 'thigh' + X); Cone([0.045, 0.62, 0.160 * s], [-0.03, 0.14, 0.170 * s], 0.094, 0.056, 0.05, 'shin' + X); Ell([-0.030, 0.43, 0.165 * s], [0.074, 0.145, 0.070], 0.05, 'shin' + X);
    CUR_MAT = 'sole'; Ell([0.085, 0.058, 0.175 * s], [0.190, 0.056, 0.074], 0.04, 'foot' + X); Ell([-0.070, 0.055, 0.170 * s], [0.062, 0.055, 0.056], 0.03, 'foot' + X); for (let i = 0; i < 5; i++) Ell([0.268 - i * 0.014 - (i > 2 ? (i - 2) * 0.008 : 0), 0.030, (0.128 + i * 0.030) * s], [0.030 - i * 0.002, 0.024 - i * 0.0015, 0.020 - i * 0.0012], 0.010, 'foot' + X); CUR_MAT = null;
  }
  const M = { prims, lofts, boneDefs: FB, BI: Object.fromEntries(FB.map((d, i) => [d[0], i])) }; [prims, lofts, BONE_DEFS] = keep; return M;
}
function footColor() {
  const a = C('#33231a'), b = C('#1b120d'), sk = C('#3b2e28');
  return (q, o) => {
    const { x, y, z, nx, ny, nz } = q, m = q.near && q.near.mat, n0 = fbmJS(x * 5, y * 5, z * 5, 3), n1 = vnoise(x * 24, y * 8, z * 24), c = o.c.copy(a).lerp(b, clamp(smoothstep(0.4, 0.7, n0) * 0.8 + smoothstep(0.5, 0.2, y) * 0.4, 0, 0.9));
    const bare = m === 'face' ? smoothstep(0.205, 0.235, x) : m === 'palm' ? smoothstep(-0.2, 0.5, -nz * Math.sign(z)) * 0.9 + (y < 0.9 ? 0.1 : 0) : m === 'sole' ? smoothstep(0.075, 0.045, y) : 0; c.lerp(sk, bare); c.multiplyScalar(0.85 + n1 * 0.35);
    const fx = -0.15, fy = -1, dt = fx * nx + fy * ny; o.flow[0] = fx - nx * dt; o.flow[1] = fy - ny * dt; o.flow[2] = -nz * dt; o.pat[0] = 0; o.pat[1] = 0; o.pat[2] = bare * 0.35; o.rough = lerp(0.78, 0.55, bare); o.sheen = 0.2 * (1 - bare); o.metal = 0; o.bump = bare > 0.5 ? 2 : 0; o.breath = (q.wOf('spine') + q.wOf('chest')) * 1.5;
  };
}
async function buildFoot(p0, p1) {
  const m = footModel(), K = KIND.foot, q = Math.max(1, Q.cow * 0.95), col = footColor(), msg = 'Coś porusza się w lesie…', near = (await meshModel(m, { h: K.h * 0.72 * q, smooth: 2, fall: 0.03 }, col, msg, p0, (p0 + p1) / 2)).geo, far = (await meshModel(m, { h: K.h * 1.7 * q, smooth: 1, fall: 0.04 }, col, msg, (p0 + p1) / 2, p1)).geo, dk = rgb('#1d130d'), md = rgb('#3d291b'), rd = rgb('#533722');
  const fur = furGeo(m, 15000 * Math.max(0.4, Q.hair), (x, y, z, g, r) => { if (y < 0.10 || x > 0.19 && y > 1.99 && y < 2.19 || y < 1.03 && Math.abs(z) > 0.36) return null; const hd = y > 1.95, arm = Math.abs(z) > 0.33, d0 = [hd ? -0.5 : -0.18, -1, z * (y > 1.7 ? 1.6 : 0.3)], dn = vdot(d0, g), lie = vnorm(vmad(d0, g, -dn)); // combed along the skin, so it never dives into it
    return { len: hd ? 0.085 : arm ? 0.13 : y < 1 ? 0.09 : 0.115, w: 0.012 / Math.sqrt(Math.max(0.5, Q.hair)), c: r() < 0.3 ? rd : r() < 0.5 ? dk : md, d: lie, up: 0.26, curl: vadd(vmul(g, -0.07), [0, -0.05, 0]) }; }, 9, true); skinGeo(fur, m, 0.03);
  const E = K.eye, eye = mergeAny([-1, 1].map(s => new THREE.SphereGeometry(E[3], 14, 10).translate(E[0], E[1], E[2] * s))); WILD.kinds.foot = { M: m, near, far, fur, eyeM: WILD.kinds.deer.eyeM, eye, horn: null };
  const A = makeAnimal('foot', { biped: true }), H = { kind: 'foot', m: [A], x: 0, z: 0, alarm: 0, rare: true, wait: 420 }; A.herd = H; HERDS.push(H); A.group.visible = false; A.gone = true;
}
function rareHerd(H) { // looked at every two seconds
  const A = H.m[0], c = camera.position, cf = fwd(CAM.yaw), d = Math.hypot(A.pos.x - c.x, A.pos.z - c.z), unseen = (A.pos.x - c.x) * cf.x + (A.pos.z - c.z) * cf.z < 0 || d > 260;
  if (A.group.visible) { H.life += 2; if (A.state === 'dead' ? A.die > 240 && unseen && d > 60 : unseen && (d > 230 || H.life > 300 && d > 90)) { A.group.visible = false; A.gone = true; H.wait = 300; } return; }
  H.wait -= 2; if (H.wait > 0) return; H.wait = 240; if (Math.random() < 0.12) showFoot(H, 130, 185);
}
function showFoot(H, d0, d1, hidden = true) { if (!placeHerd(H, d0, d1, hidden)) return false; H.life = 0; howlSound(H.m[0].pos); toast('Z oddali niesie się przeciągły ryk. To nie był bizon.'); return true; }
const PRINTS = { N: 90, i: 0, mesh: null };
function setupPrints() {
  const P = [], el = (cx, cz, a, b) => { for (let i = 0; i < 18; i++) { const q = k => [cx + Math.cos(k / 18 * TAU) * a, 0, cz + Math.sin(k / 18 * TAU) * b]; P.push(cx, 0, cz, ...q(i + 1), ...q(i)); } };
  el(-0.06, 0, 0.075, 0.056); el(0.06, 0.004, 0.10, 0.052); el(0.13, 0, 0.075, 0.070); for (let i = 0; i < 5; i++) el(0.222 - i * 0.015, -0.048 + i * 0.026, 0.021 - i * 0.0018, 0.015 - i * 0.001);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x2c2117, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), PRINTS.N); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; scene.add(m); PRINTS.mesh = m;
}
function footprint(x, z, yaw, s) {
  const n = normalAt(x, z, 0.5), i = PRINTS.i, M = PRINTS.mesh; PRINTS.i = (i + 1) % PRINTS.N; M.count = Math.max(M.count, i + 1);
  M.setMatrixAt(i, _mx.compose(_v1.set(x, heightAt(x, z) + 0.013, z), new Q4().setFromUnitVectors(AY, _v3.set(n.x, n.y, n.z).normalize()).multiply(_q1.setFromAxisAngle(AY, yaw)), _v2.set(1, 1, s))); M.instanceMatrix.needsUpdate = true; tread(x, z, 0.26);
}
function poseFootman(A, dt, t) { // long compliant strides on bent knees, arms swinging low
  const B = A.B, g = A.group, v = A.v, rn = smoothstep(2.2, 6, v), m = smoothstep(0.05, 0.9, v), stride = lerp(1.95, 3.7, rn), duty = lerp(0.60, 0.36, rn); if (v > 0.04) A.phase = (A.phase + v / stride * dt) % 1; const ph = A.phase; for (const b in B) { B[b].rotation.set(0, 0, 0); B[b].position.copy(B[b].userData.rest); }
  const back = clamp(angDiff(awayYaw(A, CW.pos.x, CW.pos.z) + Math.PI, A.yaw), -1.5, 1.5); A.look += ((A.state === 'flee' && A.dist > 14 ? (Math.sin(t * 0.35 + A.seed) > 0.1 ? back : 0) : A.lookT) - A.look) * damp(3, dt); g.position.set(A.pos.x, A.y, A.pos.z); g.rotation.set(0, A.yaw, 0);
  const sn = Math.sin(TAU * ph), br = Math.sin(t * 1.5 + A.seed), low = A.state === 'graze' && v < 0.1 ? 1 - A.headT : 0; A.low = (A.low || 0) + (low - (A.low || 0)) * damp(2, dt);
  B.hips.position.y += -0.075 - 0.05 * rn - 0.02 * m * Math.cos(2 * TAU * ph) - 0.22 * A.low + rn * 0.05 * Math.sin(2 * TAU * ph); B.hips.rotation.set(0.03 * sn * m, 0.16 * sn * m, -0.05); B.spine.rotation.set(0, A.look * 0.16, -0.10 - 0.20 * rn - 0.35 * A.low); B.chest.rotation.set(0, A.look * 0.26 - 0.26 * sn * m, -0.07 - 0.10 * rn - 0.25 * A.low + br * 0.012); B.neck1.rotation.set(0, A.look * 0.26 + 0.10 * sn * m, 0.10 + 0.12 * rn); B.head.rotation.set(0, A.look * 0.30, 0.10 + 0.14 * rn - 0.1 * A.low); g.updateMatrixWorld(true);
  A.legs.forEach((L, i) => {
    const s = L.z < 0 ? -1 : 1, p = (ph + i * 0.5) % 1, S = stride * duty; let x, lift = 0, pit = 0;
    if (p < duty) { x = lerp(0.5, -0.5, p / duty) * S; pit = -0.75 * smoothstep(0.72, 1, p / duty); if (!L.down) { L.down = true; if (v > 0.3) { const X = g.localToWorld(new V3(0.07 + x * m, 0, s * 0.12)); footprint(X.x, X.z, A.yaw, s); if (A.dist < 60) thudSound(X, 0, 0.35); } } }
    else { const u = (p - duty) / (1 - duty); L.down = false; x = lerp(-0.5, 0.5, smoothstep(0, 1, u)) * S; lift = lerp(0.20, 0.36, rn) * Math.sin(Math.PI * Math.pow(u, 0.75)); pit = lerp(-0.75, 0.22, smoothstep(0, 0.8, u)); }
    x *= m; lift *= m; pit *= m; const T = g.localToWorld(new V3(x - 0.02, 0, s * lerp(0.17, 0.12, m))); T.y = heightAt(T.x, T.z) + 0.12 + lift + Math.max(0, -pit) * 0.10; const pole = g.localToWorld(new V3(1.5, 0.9, s * 0.30));
    ik2(B[L.up], B[L.b1], B[L.b3], T, pole); setWorldQuat(B[L.b3], _q2.setFromEuler(_e1.set(0, A.yaw - 0.12 * s, pit, 'YZX'))); B[L.b3].getWorldPosition(L.foot);
  });
  for (const [X, s] of LR) { const a = -sn * s * lerp(0.50, 0.80, rn) * m; B['uarm' + X].rotation.set(-0.06 * s, 0, a + 0.12 + 0.25 * rn + 0.7 * A.low); B['farm' + X].rotation.set(0, 0, 0.28 + 0.75 * rn + 0.18 * a * s); B['hand' + X].rotation.set(0, 0, 0.12 + 0.1 * a); } g.updateMatrixWorld(true);
}
function poseFootDead(A, dt) { // the knees give, then the whole height of him goes down on his face
  const B = A.B, g = A.group, f = fwd(A.yaw); A.die += dt; const a = smoothstep(0, 0.55, A.die);
  if (A.die > 0.3 && A.roll < 1.45) { A.rollV += (1.2 + 7.5 * Math.sin(A.roll)) * dt * 0.75; A.roll = Math.min(1.45, A.roll + A.rollV * dt); if (A.roll >= 1.45) { const q = bodyOf(A); thudSound(q, 0, 1.3); dustPuff(q.x, heightAt(q.x, q.z), q.z, 16, 1.4); } }
  const k = smoothstep(0.1, 1.4, A.roll), bk = a * (1 - k), pit = Math.atan2(heightAt(A.pos.x + f.x * 2, A.pos.z + f.z * 2) - heightAt(A.pos.x, A.pos.z), 2); A.y = heightAt(A.pos.x, A.pos.z); g.position.set(A.pos.x, A.y, A.pos.z); g.rotation.set(0, A.yaw, pit * k, 'YZX'); for (const b in B) B[b].position.copy(B[b].userData.rest);
  B.root.rotation.set(0, 0, -A.roll); B.root.position.set(-0.25 * bk, 0.25 * k - 0.38 * bk, 0); const dr = damp(8, dt), to = (b, x, y, z) => { const r = B[b].rotation; r.x += (x - r.x) * dr; r.y += (y - r.y) * dr; r.z += (z - r.z) * dr; };
  to('hips', 0, 0, 0.05); to('spine', 0, 0, -0.06 - 0.2 * bk); to('chest', 0, 0, -0.05 - 0.2 * bk); to('neck1', 0, 0.35 * k, 0.15 * k); to('head', 0, 0.75 * k, 0.1);
  for (const [X, s] of LR) { to('uarm' + X, -s * (0.25 + 0.75 * k), 0, 0.2 + (s > 0 ? 1.0 : 0.35) * k); to('farm' + X, 0, 0, 0.35 + 0.5 * k); to('hand' + X, 0, 0, 0.1); to('thigh' + X, -s * 0.06, 0, 0.85 * bk + (s > 0 ? 0.14 : -0.04) * k); to('shin' + X, 0, 0, -1.7 * bk - (s > 0 ? 0.30 : 0.05) * k); to('foot' + X, 0, 0, 0.8 * bk - 1.05 * k); }
  g.updateMatrixWorld(true); A.legs.forEach(L => B[L.b3].getWorldPosition(L.foot));
}
