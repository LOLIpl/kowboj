
/* =====================================================================
   The shape of the land: three biomes (prairie, red desert, mountain forest) on one height grid,
   carved by running water before the game starts. heightAt() in world.js reads it.
   ===================================================================== */
const LAND = { C: 4, N: 484, g: null, des: null, wood: null, flow: null, sun: null }; // C: metres per cell, N: cells per side, centred on the homestead
LAND.O = -LAND.N * LAND.C / 2;
const TOWN_AT = { x: 312, z: 121, r0: 62, r1: 112 }, townFlat = (x, z) => 1 - smoothstep(TOWN_AT.r0, TOWN_AT.r1, Math.hypot(x - TOWN_AT.x, z - TOWN_AT.z)); // level ground for the village
/* desert towards the south-east (down the trail), forest towards the north-west, prairie between them and at home */
const BIOME = { des: 0, wood: 0 };
function biomeRaw(x, z) {
  const w = (vnoise(x * 0.0065 + 3, 1.7, z * 0.0065) - 0.5) * 95 + (vnoise(x * 0.028, 5.2, z * 0.028) - 0.5) * 30;
  BIOME.des = smoothstep(92, 160, x * 0.80 + z * 0.60 + w - 0.15 * Math.abs(x * 0.60 - z * 0.80)); BIOME.wood = smoothstep(84, 142, -x * 0.62 - z * 0.785 - w - 0.13 * Math.abs(x * 0.785 - z * 0.62)); return BIOME;
}
const ridged = (x, y, z, o) => { let s = 0, a = 0.5, w = 1, t = 0; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(vnoise(x, y + i * 2.7, z) * 2 - 1); n *= n; s += n * a * w; t += a; w = clamp(n * 1.7, 0, 1); a *= 0.5; const q = (x * 0.80 - z * 0.60) * 2.07 + 3.1; z = (x * 0.60 + z * 0.80) * 2.07 + 1.7; x = q; } /* every octave turned, or ridges follow the axes */ return s / t; };
/* the land before the rain */
function landBase(x, z) {
  const R = Math.hypot(x, z), home = smoothstep(26, 175, R), { des, wood } = biomeRaw(x, z), pr = Math.max(0, 1 - des - wood);
  const wx = x + (vnoise(x * 0.004 + 7, 2.2, z * 0.004) - 0.5) * 130, wz = z + (vnoise(x * 0.004 + 1, 6.6, z * 0.004) - 0.5) * 130;
  // prairie: long swells with shallow draws between them
  let h = (vnoise(wx * 0.0034, 3.7, wz * 0.0034) - 0.5) * 21 + (vnoise(wx * 0.0085, 8.1, wz * 0.0085) - 0.5) * 7.5 + (vnoise(wx * 0.021, 5.5, wz * 0.021) - 0.5) * 2.2;
  h *= lerp(0.16, 1, home) * lerp(1, 0.55, des);
  if (wood > 0) { // foothills that climb away from the homestead, ridges and side valleys
    const up = smoothstep(70, 620, -x * 0.62 - z * 0.785), r = ridged((wx * 0.86 + wz * 0.51) * 0.0046 + 9, 4.4, (wz * 0.86 - wx * 0.51) * 0.0046, 5); h += wood * (up * 26 + r * lerp(13, 44, up) - 6) * smoothstep(60, 150, R);
  }
  if (des > 0) { // benches of red rock with flat tops, dry lake floors, a field of dunes
    const p = vnoise((wx * 0.8 + wz * 0.6) * 0.0062 + 20, 1.2, (wz * 0.8 - wx * 0.6) * 0.0062) * 0.72 + vnoise(wx * 0.017 + 4, 7.1, wz * 0.017) * 0.28, e = (vnoise(x * 0.06, 3.3, z * 0.06) - 0.5) * 0.030;
    const bench = smoothstep(0.545, 0.572, p + e) * 8 + smoothstep(0.615, 0.638, p + e * 1.3) * 11 + smoothstep(0.685, 0.70, p + e) * 14; h += des * bench * smoothstep(95, 190, R);
    const df = smoothstep(0.50, 0.66, vnoise(x * 0.0052 + 60, 9.3, z * 0.0052)) * (1 - smoothstep(0.50, 0.55, p)) * des; LAND.dune = df;
    if (df > 0) { const u = (x * 0.86 + z * 0.51) / 46 + vnoise(x * 0.012, 2, z * 0.012) * 2.1, f = u - Math.floor(u), a = 0.35 + 0.65 * vnoise(x * 0.016 + 5, 3, z * 0.016); h += df * a * 4.6 * (f < 0.70 ? smoothstep(0, 1, f / 0.70) : 1 - smoothstep(0, 1, (f - 0.70) / 0.30)); }
  } else LAND.dune = 0;
  { const w = 1 - Math.abs(vnoise(x * 0.0075 + 31, 4.4, z * 0.0075) * 2 - 1); h -= Math.pow(Math.max(0, w - 0.76) / 0.24, 1.5) * 4.2 * home * (pr + des * 0.8); } // dry washes
  return lerp(h, -6, smoothstep(820, 945, R) * (1 - 0.85 * wood));
}
/* rain: each drop runs downhill, picks up soil where it speeds up and leaves it where it slows down */
function erode(H, N, drops, keep) {
  const r = mulberry32(2024), B = []; let W = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const w = Math.max(0, 2.6 - Math.hypot(i, j)); if (w > 0) { B.push([j * N + i, w]); W += w; } } for (const b of B) b[1] /= W;
  const F = new Float32Array(N * N);
  for (let d = 0; d < drops; d++) {
    let x = 4 + r() * (N - 9), z = 4 + r() * (N - 9), dx = 0, dz = 0, v = 1, wat = 1, sed = 0;
    for (let s = 0; s < 46; s++) {
      const i = x | 0, j = z | 0, u = x - i, w = z - j, q = j * N + i, a = H[q], b = H[q + 1], c = H[q + N], e = H[q + N + 1], gx = (b - a) * (1 - w) + (e - c) * w, gz = (c - a) * (1 - u) + (e - b) * u, h0 = a * (1 - u) * (1 - w) + b * u * (1 - w) + c * (1 - u) * w + e * u * w;
      dx = dx * 0.07 - gx * 0.93; dz = dz * 0.07 - gz * 0.93; const l = Math.hypot(dx, dz); if (l < 1e-7) break; dx /= l; dz /= l; x += dx; z += dz; if (x < 3 || z < 3 || x > N - 5 || z > N - 5) break;
      const i2 = x | 0, j2 = z | 0, u2 = x - i2, w2 = z - j2, p = j2 * N + i2, h1 = H[p] * (1 - u2) * (1 - w2) + H[p + 1] * u2 * (1 - w2) + H[p + N] * (1 - u2) * w2 + H[p + N + 1] * u2 * w2, dh = h1 - h0; F[q] += wat;
      const cap = Math.max(-dh, 0.004) * v * wat * 5;
      if (sed > cap || dh > 0) { const m = (dh > 0 ? Math.min(dh, sed) : (sed - cap) * 0.28) * keep[q]; sed -= m; H[q] += m * (1 - u) * (1 - w); H[q + 1] += m * u * (1 - w); H[q + N] += m * (1 - u) * w; H[q + N + 1] += m * u * w; }
      else { const m = Math.min((cap - sed) * 0.30, -dh) * keep[q]; for (let k = 0; k < B.length; k++) H[q + B[k][0]] -= m * B[k][1]; sed += m; }
      v = Math.sqrt(Math.max(0, v * v - dh * 4)); wat *= 0.985;
    }
  } return F;
}
function buildLand() {
  const { C, N, O } = LAND, n = N * N, H = new Float32Array(n), keep = new Float32Array(n); LAND.des = new Float32Array(n); LAND.wood = new Float32Array(n);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = O + i * C, z = O + j * C, q = j * N + i; H[q] = landBase(x, z) / C; LAND.des[q] = BIOME.des; LAND.wood[q] = BIOME.wood; keep[q] = smoothstep(60, 170, Math.hypot(x, z)) * (1 - 0.85 * LAND.dune); }
  LAND.flow = erode(H, N, 95000, keep);
  for (let k = 0; k < 2; k++) { const S = H.slice(); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const q = j * N + i, m = (S[q - 1] + S[q + 1] + S[q - N] + S[q + N]) / 4, sl = Math.max(Math.abs(S[q + 1] - S[q - 1]), Math.abs(S[q + N] - S[q - N])) / 2; H[q] = lerp(S[q], m, 0.35 + 0.35 * smoothstep(0.75, 1.3, sl)); } } // loose slopes settle
  for (let q = 0; q < n; q++) H[q] *= C;
  { const at = Math.round((TOWN_AT.z - O) / C) * N + Math.round((TOWN_AT.x - O) / C), h = H[at]; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const w = townFlat(O + i * C, O + j * C); if (w > 0) H[j * N + i] = lerp(H[j * N + i], h, w); } }
  LAND.g = H;
  // water runs on towards the valleys: spread the marks a little so that they read as washes
  for (let k = 0; k < 2; k++) { const S = LAND.flow.slice(); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const q = j * N + i; LAND.flow[q] = S[q] * 0.5 + (S[q - 1] + S[q + 1] + S[q - N] + S[q + N]) * 0.125; } }
  // the road: its own gentle profile, the ground is graded to it
  for (const T of TRAILS) { T.h = T.p.map(([x, z]) => landH(x, z)); for (let k = 0; k < 14; k++) { const s = T.h.slice(); for (let i = 1; i < s.length - 1; i++) T.h[i] = (s[i - 1] + s[i] * 2 + s[i + 1]) / 4; } }
}
/* smooth (cubic) reading of the height grid */
function landH(x, z) {
  if (!LAND.g) buildLand(); const N = LAND.N, H = LAND.g; let u = (x - LAND.O) / LAND.C, v = (z - LAND.O) / LAND.C; u = u < 1 ? 1 : u > N - 3.001 ? N - 3.001 : u; v = v < 1 ? 1 : v > N - 3.001 ? N - 3.001 : v;
  const i = u | 0, j = v | 0, a = u - i, b = v - j, a2 = a * a, a3 = a2 * a, b2 = b * b, b3 = b2 * b, p0 = (1 - 3 * a + 3 * a2 - a3) / 6, p1 = (4 - 6 * a2 + 3 * a3) / 6, p2 = (1 + 3 * a + 3 * a2 - 3 * a3) / 6, p3 = a3 / 6; let q = (j - 1) * N + i - 1;
  const r0 = H[q] * p0 + H[q + 1] * p1 + H[q + 2] * p2 + H[q + 3] * p3; q += N; const r1 = H[q] * p0 + H[q + 1] * p1 + H[q + 2] * p2 + H[q + 3] * p3; q += N; const r2 = H[q] * p0 + H[q + 1] * p1 + H[q + 2] * p2 + H[q + 3] * p3; q += N; const r3 = H[q] * p0 + H[q + 1] * p1 + H[q + 2] * p2 + H[q + 3] * p3;
  return (r0 * (1 - 3 * b + 3 * b2 - b3) + r1 * (4 - 6 * b2 + 3 * b3) + r2 * (1 + 3 * b + 3 * b2 - 3 * b3) + r3 * b3) / 6;
}
function landRead(A, x, z) { if (!LAND.g) buildLand(); const N = LAND.N, u = clamp((x - LAND.O) / LAND.C, 0, N - 1.001), v = clamp((z - LAND.O) / LAND.C, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, q = j * N + i; return (A[q] * (1 - a) + A[q + 1] * a) * (1 - b) + (A[q + N] * (1 - a) + A[q + N + 1] * a) * b; }
const desertAt = (x, z) => landRead(LAND.des || (buildLand(), LAND.des), x, z), woodAt = (x, z) => landRead(LAND.wood || (buildLand(), LAND.wood), x, z), flowAt = (x, z) => smoothstep(3, 26, landRead(LAND.flow || (buildLand(), LAND.flow), x, z));
/* What the far view needs, worked out once: slope, hollows, the long shadows of hills and trees, biomes */
const LANDTEX = { uA: { value: null }, uB: { value: null }, inv: 1 / (LAND.N * LAND.C) };
function bakeLandTextures() {
  const { C, N, O } = LAND, M = Q.grass > 0.3 ? 968 : 484, st = N * C / M, H = new Float32Array(M * M), A = new Uint8Array(M * M * 4), B = new Uint8Array(N * N * 4);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) H[j * M + i] = heightAt(O + (i + 0.5) * st, O + (j + 0.5) * st);
  const at = (i, j) => H[clamp(j, 0, M - 1) * M + clamp(i, 0, M - 1)], K = Math.round(9 / st), K2 = Math.round(26 / st);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const q = j * M + i, h = H[q], dx = (at(i + 1, j) - at(i - 1, j)) / (2 * st), dz = (at(i, j + 1) - at(i, j - 1)) / (2 * st), l = Math.hypot(dx, 1, dz);
    const c1 = (at(i + K, j) + at(i - K, j) + at(i, j + K) + at(i, j - K)) / 4 - h, c2 = (at(i + K2, j) + at(i - K2, j) + at(i, j + K2) + at(i, j - K2)) / 4 - h;
    A[q * 4] = Math.round((-dx / l * 0.5 + 0.5) * 255); A[q * 4 + 1] = Math.round((-dz / l * 0.5 + 0.5) * 255); A[q * 4 + 2] = Math.round(clamp(1 - Math.max(0, c1) * 0.13 - Math.max(0, c2) * 0.045, 0.35, 1) * 255); A[q * 4 + 3] = clamp((h + 20) / 90, 0, 1) * 255; // height, for the mist
  }
  const hs = Math.hypot(sunDir.x, sunDir.z), sx = sunDir.x / hs, sz = sunDir.z / hs, up = sunDir.y / hs; LAND.sun = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = O + i * C, z = O + j * C, h = landH(x, z) + 0.3; let s = 1; for (let d = 5; d < 260 && s > 0; d *= 1.16) { const k = (h + d * up - landRead(LAND.g, x + sx * d, z + sz * d)) / (d * 0.045 + 0.5); if (k < 1) s = Math.min(s, Math.max(0, k)); } LAND.sun[j * N + i] = s;
  }
  for (const T of TREES.kinds) for (const t of T.list) { // trees too far for the shadow map still lay their shadows on the ground
    const L = Math.min(60, T.tall * t.s / up), w = Math.max(1.6, T.wide * t.s); for (let d = 0; d < L; d += C * 0.7) { const u = (t.x - sx * d - O) / C, v = (t.z - sz * d - O) / C, k = 0.62 * Math.sin(Math.PI * clamp(0.15 + d / L * 0.85, 0, 1)) * Math.min(1, w / C); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const i = Math.floor(u) + a, j = Math.floor(v) + b; if (i < 0 || j < 0 || i >= N || j >= N) continue; const f = (1 - Math.abs(u - i)) * (1 - Math.abs(v - j)); LAND.sun[j * N + i] *= 1 - k * f; } }
  }
  for (let q = 0; q < N * N; q++) { B[q * 4] = LAND.des[q] * 255; B[q * 4 + 1] = LAND.wood[q] * 255; B[q * 4 + 2] = smoothstep(3, 26, LAND.flow[q]) * 255; B[q * 4 + 3] = LAND.sun[q] * 255; }
  const tx = (d, n, mip) => { const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = mip; t.anisotropy = mip ? 8 : 1; t.needsUpdate = true; return t; };
  LANDTEX.uA.value = tx(A, M, true); LANDTEX.uB.value = tx(B, N, false); LAND.half = 0.5 / N;
}
