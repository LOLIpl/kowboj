
/* =====================================================================
   Only what the camera can see: every field of plants, stones and sticks keeps the full list in memory
   and hands the graphics card the part in view, each thing up to a distance that suits its size.
   Looking through the sights multiplies those distances, so the far land sharpens with the zoom.
   ===================================================================== */
const VIEW = { x: 1e9, z: 1e9, yaw: 0, zoom: 1, c: -1, cw: -1, fx: 1, fz: 0, sx: 0, sz: 0, tick: 0 }, SCAT = [], WRAPS = [];
const NEAR_CAST = 96; // how far towards the sun something may stand and still throw its shadow next to the player
/* three.js asks before drawing a caster: in the close shadow map only things near the player matter, in the wide one small things do not */
function shadowRule(im, small) {
  im.onBeforeShadow = (r, o, cam, sc) => { const u = o.userData; u.all = o.count; if (sc === sunNear.shadow.camera) o.count = u.near; else if (small) o.count = 0; };
  im.onAfterShadow = (r, o) => { o.count = o.userData.all; };
}
const hitsNear = (x, z) => { const dx = x - VIEW.px, dz = z - VIEW.pz, al = dx * VIEW.sx + dz * VIEW.sz; return al > -SH_NEAR - 12 && al < NEAR_CAST && Math.abs(dx * VIEW.sz - dz * VIEW.sx) < SH_NEAR + 12; };
const nearBy = (x, z, small) => small ? (x - VIEW.px) ** 2 + (z - VIEW.pz) ** 2 < 900 : hitsNear(x, z); // small things count within 30 m
/* can this spot be on screen (d2 = squared distance)? everything around the player always counts, its shadow may be */
const inView = (dx, dz, d2, c) => { const f = dx * VIEW.fx + dz * VIEW.fz; return f > 0 && f * f > d2 * c * c; };
function scatter(im, dist, o = {}) { // dist: metres of sight per unit of size
  const n = im.count, M = im.instanceMatrix.array.slice(0, n * 16), col = im.instanceColor ? im.instanceColor.array.slice(0, n * 3) : null, D = new Float32Array(n);
  for (let i = 0; i < n; i++) D[i] = Math.min(o.max || 1e9, dist * Math.hypot(M[i * 16 + 4], M[i * 16 + 5], M[i * 16 + 6]));
  im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (im.castShadow) shadowRule(im, o.small); im.userData.near = 0;
  const S = { im, n, M, col, D, small: !!o.small, around: im.castShadow ? (o.small ? 20 : 50) : 9 }; SCAT.push(S); return S;
}
/* small litter for a whole map out of one patch: the patch is laid again and again around the player,
   and every piece asks the ground where it lands whether it belongs there */
function wrapField(geo, mat, n, P, size, dist, rule, o = {}) {
  const im = new THREE.InstancedMesh(geo, mat, n), r = mulberry32(o.seed || 1), U = new Float32Array(n * 6), cell = new Int32Array(n * 2).fill(1 << 20); for (let i = 0; i < n * 6; i++) U[i] = r();
  im.setColorAt(0, new THREE.Color(1, 1, 1)); im.castShadow = !!o.shadow; im.receiveShadow = true; scene.add(im); const S = scatter(im, dist, { small: true, ...o }); S.D.fill(0); WRAPS.push({ S, U, cell, P, size, dist, rule, o }); return im;
}
const _wq = new Q4(), _wq2 = new Q4(), _wn = new V3(), _wm = new THREE.Matrix4();
function updateWraps(px, pz) {
  for (const W of WRAPS) { const { S, U, cell, P } = W;
    for (let i = 0; i < S.n; i++) {
      const a = U[i * 6] * P, b = U[i * 6 + 1] * P, cx = Math.round((px - a) / P), cz = Math.round((pz - b) / P); if (cell[i * 2] === cx && cell[i * 2 + 1] === cz) continue; cell[i * 2] = cx; cell[i * 2 + 1] = cz;
      const x = a + cx * P, z = b + cz * P, k = Math.abs(x) > 790 || Math.abs(z) > 790 || trailDist(x, z) < 1.7 || bareAt(x, z) || inPad(x, z, 0.6) || waterDepth(x, z) > 0.01 ? 0 : W.rule(x, z); if (U[i * 6 + 2] > k) { S.D[i] = 0; continue; }
      const s = lerp(W.size[0], W.size[1], Math.pow(U[i * 6 + 3], W.size[2] || 1)), n = normalAt(x, z, 0.3), v = 0.82 + 0.36 * U[i * 6 + 5]; _wn.set(n.x, n.y, n.z); if (W.o.up) _wn.lerp(AY, W.o.up).normalize(); _wq.setFromUnitVectors(AY, _wn).multiply(_wq2.setFromAxisAngle(AY, U[i * 6 + 4] * TAU));
      _wm.compose(_v1.set(x, heightAt(x, z) + (W.o.lift || 0), z), _wq, _v2.set(s, s, s)).toArray(S.M, i * 16); const t = W.o.tint ? W.o.tint(x, z) : null; S.col[i * 3] = v * (t ? t[0] : 1); S.col[i * 3 + 1] = v * (t ? t[1] : 1); S.col[i * 3 + 2] = v * (t ? t[2] : 1); S.D[i] = Math.min(W.o.max || 1e9, W.dist * s);
    } }
}
function fillScatter(S) {
  const { im, n, M, col, D, around } = S, A = im.instanceMatrix.array, K = col && im.instanceColor.array, zm = VIEW.zoom, a2 = around * around, cast = im.castShadow, F = Q.fogFar || 1e9; let k = 0;
  for (let pass = cast ? 0 : 1; pass < 2; pass++) { // casters of close shadows first
    for (let i = 0; i < n; i++) {
      const L = D[i]; if (L === 0) continue; const q = i * 16, x = M[q + 12], z = M[q + 14], dx = x - VIEW.x, dz = z - VIEW.z, d2 = dx * dx + dz * dz, far = Math.min(L * zm, F); if (d2 > far * far) continue;
      const nr = cast && nearBy(x, z, S.small); if (cast && nr !== (pass === 0)) continue;                           // a baked shadow stays when he turns round: everything near the sun's path is kept
      if (!nr && d2 > a2 && !inView(dx, dz, d2, VIEW.cw) || d2 > L * L && !inView(dx, dz, d2, VIEW.c)) continue;
      for (let j = 0; j < 16; j++) A[k * 16 + j] = M[q + j]; if (K) { K[k * 3] = col[i * 3]; K[k * 3 + 1] = col[i * 3 + 1]; K[k * 3 + 2] = col[i * 3 + 2]; } k++;
    } if (pass === 0) im.userData.near = k;
  }
  im.count = k; im.visible = k > 0; im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, k * 16); im.instanceMatrix.needsUpdate = true; if (K) { im.instanceColor.clearUpdateRanges(); im.instanceColor.addUpdateRange(0, k * 3); im.instanceColor.needsUpdate = true; }
}
const _vd = new V3();
function updateView(force) { // once a frame, before drawing; real work only when the camera has moved or turned enough
  const p = camera.position, d = camera.getWorldDirection(_vd), yaw = Math.atan2(d.z, d.x), zoom = clamp(Math.tan(55 * Math.PI / 360) / Math.tan(camera.fov * Math.PI / 360), 1, 6);
  let dy = Math.abs(yaw - VIEW.yaw); if (dy > Math.PI) dy = TAU - dy;
  if (!force && Math.hypot(p.x - VIEW.x, p.z - VIEW.z) < 4 && dy < 0.2 / zoom && Math.abs(zoom / VIEW.zoom - 1) < 0.08) return false;
  VIEW.x = p.x; VIEW.z = p.z; VIEW.yaw = yaw; VIEW.zoom = zoom; VIEW.fx = Math.cos(yaw); VIEW.fz = Math.sin(yaw); VIEW.px = CW.pos.x; VIEW.pz = CW.pos.z; const hs = Math.hypot(sunDir.x, sunDir.z); VIEW.sx = sunDir.x / hs; VIEW.sz = sunDir.z / hs;
  const half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect); VIEW.half = half; VIEW.c = Math.cos(Math.min(1.5, half + 0.24 / zoom)); VIEW.cw = Math.cos(Math.min(1.52, Math.max(half, 0.72) + 0.30));
  updateWraps(CW.pos.x, CW.pos.z); for (const S of SCAT) fillScatter(S); updateTrees(); updateFarLand(); updateScope(); return true;
}
