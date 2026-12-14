
/* =====================================================================
   The horse: surface detail, coat, markings, saddle, bridle.
   (The anatomy itself is cut out of index.html.)
   ===================================================================== */
CUR_MAT = null;
const HOOVES = prims.filter(p => p.hoof).map(p => p.hoof);
const HORSE_M = { prims, lofts, boneDefs: BONE_DEFS };
HORSE_M.BI = Object.fromEntries(BONE_DEFS.map((d, i) => [d[0], i]));
const SADDLE = {
  seat: [0.060, 1.706, 0],                      // rider's hip joint centre (horse space)
  horn: [0.300, 1.735, 0],
  rein: [0.40, 1.79, -0.03],                    // where the rein hand rests
  stirrup: s => [0.12, 0.92, 0.352 * s],        // stirrup tread centre
  mount: [0.12, 0, -0.78],                      // where the rider stands to mount (near side)
  bit: s => headPt(0.865, -0.04, 0.070 * s),
};

/* Muscle borders, ribs and veins as soft ridges (+) and grooves (−) drawn on the side view: [amplitude, sigma, points] */
const RELIEF = [
  [-0.0060, 0.014, [[0.79, 1.34], [0.86, 1.55], [0.93, 1.74]]], [-0.0060, 0.020, [[0.46, 1.56], [0.62, 1.37], [0.74, 1.20]]],
  [0.0042, 0.018, [[0.43, 1.55], [0.56, 1.35], [0.66, 1.20]]], [-0.0075, 0.020, [[0.41, 1.40], [0.36, 1.17], [0.44, 0.98]]],
  [-0.0045, 0.014, [[0.58, 1.24], [0.51, 1.07], [0.47, 0.97]]], [-0.0090, 0.036, [[-0.30, 1.40], [-0.31, 1.15]]],
  [-0.0052, 0.018, [[-0.36, 1.42], [-0.42, 1.20], [-0.38, 1.03]]], [-0.0078, 0.016, [[-0.66, 1.45], [-0.70, 1.20], [-0.66, 0.98], [-0.60, 0.86]]],
  [-0.0038, 0.016, [[-0.54, 1.36], [-0.56, 1.12], [-0.50, 0.96]]], [-0.0042, 0.012, [[-0.50, 0.92], [-0.66, 0.68]]],
  [-0.0042, 0.010, [[0.50, 0.92], [0.502, 0.62]]], [-0.0036, 0.009, [[0.552, 0.90], [0.545, 0.60]]],
  [0.0024, 0.0075, [[1.21, 1.69], [1.13, 1.745], [1.06, 1.72]]], [0.0022, 0.0075, [[1.23, 1.75], [1.16, 1.82]]], [-0.0026, 0.010, [[1.14, 1.885], [1.29, 1.68]]],
  [0.0030, 0.0090, [[0.36, 0.965], [0.10, 0.985], [-0.10, 1.03]]], [0.0020, 0.0080, [[0.56, 0.99], [0.565, 0.80], [0.55, 0.64]]], [0.0022, 0.0080, [[-0.47, 1.00], [-0.56, 0.80], [-0.66, 0.66]]],
];
for (let i = 0; i < 8; i++) { const x = 0.26 - i * 0.072; RELIEF.push([0.0026, 0.0135, [[x + 0.02, 1.36], [x, 1.18], [x - 0.045, 1.02]]]); }
for (const R of RELIEF) { let a = 9, b = 9, c = -9, d = -9; for (const [x, y] of R[2]) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } const m = R[1] * 2.6; R.push([a - m, b - m, c + m, d + m]); }
const VEINS = RELIEF.filter((R, i) => R[0] > 0 && R[1] < 0.0091 && i > 8);                 // the Blender mesh already has its muscles and ribs
const horseFine = q => horseRelief(q, VEINS);
function horseRelief(q, list = RELIEF) {
  const { x, y, z, nz, ny } = q, side = smoothstep(0.15, 0.5, Math.abs(nz)); let d = 0;
  if (y > 0.6) for (const [amp, sg, pts, b] of list) {
    if (x < b[0] || y < b[1] || x > b[2] || y > b[3]) continue;
    let best = 9, at = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1), e = Math.hypot(x - ax - dx * t, y - ay - dy * t);
      if (e < best) { best = e; at = (i + t) / (pts.length - 1); }
    }
    d += amp * Math.exp(-best * best / (2 * sg * sg)) * Math.min(1, Math.min(at, 1 - at) * 5 + 0.15);
  }
  d *= side;
  // loose skin: throat, behind the elbow, in front of the stifle
  const f = (cx, cy, r) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r));
  d += (foldN(x * 15 + y * 9, y * 14 - x * 9, z * 9) - 0.6) * 0.010 * (f(0.92, 1.78, 0.085) * 0.8 + f(0.38, 0.95, 0.09) + f(-0.32, 1.02, 0.09)) + (vnoise(x * 7, y * 7, z * 7) - 0.5) * 0.004 * smoothstep(0.7, 1.0, y) * (1 - 0.5 * Math.abs(ny));
  return d;
}

/* ---------------- coat: a buckskin with black points, a star and one white hind foot ---------------- */
const COAT = { body: C('#86694a'), light: C('#ab8f68'), dark: C('#4f3820'), mealy: C('#bb9d74'), hoof: C('#3a332d'), hoofPale: C('#93795c') };
function colorHorse(q, o) {
  const { x, y, z, nx, ny, nz } = q, az = Math.abs(z), c = o.c.copy(COAT.body);
  const n1 = vnoise(x * 9, y * 9, z * 9), n2 = vnoise(x * 31 + 7, y * 31, z * 31), n0 = fbmJS(x * 2.6, y * 2.6, z * 2.6, 3);
  const body = smoothstep(0.78, 0.95, y);
  c.lerp(COAT.dark, clamp(smoothstep(0.35, 0.95, ny) * smoothstep(1.30, 1.55, y) * 0.55 + smoothstep(0.48, 0.68, n0) * 0.30 * body, 0, 0.75));
  c.lerp(COAT.light, smoothstep(0.1, -0.7, ny) * body * smoothstep(1.35, 1.0, y) * 0.55 + smoothstep(0.50, 0.30, n0) * 0.30 * body);
  for (const [cx, cy, r, k] of [[-0.34, 1.10, 0.14, 0.5], [0.40, 0.98, 0.12, 0.5], [-0.72, 1.05, 0.14, 0.35]]) c.lerp(COAT.mealy, k * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r)));
  { // dapples over the quarters and barrel
    const S = 23, u = x * S + n1 * 0.9, v = y * S * 1.1 + n2 * 0.5, i = Math.floor(u), j = Math.floor(v); let best = 9;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) best = Math.min(best, Math.hypot(i + a + 0.2 + 0.6 * hash3(i + a, j + b, 3) - u, j + b + 0.2 + 0.6 * hash3(i + a, j + b, 8) - v));
    const m = smoothstep(0.25, 0.6, Math.abs(nz)) * smoothstep(1.02, 1.15, y) * smoothstep(1.52, 1.40, y) * smoothstep(0.55, 0.2, x);
    c.lerp(COAT.light, (1 - smoothstep(0.16, 0.46, best)) * m * 0.26); c.lerp(COAT.dark, smoothstep(0.45, 0.72, best) * m * 0.13);
  }
  // creases collect shade, ridges catch light
  c.multiplyScalar(clamp(1 + horseRelief(q) * 26, 0.72, 1.18));
  const jit = (n1 - 0.5) * 0.10 + (n2 - 0.5) * 0.03;
  let blk = 0, wht = 0, bare = 0;
  if (y > 1.35 && x < 0.5) c.lerp(COAT.dark, 0.85 * smoothstep(0.026, 0.010, az + jit * 0.08));              // the dark line along the back
  c.lerp(COAT.dark, 0.45 * smoothstep(0.86, 0.66, y + jit));                                                   // smoky above the black legs
  if (x > 0.1 && y < 1) blk = 1 - smoothstep(0.50, 0.70, y + jit); else if (x < -0.1 && y < 1) blk = 1 - smoothstep(0.56, 0.80, y + jit);
  // socks: both hinds, near fore pastern
  const sock = x < -0.1 && z < 0 ? 0.235 : -1, sockJ = sock + 0.035 * Math.sin(Math.atan2(z - Math.sign(z) * 0.16, x - (x > 0 ? 0.54 : -0.69)) * 2 + 1) + (n2 - 0.5) * 0.025;
  if (y < 0.5) wht = smoothstep(0.012, -0.012, y - sockJ);
  // direction of the coat
  let fx = -0.85, fy = -0.45, fz = nz * 0.1;
  const wHead = q.wOf('head') + q.wOf('earL') + q.wOf('earR'), wNeck = q.wOf('neck1') + q.wOf('neck2'), leg = smoothstep(1.02, 0.80, y);
  fx = lerp(fx, -0.35, wNeck); fy = lerp(fy, -0.85, wNeck);
  if (y > 1.15 && x < -0.45) { fy = lerp(fy, -0.8, smoothstep(-0.45, -0.75, x)); fx = lerp(fx, -0.5, smoothstep(-0.45, -0.75, x)); }
  fx = lerp(fx, 0, leg); fy = lerp(fy, -1, leg);
  if (wHead > 0.2) {
    const qx = x - HA[0], qy = y - HA[1], ht = (qx * HU[0] + qy * HU[1]) / HL, hv = qx * HV[0] + qy * HV[1], top = head.topAt(ht);
    fx = lerp(fx, HU[0] - HV[0] * Math.abs(nz) * 0.45, wHead); fy = lerp(fy, HU[1] - HV[1] * Math.abs(nz) * 0.45, wHead); fz = nz * 0.35;
    c.lerp(COAT.dark, wHead * (0.22 + 0.35 * smoothstep(0.35, 0.75, ht)));
    blk = Math.max(blk, smoothstep(0.70, 0.92, ht + (n1 - 0.5) * 0.08) * 0.80 * wHead);
    c.lerp(COAT.mealy, 0.45 * Math.exp(-(((ht - 0.70) / 0.09) ** 2)) * wHead);
    bare = smoothstep(0.86, 0.97, ht) * 0.85 * wHead;
    for (const E of EYES) { const e = vsub([x, y, z], E.c), d = Math.hypot(vdot(e, E.eh) * 0.8, vdot(e, E.ev), vdot(e, E.n)); blk = Math.max(blk, (1 - smoothstep(0.026, 0.052, d)) * 0.62); bare = Math.max(bare, 1 - smoothstep(0.021, 0.029, d)); }
    // star running into a narrow, crooked blaze that ends in a snip
    const ctr = 0.005 * Math.sin(ht * 11) + 0.003 * Math.sin(ht * 27), w = -0.006 + 0.030 * Math.exp(-(((ht - 0.300) / 0.040) ** 2)) + 0.003 * Math.sin(ht * 60) + (n2 - 0.5) * 0.008;
    const inB = smoothstep(0.23, 0.27, ht) * smoothstep(0.93, 0.89, ht);
    wht = Math.max(wht, smoothstep(0.0045, -0.0045, Math.abs(z - ctr) - w) * inB * smoothstep(top - 0.045, top - 0.022, hv) * wHead);
    bare *= 1 - wht;
  }
  for (const E of EARS) {
    const we = q.wOf('ear' + E.S); if (we < 0.05) continue;
    const r = vsub([x, y, z], E.E0), along = vdot(r, E.ea), front = vdot([nx, ny, nz], E.ef);
    blk = Math.max(blk, we * (0.25 + 0.75 * smoothstep(0.085, 0.15, along))); c.lerp(COAT.mealy, we * 0.6 * smoothstep(0.2, 0.7, front)); fx = lerp(fx, E.ea[0], we); fy = lerp(fy, E.ea[1], we); fz = lerp(fz, E.ea[2], we);
  }
  let hoof = 0;
  if (y < 0.13) for (const H of HOOVES) {
    if (Math.abs(z - Math.sign(z) * 0.16) > 0.09 || Math.abs(x - H.p0[0]) > 0.14) continue;
    hoof = Math.max(hoof, smoothstep(0.004, -0.004, (x - H.p0[0]) * H.n[0] + (y - H.p0[1]) * H.n[1]));
  }
  if (hoof > 0.5) c.copy(sock > 0 ? COAT.hoofPale : COAT.hoof);
  const dt = fx * nx + fy * ny + fz * nz; o.flow[0] = fx - nx * dt; o.flow[1] = fy - ny * dt; o.flow[2] = fz - nz * dt;
  o.pat[0] = wht; o.pat[1] = blk * (1 - wht); o.pat[2] = bare;
  const torsoW = q.wOf('spine') + q.wOf('chest') * smoothstep(0.55, 0.3, x) + q.wOf('hips') * smoothstep(-0.5, -0.3, x);
  o.breath = torsoW * smoothstep(1.45, 1.2, y) * smoothstep(-0.45, -0.2, x) * smoothstep(0.55, 0.35, x);
  o.rough = hoof > 0.5 ? 0.42 : 0.50; o.sheen = hoof > 0.5 ? 0 : 0.30; o.metal = 0; o.bump = hoof > 0.5 ? 7 : 0;
}

/* ---------------- saddle ---------------- */
const SAD_TOP = pchip([[-0.20, 1.52], [-0.186, 1.62], [-0.168, 1.695], [-0.150, 1.690], [-0.125, 1.645], [-0.07, 1.604], [0.01, 1.586], [0.10, 1.590], [0.17, 1.606], [0.215, 1.640], [0.255, 1.662], [0.290, 1.655], [0.315, 1.60], [0.335, 1.52]]);
const SAD_W = pchip([[-0.20, 0.09], [-0.17, 0.162], [-0.12, 0.180], [-0.05, 0.168], [0.03, 0.130], [0.11, 0.098], [0.17, 0.102], [0.225, 0.128], [0.275, 0.130], [0.335, 0.07]]);
const SAD_DROP = pchip([[-0.20, 0.055], [-0.15, 0.062], [-0.05, 0.060], [0.10, 0.085], [0.25, 0.060], [0.335, 0.05]]);
const SADDLE_M = (() => {
  const keep = [prims, lofts]; prims = []; lofts = [];
  CUR_MAT = 'seat';
  pushPrim({ op: 0, k: 0.02, bone: 'spine', glsl: '', js: (x, y, z) => {
    const w = SAD_W(x), u = Math.abs(z) / w, top = SAD_TOP(x) - SAD_DROP(x) * Math.pow(u, 2.3);
    return Math.max((y - top) * 0.62, (Math.abs(z) - w) * 0.8, 1.505 - 0.07 * u * u - y, x - 0.332, -0.196 - x) - 0.003; } }, [-0.21, 1.42, -0.2], [0.35, 1.72, 0.2]);
  CUR_MAT = 'horn';
  Cone([0.262, 1.640, 0], [0.286, 1.728, 0], 0.024, 0.0175, 0.016, 'spine');
  Ell([0.293, 1.742, 0], [0.043, 0.0115, 0.039], 0.006, 'spine', basis([1, 0.20, 0], [-0.20, 1, 0]));
  CUR_MAT = null;
  const M = { prims, lofts, boneDefs: HORSE_M.boneDefs, BI: HORSE_M.BI }; [prims, lofts] = keep; return M;
})();
const LEA = { saddle: C('#6b3a1b'), dark: C('#3b2010') };
function colorSaddle(q, o) {
  const { x, y, z, near } = q, u = Math.abs(z) / SAD_W(x); o.c.copy(near && near.mat === 'horn' ? LEA.dark : LEA.saddle); o.rough = 0.40; o.sheen = 0.04; o.bump = 2;
  o.pat[0] = 0.15 + 0.55 * smoothstep(0.6, 0.1, u) * smoothstep(-0.13, -0.05, x) * smoothstep(0.2, 0.1, x) + 0.4 * smoothstep(1.67, 1.69, y); o.pat[1] = 0.08;
  o.pat[2] = Math.min(Math.abs(Math.abs(z) - SAD_W(x) * 0.80), Math.abs(x + 0.135), Math.abs(x - 0.190));
}
/* A sheet of leather or wool laid over the horse: (u, v) -> [x, angle round the barrel]; thickness grows outward */
function drape(NU, NV, map, lift, thick, hang = false) {
  useModel(HORSE_M); const P = [], N = [], uv = [], I = [];
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
    const [x, a] = map(i / NU, j / NV), d = [0, Math.cos(a), Math.sin(a)], s = marchToSurface([x, 1.27, 0], d, 0.5), n = gradJS(s, 0.006);
    P.push(vmad(s, n, lift)); N.push(n); uv.push([i / NU, j / NV]);
  }
  const W = NU + 1;
  if (hang) for (let i = 0; i <= NU; i++) for (let j = 1; j <= NV; j++) { const a = P[(j - 1) * W + i], b = P[j * W + i]; if (Math.abs(b[2]) < Math.abs(a[2]) - 0.0015) { b[2] = Math.sign(a[2]) * (Math.abs(a[2]) - 0.0015); N[j * W + i] = [0, 0, Math.sign(a[2])]; } }
  for (let it = 0; it < 6; it++) { const Q0 = P.map(p => p.slice()); for (let j = 1; j < NV; j++) for (let i = 1; i < NU; i++) { const k = j * W + i; for (let c = 0; c < 3; c++) P[k][c] = Math.max(0, 1) * (Q0[k][c] * 0.5 + (Q0[k - 1][c] + Q0[k + 1][c] + Q0[k - W][c] + Q0[k + W][c]) * 0.125); } }
  const nV = P.length, pos = [], edge = [];
  for (let k = 0; k < nV; k++) pos.push(...vmad(P[k], N[k], thick * Math.min(1, 6 * Math.min(uv[k][0], 1 - uv[k][0], uv[k][1], 1 - uv[k][1]) * Math.min(NU, NV) / 12 + 0.35)));
  for (let k = 0; k < nV; k++) pos.push(...P[k]);
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; I.push(a, c, b, b, c, d); I.push(a + nV, b + nV, c + nV, b + nV, d + nV, c + nV); }
  for (let i = 0; i < NU; i++) { edge.push([i, i + 1]); edge.push([NV * W + i + 1, NV * W + i]); } for (let j = 0; j < NV; j++) { edge.push([(j + 1) * W, j * W]); edge.push([j * W + NU, (j + 1) * W + NU]); }
  for (const [a, b] of edge) I.push(a, b, a + nV, b, b + nV, a + nV);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(I); g.computeVertexNormals();
  return { g, uv, nV, P };
}
const roundMap = (x0, x1, a0, a1, rx, pw = 3) => (u, v) => { // rectangle with rounded lower corners
  const t = Math.abs(v * 2 - 1), k = 1 - rx * Math.pow(t, pw * 2); const cx = (x0 + x1) / 2, hw = (x1 - x0) / 2; return [cx + (u * 2 - 1) * hw * k, lerp(a0, a1, v)];
};
function paintSheet(D, fn) { const n = D.nV * 2, col = new Float32Array(n * 3), pat = new Float32Array(n * 3), c = new THREE.Color(); for (let k = 0; k < n; k++) { const [u, v] = D.uv[k % D.nV], p = fn(u, v, c); col.set([c.r, c.g, c.b], k * 3); pat.set(p, k * 3); } D.g.setAttribute('color', new THREE.BufferAttribute(col, 3)); D.g.setAttribute('aPat', new THREE.BufferAttribute(pat, 3)); return D.g; }

/* =====================================================================
   Build the horse with its tack
   ===================================================================== */
const horseU = { uTime: FXU.uTime, uBreath: { value: 0 } };
let HORSE = null;
const leatherMat = noisy(new THREE.MeshStandardMaterial({ color: 0x3a2010, roughness: 0.52, metalness: 0 }), 'float a = fbm3(P, 70.0); diffuseColor.rgb *= mix(0.55, 1.45, a); gR = (a - 0.5) * 0.3; gH = nz(P, 500.0) * 0.0001;');
async function buildHorse() {
  const R0 = await meshModel(HORSE_M, { h: Q.hH, baked: 'kon', displace: horseRelief, fine: horseFine, smooth: 3, fall: 0.021 }, colorHorse, 'Rzeźbię konia…', 0.02, 0.34);
  useModel(HORSE_M); const R = makeBones(), mat = makeCreatureMaterial(horseU), matD = makeCreatureMaterial(horseU); matD.side = THREE.DoubleSide;
  const group = new THREE.Group(); group.add(R.bones[0]); group.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(R.bones), idt = new THREE.Matrix4();
  const bindSk = geo => { const m = new THREE.SkinnedMesh(geo, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.bind(skel, idt); group.add(m); return m; };
  const body = bindSk(R0.geo), W = R.worldPos, B = R.by;
  const at = (bone, o, p) => { o.position.set(p[0] - W[bone][0], p[1] - W[bone][1], p[2] - W[bone][2]); B[bone].add(o); return o; };
  const part = (g, o, m = matD) => { if (o) dress(g, o); const s = skinnedPart(g, HORSE_M, skel, m); group.add(s); return s; };

  /* eyes: deep brown iris, horizontal pupil */
  const eyeMat = noisy(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, specularIntensity: 0.5, clearcoat: 1, clearcoatRoughness: 0.015 }),
    `vec3 e = normalize(P); float r = length(e.xy), pu = length(e.xy / vec2(0.40, 0.17)), f = nz(vec3(atan(e.y, e.x) * 0.02, 0.0, r * 0.004), 900.0);
     vec3 c = mix(vec3(0.050, 0.020, 0.008), vec3(0.115, 0.050, 0.018), f) * mix(1.3, 0.4, smoothstep(0.3, 0.75, r)); c = mix(vec3(0.004, 0.005, 0.008), c, smoothstep(0.85, 1.05, pu)); c = mix(c, vec3(0.020, 0.014, 0.011), smoothstep(0.72, 0.80, r)); c = mix(c, vec3(0.30, 0.23, 0.19), smoothstep(0.90, 0.97, r) * 0.5);
     diffuseColor.rgb = c;`);
  const eyeGeo = new THREE.SphereGeometry(0.0235, 40, 30);
  for (const E of EYES) {
    const m = at('head', new THREE.Mesh(eyeGeo, eyeMat), E.c);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3(...E.eh), new V3(...E.ev), new V3(...E.n))); if (E.S === 'L') { const b = new V3().crossVectors(new V3(...E.ev), new V3(...E.n)); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(b, new V3(...E.ev), new V3(...E.n))); }
    m.scale.set(1.0, 0.9, 0.80);
  }
  progress(0.35, 'Czeszę grzywę i ogon…'); await nextFrame();
  useModel(HORSE_M); const hair = buildHair(skel, horseU, R0.D); for (const h of hair) { group.add(h); h.material.envMap = ENV; h.material.envMapIntensity = 0.5; }

  /* whiskers, ear fluff, feathered fetlocks */
  useModel(HORSE_M); const r = mulberry32(31), hm = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, specularIntensity: 0.3, side: THREE.DoubleSide });
  const wh = [], k3 = v => [0.016 * v, 0.011 * v, 0.008 * v];
  for (let i = 0; i < 70; i++) { const s = i & 1 ? 1 : -1, t = 0.84 + r() * 0.14, lo = r() < 0.55, p = marchToSurface(headPt(t, -0.03, 0.01 * s), vnorm(vadd(vmul(HV, lo ? -1 : 0.1), vadd(vmul(HU, 0.3), [0, 0, s * (0.5 + r())]))), 0.2), n = gradJS(p); wh.push({ p, n, d: vadd(n, [r() - 0.5, -0.5 * r(), r() - 0.5]), len: 0.02 + 0.035 * r(), w: 0.0005, curl: [0, -0.08, 0], c: k3(1.6) }); }
  for (const E of EARS) for (let i = 0; i < 130 * Q.hair; i++) { const p = vadd(vmad(vmad(E.E0, E.ea, 0.03 + 0.085 * r()), E.ef, 0.004), vmul(E.es, (r() - 0.5) * 0.034)); wh.push({ p, n: E.ef, d: vadd(vmul(E.ea, 0.9), vadd(vmul(E.ef, 0.5), vmul(E.es, (r() - 0.5) * 0.8))), len: 0.018 + 0.018 * r(), w: 0.0011, curl: vmul(E.ea, 0.1), c: [0.16 * (0.6 + r()), 0.10, 0.065] }); }
  at('head', strandMesh(wh, hm), [0, 0, 0]);
  for (const [S, s] of sideL) for (const [bone, cx, cy, white] of [['fpas', 0.470, 0.172, s < 0], ['hpas', -0.740, 0.172, true]]) {
    const f = [], z0 = (bone === 'fpas' ? 0.165 : 0.16) * s;
    for (let i = 0; i < 240 * Q.hair; i++) { const a = (r() - 0.5) * 2.2, n = [-Math.cos(a), 0, Math.sin(a)]; f.push({ p: [cx + 0.022 - Math.cos(a) * 0.030, cy + (r() - 0.3) * 0.045, z0 + Math.sin(a) * 0.026], n, d: [n[0] * 0.45, -1, n[2] * 0.4], len: 0.026 + 0.026 * r(), w: 0.0011, curl: [0.07, -0.05, 0], c: white && cy < 0.2 ? [0.42, 0.36, 0.29].map(v => v * (0.7 + r() * 0.5)) : k3(0.8 + r()) }); }
    at(bone + S, strandMesh(f, hm), [0, 0, 0]);
  }

  /* blanket, skirts, fenders, seat */
  progress(0.38, 'Siodłam konia…'); await nextFrame();
  const pal = ['#7d2318', '#7d2318', '#c9b68c', '#231c18', '#c9b68c', '#7d2318', '#2c5a58', '#c9b68c', '#231c18', '#8a5a26'].map(C);
  const bl = drape(130, 56, roundMap(-0.30, 0.415, -1.42, 1.42, 0.05, 6), 0.0075, 0.013);
  part(paintSheet(bl, (u, v, c) => { const e = Math.min(u, 1 - u), zig = Math.abs(((v * 34) % 1) - 0.5) * 0.028, b = Math.floor(clamp((u + (u > 0.42 && u < 0.58 ? zig : 0)) * 30, 0, 29.9)); c.copy(pal[b % 10]); if (e < 0.02) c.copy(pal[3]); return [0, 0.1, 0.05]; }), { rough: 0.95, sheen: 0.5, bump: 8, color: '#fff' });
  const sk = drape(60, 44, roundMap(-0.215, 0.300, -1.06, 1.06, 0.16, 4), 0.021, 0.0075);
  part(paintSheet(sk, (u, v, c) => { c.copy(LEA.saddle).multiplyScalar(0.9); const e = Math.min(u, 1 - u) * 0.5, f = Math.min(v, 1 - v) * 0.65; return [0.2, 0.15, Math.min(e, f)]; }), { rough: 0.42, sheen: 0.04, bump: 2, color: '#fff' });
  for (const s of [-1, 1]) {
    const fw = v => 0.052 + 0.030 * Math.sin(Math.pow(v, 1.3) * Math.PI), fe = drape(14, 34, (u, v) => [0.115 + (u - 0.5) * 2 * fw(v), s * lerp(0.66, 2.02, v)], 0.0305, 0.006, true);
    part(paintSheet(fe, (u, v, c) => { c.copy(LEA.saddle); return [0.25 + 0.3 * Math.abs(u - 0.5), 0.15, Math.min(u, 1 - u) * 0.13]; }), { rough: 0.40, sheen: 0.04, bump: 2, color: '#fff' });
    const end = fe.P[34 * 15 + 7], tp = SADDLE.stirrup(s);
    part(strapGeo([end, [lerp(end[0], tp[0], 0.5), lerp(end[1], tp[1] + 0.1, 0.5), lerp(end[2], tp[2], 0.5) + 0.004 * s], [tp[0], tp[1] + 0.112, tp[2]]], [0, 0, 0].map(() => [0, 0, s]), 0.046, 0.005), { color: '#4b2812', rough: 0.45, bump: 2, pat: [0.3, 0.2, 0.05] });
  }
  const sr = await meshModel(SADDLE_M, { h: 0.0046 * Q.cow, smooth: 2, ao: 0.6 }, colorSaddle, 'Siodłam konia…', 0.38, 0.42);
  const sm = new THREE.Mesh(sr.geo, mat); sm.castShadow = sm.receiveShadow = true; at('spine', sm, [0, 0, 0]);
  useModel(SADDLE_M);
  { // rope-wrapped horn, conchos, saddle strings
    const coil = []; for (let i = 0; i < 3; i++) coil.push(new THREE.TorusGeometry(0.0205 - i * 0.0008, 0.0035, 8, 24).rotateX(Math.PI / 2).rotateZ(-0.26).translate(0.272 + i * 0.0018, 1.688 + i * 0.0066, 0));
    const lariat = []; for (let i = 0; i < 4; i++) lariat.push(new THREE.TorusGeometry(0.125 - i * 0.005, 0.0062, 8, 48).rotateX((i % 2 - 0.5) * 0.12).rotateY(-0.18).translate(0.285 - i * 0.004, 1.500 - i * 0.006, 0.235 + i * 0.011));
    const ropeM = noisy(new THREE.MeshStandardMaterial({ color: 0xa98a5c, roughness: 0.95 }), 'float t = sin((P.x + P.y * 1.2 + P.z * 0.7) * 900.0); diffuseColor.rgb *= 0.8 + 0.22 * t; gH = t * 0.0006;');
    const rp = new THREE.Mesh(mergeAny([...coil, ...lariat]), ropeM); rp.castShadow = rp.receiveShadow = true; at('spine', rp, [0, 0, 0]);
  }
  const conchos = []; useModel(HORSE_M);
  for (const s of [-1, 1]) for (const [x, a] of [[-0.175, 0.72], [0.262, 0.66]]) { const p = marchToSurface([x, 1.27, 0], [0, Math.cos(a), Math.sin(a) * s], 0.5), n = gradJS(p, 0.006); conchos.push(new THREE.SphereGeometry(0.0155, 18, 10).scale(1, 0.28, 1).applyQuaternion(new Q4().setFromUnitVectors(AY, _v1.set(...n))).translate(...vmad(p, n, 0.0305))); }

  /* cinch, breast collar, bridle */
  const ST = (color, w = 0.3) => ({ color, rough: 0.48, bump: 2, pat: [w, 0.15, 0.05] });
  useModel(HORSE_M);
  const ci = loopOnSurface([0.215, 1.2, 0], [0, 1, 0], [0, 0, 1], 64, 0.0065); part(strapGeo(ci.pts, ci.nr, 0.085, 0.006, true), { color: '#b9a57d', rough: 0.95, sheen: 0.4, bump: 8 });
  const bc = loopOnSurface([0.40, 1.27, 0], vnorm([1, -0.16, 0]), [0, 0, 1], 60, 0.006, -2.05, 2.05); part(strapGeo(bc.pts, bc.nr, t => 0.034 + 0.016 * Math.sin(t * Math.PI), 0.006), ST('#4f2a13'));
  { const p = marchToSurface([0.62, 1.2, 0], vnorm([1, -0.1, 0]), 0.4), n = gradJS(p, 0.006); conchos.push(new THREE.SphereGeometry(0.024, 20, 12).scale(1, 0.28, 1).applyQuaternion(new Q4().setFromUnitVectors(AY, _v1.set(...n))).translate(...vmad(p, n, 0.012))); }
  part(mergeAny(conchos), null, GMAT.steel);
  const straps = [], mid = t => (head.topAt(t) + head.botAt(t)) / 2, lp = (t, tilt, w, lift = 0.003) => { const u = vnorm(vadd(HV, vmul(HU, tilt))), L = loopOnSurface(headPt(t, mid(t), 0), u, [0, 0, 1], 48, lift, 0, TAU, 0.3); straps.push(strapGeo(L.pts, L.nr, w, 0.0042, true)); return L; };
  lp(0.715, 0.05, 0.021); lp(0.075, -0.42, 0.018);
  const side = (t, v, s) => { const p = marchToSurface(headPt(t, v, 0), [0, 0, s], 0.2), n = gradJS(p, 0.004); return [vmad(p, n, 0.0035), n]; };
  for (const s of [-1, 1]) {
    const pts = [], nr = []; for (let i = 0; i <= 18; i++) { const u = i / 18, t = lerp(0.085, 0.855, u), v = lerp(head.topAt(0.085) - 0.058, -0.038, Math.pow(u, 0.85)), [p, n] = side(t, v, s); pts.push(p); nr.push(n); }
    straps.push(strapGeo(pts, nr, 0.0165, 0.004)); for (const i of [1, 17]) conchos.length;
  }
  { const pts = [], nr = []; for (let i = 0; i <= 26; i++) { const a = (i / 26 - 0.5) * 2.5, t = 0.135, p = marchToSurface(headPt(t, head.topAt(t) - 0.07, 0), vadd(vmul(HV, Math.cos(a)), [0, 0, Math.sin(a)]), 0.2), n = gradJS(p, 0.004); pts.push(vmad(p, n, 0.003)); nr.push(n); } straps.push(strapGeo(pts, nr, 0.018, 0.004)); }
  const br = new THREE.Mesh(dress(mergeAny(straps), ST('#331a0c')), matD); br.castShadow = br.receiveShadow = true; at('head', br, [0, 0, 0]);
  const bits = []; for (const s of [-1, 1]) { const p = SADDLE.bit(s); bits.push(new THREE.TorusGeometry(0.021, 0.0034, 8, 24).translate(...p), new THREE.CylinderGeometry(0.0034, 0.0034, 0.085, 8).rotateZ(-0.25).translate(p[0] - 0.008, p[1] - 0.04, p[2]), new THREE.SphereGeometry(0.0085, 12, 8).scale(1, 1, 0.5).translate(...side(0.135, head.topAt(0.135) - 0.062, s)[0])); }
  const bm = new THREE.Mesh(mergeAny(bits), GMAT.steel); bm.castShadow = true; at('head', bm, [0, 0, 0]);

  /* stirrups: wood bent to a bow, leather-wrapped tread */
  const stirrups = [];
  for (const s of [-1, 1]) {
    const bow = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI, w = 0.058 + 0.012 * Math.cos(a * 2 + Math.PI) * 0.5; bow.push([Math.cos(a) * w, -0.028 + Math.pow(Math.sin(a), 0.8) * 0.125, 0]); }
    const g = new THREE.Group(), geo = strapGeo(bow, bow.map(p => vnorm([p[0], p[1] - 0.02, 0])), t => 0.030 + 0.030 * Math.pow(Math.abs(t * 2 - 1), 2), 0.007); dress(geo, ST('#5f3718', 0.5)); g.add(new THREE.Mesh(geo, matD), new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.012, 0.062).translate(0, -0.030, 0), leatherMat));
    g.rotation.y = Math.PI / 2; g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); const p = SADDLE.stirrup(s); at('spine', g, [p[0], p[1] + 0.03, p[2]]); stirrups.push(g);
  }
  scene.add(group);
  HORSE = { group, body, by: B, worldPos: W, hair, stats: R0.stats, stirrups, skel, matD };
}
