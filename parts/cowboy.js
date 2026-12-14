
/* =====================================================================
   The cowboy: 1.80 m. Every garment is its own distance-field model with
   its own resolution, all bound to one skeleton. Faces +x, +z = his right.
   ===================================================================== */
const COW_BONES = [
  ['root', null, [0, 0, 0]], ['hips', 'root', [0, 0.97, 0]], ['spine', 'hips', [0, 1.12, 0]], ['chest', 'spine', [0, 1.30, 0]],
  ['neck', 'chest', [-0.012, 1.50, 0]], ['head', 'neck', [0.0, 1.61, 0]], ['jaw', 'head', [0.01, 1.655, 0]]];
for (const [S, s] of [['L', -1], ['R', 1]]) {
  COW_BONES.push(
    ['clav' + S, 'chest', [0.0, 1.44, 0.03 * s]], ['uarm' + S, 'clav' + S, [-0.012, 1.425, 0.182 * s]],
    ['farm' + S, 'uarm' + S, [-0.012, 1.15, 0.262 * s]], ['hand' + S, 'farm' + S, [0.02, 0.905, 0.318 * s]],
    ['thigh' + S, 'hips', [0, 0.94, 0.095 * s]], ['shin' + S, 'thigh' + S, [0.02, 0.51, 0.105 * s]],
    ['foot' + S, 'shin' + S, [0.0, 0.09, 0.11 * s]], ['toe' + S, 'foot' + S, [0.115, 0.03, 0.114 * s]]);
  // fingers: straight in the rest pose, curled by rotation.x
  const HX = [0.052, 0.030, 0.008, -0.013], KY = [0.816, 0.811, 0.815, 0.823], LN = [0.074, 0.081, 0.076, 0.060];
  for (let f = 0; f < 4; f++) {
    const x = 0.030 + HX[f], z = 0.338 * s;
    COW_BONES.push(['f' + f + 'a' + S, 'hand' + S, [x, KY[f], z]], ['f' + f + 'b' + S, 'f' + f + 'a' + S, [x + HX[f] * 0.06, KY[f] - LN[f] * 0.46, z]], ['f' + f + 'c' + S, 'f' + f + 'b' + S, [x + HX[f] * 0.1, KY[f] - LN[f] * 0.76, z]]);
  }
  COW_BONES.push(['tha' + S, 'hand' + S, [0.060, 0.873, 0.318 * s]], ['thb' + S, 'tha' + S, [0.092, 0.838, 0.312 * s]]);
}
COW_BONES.push(['holster', 'hips', [0.0, 0.93, 0.17]]);
const COW_BI = Object.fromEntries(COW_BONES.map((d, i) => [d[0], i]));
const FINGER_LEN = [0.074, 0.081, 0.076, 0.060];
function garment(fn) {
  const keep = [prims, lofts, BONE_DEFS];
  prims = []; lofts = []; BONE_DEFS = COW_BONES; fn();
  const M = { prims, lofts, boneDefs: COW_BONES, BI: COW_BI };
  [prims, lofts, BONE_DEFS] = keep; return M;
}
function useModel(M) { prims = M.prims; lofts = M.lofts; BONE_DEFS = M.boneDefs; BI = M.BI; BONE_COUNT = M.boneDefs.length; }
const LR = [['L', -1], ['R', 1]];
function HalfBelow(y0, mn, mx, k, bone) { // removes everything below y0 inside the box
  return pushPrim({ op: 1, k, bone, glsl: '', js: (x, y, z) => y - y0 }, mn, mx);
}
// cutter: removes the half-space n·(p - c) > 0 inside a box
function Cut(c, n, mn, mx, k, bone) {
  n = vnorm(n); const d0 = vdot(c, n);
  return pushPrim({ op: 1, k, bone, glsl: '', js: (x, y, z) => d0 - (x * n[0] + y * n[1] + z * n[2]) }, mn, mx);
}

/* ---------------- torso volume, shared by the shirt and (inflated) the waistcoat ---------------- */
function torsoPrims(e, low) {
  Ell([0.004, 1.055, 0], [0.108 + e, 0.125 + e, 0.152 + e], 0.06, low ? 'hips' : 'spine');       // belly / waist
  Ell([0.010, 1.14, 0], [0.108 + e, 0.13 + e, 0.150 + e], 0.07, 'spine');
  Ell([0.002, 1.275, 0], [0.114 + e, 0.155 + e, 0.168 + e], 0.07, 'chest');                      // rib cage
  for (const [, s] of LR) {
    Ell([0.066, 1.335, 0.072 * s], [0.047 + e, 0.066 + e, 0.078 + e], 0.05, 'chest');            // pectorals
    Ell([-0.052, 1.30, 0.085 * s], [0.056 + e, 0.135 + e, 0.078 + e], 0.06, 'chest');            // lats / scapula
    Ell([-0.010, 1.415, 0.105 * s], [0.074 + e, 0.048 + e, 0.088 + e], 0.05, 'chest');           // clavicle, shoulder yoke
    Cone([-0.030, 1.497, 0.030 * s], [-0.022, 1.440, 0.150 * s], 0.045 + e, 0.036 + e, 0.05, 'chest'); // trapezius
  }
}
const SHIRT_M = garment(() => {
  CUR_MAT = 'body'; torsoPrims(0, true);
  Ell([0.0, 0.985, 0], [0.114, 0.07, 0.158], 0.03, 'hips');
  for (const [S, s] of LR) {
    CUR_MAT = 'sleeve';
    Ell([-0.012, 1.408, 0.182 * s], [0.064, 0.064, 0.056], 0.045, 'uarm' + S);                             // deltoid
    Cone([-0.012, 1.405, 0.190 * s], [-0.014, 1.29, 0.224 * s], 0.060, 0.058, 0.04, 'uarm' + S);
    Cone([-0.014, 1.30, 0.222 * s], [-0.012, 1.15, 0.262 * s], 0.058, 0.051, 0.035, 'uarm' + S);
    Cone([-0.012, 1.15, 0.262 * s], [0.004, 1.03, 0.289 * s], 0.051, 0.051, 0.03, 'farm' + S);
    Cone([0.004, 1.03, 0.289 * s], [0.015, 0.955, 0.306 * s], 0.051, 0.043, 0.022, 'farm' + S);             // bloused above the cuff
    CUR_MAT = 'cuff';
    Cone([0.0165, 0.943, 0.3085 * s], [0.020, 0.912, 0.316 * s], 0.0385, 0.0375, 0.006, 'farm' + S);
  }
  CUR_MAT = 'collar';
  Cone([-0.014, 1.492, 0], [-0.006, 1.522, 0], 0.071, 0.066, 0.012, 'neck');
  pushPrim({ op: 1, k: 0.004, bone: 'neck', glsl: '', js: (x, y, z) => (1.532 - 0.20 * x + 0.02 * smoothstep(0.02, 0.07, x) * 0 - y) * 0.97 }, [-0.12, 1.50, -0.12], [0.12, 1.62, 0.12]); // band collar, cut open at the top
});
const VEST_Z = y => 0.016 + 0.088 * smoothstep(1.245, 1.47, y) + 0.030 * smoothstep(1.06, 0.97, y);     // half-width of the front opening
const VEST_M = garment(() => {
  CUR_MAT = 'vest'; torsoPrims(0.0105, true);
  Ell([0.0, 0.985, 0], [0.126, 0.07, 0.169], 0.03, 'hips');
  CUR_MAT = 'edge';
  // front opening (variable width wedge), neck, arm holes, hem
  pushPrim({ op: 1, k: 0.006, bone: 'chest', glsl: '', js: (x, y, z) => Math.max((Math.abs(z) - VEST_Z(y)) * 0.93, 0.02 - x) }, [0.02, 0.86, -0.14], [0.2, 1.56, 0.14]);
  Ell([-0.010, 1.515, 0], [0.085, 0.062, 0.083], 0.008, 'chest', undefined, 1);
  for (const [S, s] of LR) pushPrim({ op: 1, k: 0.008, bone: 'uarm' + S, glsl: '', js: (x, y, z) => Math.max(sdEllJS(x + 0.008, y - 1.385, 0, 0.083, 0.128, 1), (0.128 + 0.022 * smoothstep(1.36, 1.46, y)) - z * s) }, [-0.10, 1.25, s > 0 ? 0.12 : -0.3], [0.085, 1.55, s > 0 ? 0.3 : -0.12]);
  pushPrim({ op: 1, k: 0.004, bone: 'hips', glsl: '', js: (x, y, z) => y - (0.985 - 0.035 * smoothstep(0.03, 0.12, x) * smoothstep(0.12, 0.03, Math.abs(z))) }, [-0.2, 0.8, -0.2], [0.2, 0.985, 0.2]);
});
const JEANS_M = garment(() => {
  CUR_MAT = 'jeans';
  Ell([-0.004, 0.965, 0], [0.111, 0.085, 0.157], 0.05, 'hips');
  for (const [S, s] of LR) {
    Ell([-0.048, 0.915, 0.068 * s], [0.082, 0.083, 0.081], 0.045, 'hips');                              // seat
    Ell([0.0, 0.90, 0.112 * s], [0.088, 0.10, 0.066], 0.05, 'thigh' + S);                              // outer hip
    Cone([0.004, 0.885, 0.092 * s], [0.016, 0.70, 0.100 * s], 0.090, 0.074, 0.05, 'thigh' + S);
    Cone([0.016, 0.70, 0.100 * s], [0.018, 0.52, 0.105 * s], 0.074, 0.060, 0.04, 'thigh' + S);
    Ell([0.030, 0.508, 0.105 * s], [0.050, 0.055, 0.050], 0.03, 'shin' + S);                            // knee
    Cone([0.012, 0.505, 0.105 * s], [0.000, 0.385, 0.108 * s], 0.058, 0.0665, 0.035, 'shin' + S);       // calf, bagging over the boot
    Cone([0.000, 0.385, 0.108 * s], [0.0, 0.335, 0.109 * s], 0.0665, 0.056, 0.02, 'shin' + S);
  }
  Ell([0.066, 0.885, 0], [0.035, 0.065, 0.032], 0.03, 'hips');
  CUR_MAT = 'band';
  Ell([-0.001, 1.008, 0], [0.119, 0.020, 0.161], 0.008, 'hips');
});
const BOOT_TOP = (x, z, s) => 0.372 + 0.034 * Math.pow(Math.abs(x - 0.0) / 0.066, 2) ;                  // scalloped: high front and back
const BOOTS_M = garment(() => {
  for (const [S, s] of LR) {
    CUR_MAT = 'shaft';
    Cone([0.0, 0.415, 0.109 * s], [-0.001, 0.25, 0.110 * s], 0.0715, 0.061, 0.02, 'shin' + S);
    Cone([-0.001, 0.25, 0.110 * s], [0.000, 0.125, 0.110 * s], 0.060, 0.046, 0.03, 'shin' + S);
    CUR_MAT = 'vamp';
    Cone([-0.030, 0.080, 0.110 * s], [0.030, 0.082, 0.110 * s], 0.037, 0.041, 0.035, 'foot' + S);        // heel counter / ankle
    Cone([0.020, 0.072, 0.111 * s], [0.090, 0.047, 0.113 * s], 0.043, 0.037, 0.03, 'foot' + S);          // instep
    Ell([0.090, 0.038, 0.114 * s], [0.060, 0.030, 0.0455], 0.025, 'foot' + S);                           // ball
    Cone([0.125, 0.033, 0.115 * s], [0.183, 0.026, 0.1155 * s], 0.031, 0.0135, 0.02, 'toe' + S);         // pointed toe
    CUR_MAT = 'sole';
    Ell([0.095, 0.011, 0.114 * s], [0.103, 0.0085, 0.047], 0.005, 'foot' + S);
    Cone([-0.052, 0.036, 0.110 * s], [-0.046, 0.0, 0.110 * s], 0.0345, 0.027, 0.006, 'foot' + S);        // underslung heel
    CUR_MAT = 'shaft';
    pushPrim({ op: 1, k: 0.003, bone: 'shin' + S, glsl: '', js: (x, y, z) => BOOT_TOP(x, z, s) - y }, [-0.1, 0.37, s > 0 ? 0.02 : -0.2], [0.1, 0.55, s > 0 ? 0.2 : -0.02]);
    Cone([0.0, 0.46, 0.109 * s], [0.0, 0.360, 0.109 * s], 0.0665, 0.061, 0.003, 'shin' + S, undefined, 1);  // hollow mouth
  }
  CUR_MAT = 'sole';
  HalfBelow(0.0, [-0.2, -0.1, -0.25], [0.3, 0.02, 0.25], 0.002, 'footR');
});
const GLOVES_M = garment(() => {
  for (const [S, s] of LR) {
    const g = (n) => 'f' + n + S, B = Object.fromEntries(COW_BONES.map(b => [b[0], b[2]]));
    CUR_MAT = 'glove';
    const z = 0.333 * s, ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    Cone([0.020, 0.925, 0.3145 * s], [0.023, 0.895, 0.3205 * s], 0.0335, 0.029, 0.012, 'hand' + S, [1, 1, 0.84]);  // wrist
    Cone([0.044, 0.872, 0.327 * s], [0.074, 0.822, 0.3355 * s], 0.0205, 0.0155, 0.018, 'hand' + S);              // index metacarpal
    Cone([0.012, 0.872, 0.327 * s], [0.018, 0.822, 0.3355 * s], 0.0205, 0.0140, 0.018, 'hand' + S);              // little finger side
    Cone([0.028, 0.872, 0.326 * s], [0.048, 0.818, 0.3355 * s], 0.0215, 0.0155, 0.018, 'hand' + S);
    Cone([0.030, 0.876, 0.3215 * s], [0.067, 0.853, 0.3125 * s], 0.0185, 0.0165, 0.016, 'hand' + S);             // thenar pad
    for (let f = 0; f < 4; f++) {
      const a = B['f' + f + 'a' + S], b = B['f' + f + 'b' + S], c = B['f' + f + 'c' + S], r = [0.0104, 0.0108, 0.0103, 0.0090][f];
      const tip = [c[0] + (c[0] - b[0]), c[1] - FINGER_LEN[f] * 0.16, c[2]];
      Ell([a[0], a[1] + 0.002, a[2] + 0.003 * s], [r * 1.12, 0.013, r * 1.05], 0.008, 'hand' + S);               // knuckle
      Cone(a, b, r * 1.04, r, 0.0035, 'f' + f + 'a' + S);
      Cone(b, c, r * 1.02, r * 0.95, 0.0035, 'f' + f + 'b' + S);
      Cone(c, tip, r * 0.96, r * 0.84, 0.0035, 'f' + f + 'c' + S);
    }
    const t0 = B['tha' + S], t1 = B['thb' + S];
    Cone(t0, t1, 0.0150, 0.0122, 0.010, 'tha' + S);
    Cone(t1, [t1[0] + 0.014, t1[1] - 0.031, t1[2] - 0.001 * s], 0.0122, 0.0098, 0.004, 'thb' + S);
    CUR_MAT = 'gauntlet';                                                                                     // flared cuff over the sleeve
    Cone([0.0185, 0.928, 0.3125 * s], [0.0105, 0.992, 0.2985 * s], 0.0420, 0.0545, 0.004, 'farm' + S);
    Cone([0.0185, 0.928, 0.3125 * s], [0.0105, 0.992, 0.2985 * s], 0.0385, 0.0510, 0.002, 'farm' + S, undefined, 1);
    Cut([0.0105, 0.990, 0.2985 * s], [-0.11, 0.97, -0.21 * s], [-0.08, 0.97, s > 0 ? 0.2 : -0.42], [0.1, 1.1, s > 0 ? 0.42 : -0.2], 0.002, 'farm' + S);
  }
});

/* ---------------- head: sculpted at ~2 mm ---------------- */
const EYE_C = s => [0.0705, 1.6985, 0.0339 * s], EYE_R = 0.0124;
const HEAD_M = garment(() => {
  CUR_MAT = 'skin';
  Ell([-0.018, 1.728, 0], [0.094, 0.080, 0.0755], 0.02, 'head');                                   // cranium
  Ell([0.036, 1.737, 0], [0.049, 0.052, 0.0585], 0.035, 'head');                                   // forehead
  Ell([0.036, 1.668, 0], [0.050, 0.062, 0.0515], 0.035, 'head');                                   // maxilla
  Ell([-0.040, 1.668, 0], [0.052, 0.052, 0.056], 0.035, 'head');                                   // occiput / nape
  for (const [S, s] of LR) {
    Cone([0.000, 1.664, 0.0575 * s], [0.006, 1.6295, 0.0535 * s], 0.0135, 0.0135, 0.025, 'head');   // ramus
    Cone([0.006, 1.6275, 0.0525 * s], [0.0705, 1.5955, 0.0165 * s], 0.0140, 0.0145, 0.024, 'head'); // jaw line
    Ell([0.020, 1.645, 0.0520 * s], [0.026, 0.027, 0.011], 0.025, 'head');                          // masseter
    Cone([0.0655, 1.6745, 0.0430 * s], [0.018, 1.6830, 0.0655 * s], 0.0115, 0.0080, 0.034, 'head'); // zygomatic arch
    Cone([0.0815, 1.7150, 0.0130 * s], [0.0600, 1.7165, 0.0495 * s], 0.0105, 0.0090, 0.014, 'head'); // brow ridge
    Ell([0.047, 1.7290, 0.0630 * s], [0.028, 0.026, 0.0085], 0.030, 'head', undefined, 1);          // temple
    Ell([0.049, 1.6420, 0.0600 * s], [0.022, 0.018, 0.0080], 0.030, 'head', undefined, 1);          // hollow cheek
    Ell([0.056, 1.6560, 0.0380 * s], [0.021, 0.021, 0.0165], 0.026, 'head');                        // cheek pad
    const e = EYE_C(s);
    Ell([e[0] + 0.021, e[1] + 0.001, e[2] + 0.001 * s], [0.0175, 0.0125, 0.0165], 0.012, 'head', undefined, 1); // orbit
  }
  Ell([0.0755, 1.5925, 0], [0.0165, 0.0150, 0.0195], 0.018, 'head');                               // chin
  Ell([0.0930, 1.6100, 0], [0.0080, 0.0045, 0.0170], 0.010, 'head', undefined, 1);                 // mentolabial fold
  Ell([0.030, 1.6080, 0], [0.050, 0.022, 0.034], 0.025, 'head');                                   // floor of the mouth
  // nose
  Cone([0.0830, 1.7060, 0], [0.1060, 1.6720, 0], 0.0082, 0.0090, 0.010, 'head');
  Ell([0.0965, 1.6890, 0], [0.0085, 0.0100, 0.0075], 0.008, 'head');                               // dorsal hump
  Ell([0.1070, 1.6665, 0], [0.0108, 0.0098, 0.0112], 0.007, 'head');                               // tip
  for (const [, s] of LR) Ell([0.0940, 1.6635, 0.0122 * s], [0.0112, 0.0088, 0.0072], 0.006, 'head'); // alae
  for (const [, s] of LR) Ell([0.0985, 1.6565, 0.0070 * s], [0.0066, 0.0042, 0.0038], 0.0025, 'head', undefined, 1); // nostrils
  // mouth
  Ell([0.0745, 1.6350, 0], [0.0190, 0.0230, 0.0300], 0.016, 'head');                               // muzzle
  CUR_MAT = 'lips';
  Ell([0.0905, 1.6373, 0], [0.0070, 0.0040, 0.0195], 0.0050, 'head', basis([1, -0.15, 0], [0.15, 1, 0]));
  Ell([0.0885, 1.6275, 0], [0.0074, 0.0050, 0.0175], 0.0055, 'head', basis([1, 0.2, 0], [-0.2, 1, 0]));
  CUR_MAT = 'skin';
  Ell([0.0985, 1.6322, 0], [0.0130, 0.0011, 0.0250], 0.0022, 'head', undefined, 1);                // parting line
  for (const [, s] of LR) {
    Cone([0.0905, 1.6600, 0.0215 * s], [0.0755, 1.6260, 0.0345 * s], 0.0026, 0.0024, 0.009, 'head', undefined, 1); // nasolabial fold
    // lids: a shell round the eyeball, split by the palpebral fissure
    const e = EYE_C(s), out = vnorm([1, 0, 0.30 * s]), up = [0, 1, 0], al = vnorm(vcross(up, out));
    Ell(e, [0.0146, 0.0146, 0.0146], 0.0035, 'head');
    Ell(vadd(e, [0.0035, 0.0105, 0.001 * s]), [0.0125, 0.0050, 0.0165], 0.005, 'head');             // heavy upper fold
    Ell(vadd(e, [0.0015, -0.0130, 0.001 * s]), [0.0105, 0.0035, 0.0140], 0.006, 'head');            // bag under the eye
    Ell(vadd(vmul(out, 0.0135), vadd(e, [0, -0.0002, 0])), [0.0110, 0.0052, 0.0133], 0.0016, 'head', [out, vnorm(vadd(up, vmul(al, 0.08 * s))), al], 1);
    Ell(e, [0.0119, 0.0119, 0.0119], 0.0006, 'head', undefined, 1);
    // ears
    const ea = basis([-0.18, 1, 0.06 * s], [1, 0.18, 0]), ec = [-0.010, 1.688, 0.0775 * s];
    Ell(ec, [0.0315, 0.0180, 0.0068], 0.006, 'head', ea);
    Ell(vadd(ec, [0.003, 0.0035, 0.0062 * s]), [0.0215, 0.0105, 0.0058], 0.0035, 'head', ea, 1);
    Ell(vadd(ec, [0.0085, -0.004, 0.001 * s]), [0.0085, 0.0040, 0.0052], 0.003, 'head', ea);        // tragus
    Ell(vadd(ec, [0.004, -0.0275, -0.001 * s]), [0.0085, 0.0085, 0.0045], 0.006, 'head', ea);       // lobe
  }
  // neck
  Cone([-0.022, 1.455, 0], [-0.016, 1.635, 0], 0.0570, 0.0500, 0.03, 'neck');
  for (const [, s] of LR) Cone([-0.020, 1.640, 0.0500 * s], [0.034, 1.470, 0.0160 * s], 0.0140, 0.0110, 0.018, 'neck');
  Ell([0.0395, 1.556, 0], [0.0105, 0.0150, 0.0105], 0.012, 'neck');                                // Adam's apple
});
CUR_MAT = null;

/* ---------------- colouring ---------------- */
const CC = { shirt: C('#b9ab92'), vest: C('#3b2517'), vestEdge: C('#20130b'), jeans: C('#26364f'), boot: C('#4a2814'), bootTop: C('#6b3d1e'), sole: C('#1d1410'),
  glove: C('#8a5f38'), skin: C('#a87f68'), skinRed: C('#9c604e'), lips: C('#8a5a4c'), hair: C('#38261a') };
const foldN = (x, y, z) => 1 - Math.abs(vnoise(x, y, z) * 2 - 1);                                  // ridged noise: creases
function colorShirt(q, o) {
  const { x, y, z, near, tag } = q, mat = tag >= 0 ? ['body', 'sleeve', 'collar'][tag] : near && near.mat;
  o.c.copy(CC.shirt); o.rough = 0.9; o.sheen = 0.5; o.bump = 1;
  o.pat[1] = 0.25 + 0.35 * smoothstep(1.2, 0.95, y) * (mat === 'sleeve' || mat === 'cuff' ? 1 : 0.3);
  o.pat[2] = 0.05;
  if (mat === 'body' && x > 0.03) o.pat[2] = Math.abs(Math.abs(z) - 0.0135);                        // placket
  o.breath = mat === 'body' && y > 1.05 ? 0.6 : 0;
}
function shirtFolds(q) {
  const { x, y, z } = q, az = Math.abs(z), mat = q.near && q.near.mat;
  if (mat === 'cuff' || mat === 'collar') return 0;
  if (mat === 'sleeve' || az > 0.2) {
    const el = Math.exp(-(((y - 1.15) / 0.075) ** 2)), cu = Math.exp(-(((y - 0.985) / 0.045) ** 2)), sh = Math.exp(-(((y - 1.36) / 0.06) ** 2));
    const a = foldN(x * 9 + 3, y * 34 + x * 16 * Math.sign(z), z * 10), b = foldN(x * 34, y * 9, z * 34 + 4);
    return (a - 0.62) * (0.0105 * el + 0.0035 + 0.006 * sh) + (b - 0.6) * 0.0085 * cu;
  }
  return (foldN(x * 11, y * 15 + z * 12, z * 13 + 2) - 0.6) * 0.0075 * smoothstep(1.45, 1.3, y);
}
function colorVest(q, o) {
  const { x, y, z } = q; o.c.copy(CC.vest);
  const e = x > 0.03 ? Math.abs(Math.abs(z) - VEST_Z(y)) : 0.05, hem = Math.abs(y - (0.985 - 0.035 * smoothstep(0.03, 0.12, x) * smoothstep(0.12, 0.03, Math.abs(z))));
  o.pat[2] = Math.min(e, hem, 0.05); o.pat[0] = 0.25 + 0.5 * smoothstep(0.012, 0.0, Math.min(e, hem)); o.pat[1] = 0.22;
  o.rough = 0.56; o.sheen = 0.12; o.bump = 2; o.breath = 0.6;
}
const vestFolds = q => (foldN(q.x * 9 + 5, q.y * 13 + q.z * 8, q.z * 10) - 0.62) * 0.0055 * smoothstep(1.46, 1.3, q.y);
function colorJeans(q, o) {
  const { x, y, z } = q, s = Math.sign(z) || 1, az = Math.abs(z);
  o.c.copy(CC.jeans); o.rough = 0.9; o.sheen = 0.3; o.bump = 5;
  const thighFront = smoothstep(0.0, 0.06, x) * smoothstep(0.92, 0.82, y) * smoothstep(0.42, 0.5, y), seat = smoothstep(-0.07, -0.12, x) * smoothstep(0.80, 0.9, y);
  o.pat[0] = 0.12 + 0.62 * thighFront + 0.4 * seat; o.pat[1] = 0.15 + 0.6 * smoothstep(0.62, 0.36, y);
  let seam = 0.05;
  if (az > 0.1) seam = Math.min(seam, Math.abs(x - 0.004) + (y > 0.99 ? 0.05 : 0));                   // outer seam
  if (x > 0.05 && y > 0.82) seam = Math.min(seam, az + 0.0005);                                       // fly
  if (x < -0.05 && y > 0.80) seam = Math.min(seam, az, Math.abs(y - 0.955 - az * 0.22));               // yoke and rise
  if (x < -0.04 && y > 0.82 && y < 0.95) { const u = Math.abs(az - 0.078) - 0.034, v = Math.abs(y - 0.888) - 0.038; seam = Math.min(seam, Math.abs(Math.max(u, v))); } // back pockets
  if (x > 0.03 && y > 0.90) seam = Math.min(seam, Math.abs(Math.hypot((az - 0.135) / 0.055, (y - 1.0) / 0.06) - 1) * 0.055);                                          // front pockets
  o.pat[2] = seam;
}
function jeansFolds(q) {
  const { x, y, z } = q, s = Math.sign(z) || 1;
  const kn = Math.exp(-(((y - 0.50) / 0.06) ** 2)) * smoothstep(0.03, -0.03, x), kn2 = Math.exp(-(((y - 0.47) / 0.07) ** 2)), hip = Math.exp(-(((y - 0.86) / 0.05) ** 2)) * smoothstep(-0.02, 0.05, x), bt = Math.exp(-(((y - 0.385) / 0.05) ** 2));
  const a = foldN(x * 10, y * 40 + x * 12, z * 10 + 7), b = foldN(x * 14, y * 26 - Math.abs(z) * 30, z * 9), c = foldN(x * 12 + 9, y * 46 + z * 14, z * 12);
  return (a - 0.6) * (0.010 * kn + 0.004 * kn2) + (b - 0.6) * 0.009 * hip + (c - 0.55) * 0.012 * bt + (foldN(x * 9, y * 8, z * 9) - 0.6) * 0.003;
}
function colorBoots(q, o) {
  const { x, y, z, near, tag } = q, mat = tag > 0 ? 'sole' : tag === 0 ? 'vamp' : near && near.mat, s = Math.sign(z) || 1, dz = Math.abs(z) - 0.11;
  o.rough = 0.42; o.sheen = 0.05; o.bump = 2;
  if (mat === 'sole' || (y < 0.014 && tag !== 0)) { if (tag === 2) { o.c.copy(CC.sole).multiplyScalar(1.1 + 0.35 * smoothstep(0.35, 0.6, Math.abs(y / 0.0052 - Math.floor(y / 0.0052) - 0.5) * 2)); o.rough = 0.6; o.pat[1] = 0.4; o.pat[2] = 0.05; return; } o.c.copy(CC.sole); o.rough = 0.75; o.pat[1] = 0.8; o.pat[2] = 0.05; return; }
  const top = BOOT_TOP(x, z, s), line = 0.158 + 0.035 * smoothstep(0.0, 0.06, Math.abs(x)) ;
  o.c.copy(y > line ? CC.bootTop : CC.boot);
  o.pat[0] = 0.15 + 0.5 * smoothstep(0.13, 0.19, x) + 0.25 * smoothstep(0.02, 0, Math.abs(y - 0.12)); o.pat[1] = 0.25 + 0.65 * smoothstep(0.16, 0.0, y);
  let seam = Math.min(0.05, Math.abs(y - line), Math.abs(x) + 0.0002, Math.abs(y - top + 0.004));
  if (y > 0.2 && y < 0.36) { // stitched western pattern on the shaft
    const u = Math.abs(Math.abs(dz) - 0.0) > 0.02 ? x : 1, w = 0.030 * Math.cos((y - 0.28) / 0.08 * 1.45);
    if (u !== 1) seam = Math.min(seam, Math.abs(Math.abs(u) - Math.abs(w)), Math.abs(Math.abs(u) - Math.abs(w) * 0.6));
  }
  if (y < 0.10 && x > 0.06) seam = Math.min(seam, Math.abs(Math.hypot(x - 0.125, dz * 1.2) - 0.028));   // toe stitch
  o.pat[2] = y < line ? Math.min(seam, Math.abs(y - 0.021)) : seam;
}
function bootFolds(q) { const { x, y } = q; const an = Math.exp(-(((y - 0.135) / 0.034) ** 2)), v = Math.exp(-(((x - 0.095) / 0.022) ** 2)) * smoothstep(0.03, 0.055, y) * (y < 0.11 ? 1 : 0); return (foldN(x * 12, y * 60, q.z * 10) - 0.6) * 0.0055 * an + (foldN(x * 75, y * 12, q.z * 10 + 3) - 0.6) * 0.0028 * v; }
function colorGloves(q, o) {
  const { x, y, z, near } = q; o.c.copy(CC.glove); o.rough = 0.66; o.sheen = 0.1; o.bump = 2;
  const g = near && near.mat === 'gauntlet'; if (g) o.c.multiplyScalar(0.82);
  o.pat[0] = 0.2 + (y < 0.85 ? 0.28 : 0); o.pat[1] = 0.18; o.pat[2] = g ? Math.min(Math.abs(y - 0.984), Math.abs(y - 0.936)) : 0.05;
  if (!g && y < 0.885 && y > 0.825 && Math.abs(z) > 0.338) o.pat[2] = Math.min(Math.abs(x - 0.030), Math.abs(x - 0.046), Math.abs(x - 0.014)) + 0.0002; // three points on the back
}
const gloveFolds = q => (foldN(q.x * 30, q.y * 70, q.z * 30) - 0.6) * 0.0012;
// > 0 inside the hair: temples, sideburns in front of the ear, nape
function hairLine(x, y, az) {
  if (az > 0.0800 && y < 1.712 && x < 0.016 || az > 0.064 && Math.hypot((x + 0.004) / 0.017, (y - 1.676) / 0.030) < 1) return -1;
  const xh = 0.050 * smoothstep(1.728, 1.752, y) + lerp(0.022, 0.0, smoothstep(1.728, 1.752, y)) * smoothstep(1.664, 1.669, y) - 0.02 * smoothstep(1.669, 1.664, y), low = y - (1.640 - Math.max(0, -x - 0.02) * 0.45);
  return Math.min(xh - x, low);
}
function colorHead(q, o) {
  const { x, y, z, near } = q, az = Math.abs(z); o.c.copy(CC.skin); o.rough = 0.52; o.sheen = 0.06; o.bump = 3;
  const mot = fbmJS(x * 60, y * 60, z * 60, 3); o.c.multiplyScalar(0.90 + 0.20 * mot); const red = Math.max(Math.exp(-((x - 0.116) ** 2 + (y - 1.661) ** 2 + z * z) / 0.00040), 0.8 * Math.exp(-((x - 0.076) ** 2 * 0.6 + (y - 1.670) ** 2 + (az - 0.044) ** 2) / 0.00048), x < 0.012 && az > 0.080 && y > 1.64 && y < 1.71 ? 0.8 : 0);
  o.c.lerp(CC.skinRed, red * 0.34);
  const mouth = 1.6195 - 1.6 * az * az, lips = smoothstep(0.094, 0.099, x) * smoothstep(0.027, 0.021, az) * smoothstep(0.0016, 0, y - mouth - 0.0108 * (1 - (az / 0.028) ** 2) + 0.0012 * Math.exp(-((az / 0.004) ** 2))) * smoothstep(0.0020, 0, mouth - 0.0125 * (1 - (az / 0.027) ** 2) - y);
  o.c.lerp(CC.lips, 0.62 * lips); o.rough -= 0.10 * lips;
  const e = EYE_C(Math.sign(z) || 1), de = Math.hypot(x - e[0] - 0.006, (y - e[1]) * 1.15, z - e[2]);
  o.c.multiplyScalar(lerp(0.66, 1, smoothstep(0.010, 0.024, de)));
  o.c.multiplyScalar(1 - 0.22 * smoothstep(1.735, 1.75, y));                                         // paler under the hat line kept subtle
  // beard shadow: jaw, chin, upper lip, down the neck
  const jaw = smoothstep(1.646, 1.622, y - 0.22 * Math.max(0, az - 0.030)) * smoothstep(1.525, 1.570, y) * smoothstep(-0.022, 0.0, x);
  const lip = smoothstep(0.036, 0.028, az) * smoothstep(1.647, 1.642, y) * smoothstep(0.07, 0.08, x);
  let st = Math.max(jaw, lip); st *= 1 - 0.9 * lips; o.pat[0] = st * 0.9;
  const hl = hairLine(x, y, az); if (hl > 0) { o.c.lerp(CC.hair, 0.86 * smoothstep(0, 0.006, hl + (vnoise(x * 400, y * 90, z * 400) - 0.5) * 0.005)); o.rough = 0.8; o.pat[0] = 0.9; }
  let ln = 0;
  if (y > 1.722 && x > 0.04) ln -= Math.max(0, Math.cos((y + Math.sin(z * 40) * 0.0012 - 1.733) / 0.0078 * TAU) - 0.72) * 1.5 * smoothstep(0.052, 0.03, az);
  if (az > 0.047 && az < 0.064 && Math.abs(y - 1.697) < 0.014) ln -= Math.max(0, Math.cos(Math.atan2(y - 1.697, az - 0.036) * 11) - 0.6) * 0.8;
  if (az < 0.010 && y > 1.704 && y < 1.722 && x > 0.07) ln -= Math.max(0, Math.cos((az - 0.0055) / 0.0055 * Math.PI) - 0.5) * 1.6;
  o.pat[2] = ln;
}
