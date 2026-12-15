
/* =====================================================================
   Wild animals: mule deer, jackrabbits, coyotes and bison sculpted with the
   same distance-field engine as the horse, each on its own small skeleton,
   plus quail and a pair of soaring vultures.
   One model per species, many individuals; near and far versions of each mesh.
   ===================================================================== */
const ANIMALS = [], HERDS = [], BIRDS = [], WILD = { kinds: {}, kills: 0, shots: 0, noise: 0, t: 0, ready: false };
function beast(S, fn) { // skeleton from joint positions, legs from radii, then the species' own volumes
  const D = [['root', null, [0, 0, 0]]], add = (n, p, a) => D.push([n, p, a.length === 3 ? a : [a[0], a[1], 0]]);
  add('hips', 'root', S.hips); add('spine', 'hips', S.spine); add('chest', 'spine', S.chest); add('neck1', 'chest', S.neck1); add('neck2', 'neck1', S.neck2); add('head', 'neck2', S.head); S.tail.forEach((p, i) => add('tail' + (i + 1), i ? 'tail' + i : 'hips', p));
  for (const [X, s] of LR) { add('ear' + X, 'head', [S.ear[0], S.ear[1], S.ear[2] * s]); ['scap', 'fore', 'fcan', 'fhoof'].forEach((n, i) => add(n + X, i ? ['scap', 'fore', 'fcan'][i - 1] + X : 'chest', [...S.fl[i], S.fz * s])); ['fem', 'tib', 'hcan', 'hhoof'].forEach((n, i) => add(n + X, i ? ['fem', 'tib', 'hcan'][i - 1] + X : 'hips', [...S.hl[i], S.hz * s])); }
  const keep = [prims, lofts, BONE_DEFS]; prims = []; lofts = []; BONE_DEFS = D; CUR_MAT = null;
  const E = (b, x, y, z, rx, ry, rz, k, a = 0) => { const ax = [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]]; if (z === 0) return Ell([x, y, 0], [rx, ry, rz], k, b, ax); for (const [X, s] of LR) Ell([x, y, z * s], [rx, ry, rz], k, b.replace('*', X), ax); };
  const N = (b, A, B, r0, r1, k, z0 = 0, z1 = z0, sq) => { if (!z0 && !z1) return Cone([...A, 0], [...B, 0], r0, r1, k, b, sq); for (const [X, s] of LR) Cone([...A, z0 * s], [...B, z1 * s], r0, r1, k, b.replace('*', X), sq); };
  const leg = (J, r, z, f) => { const [a, b, c, d] = f ? ['scap*', 'fore*', 'fcan*', 'fhoof*'] : ['fem*', 'tib*', 'hcan*', 'hhoof*']; void a; N(b, J[1], J[2], r[0], r[1], r[1] * 0.9, z); E(c, J[2][0], J[2][1], z, r[1] * 1.12, r[1] * 1.35, r[1] * 1.05, r[1] * 0.5); N(c, J[2], J[3], r[1] * 0.86, r[2], r[2] * 0.7, z); E(c, J[3][0] - r[2] * 0.15, J[3][1], z, r[2] * 1.25, r[2] * 1.2, r[2] * 1.15, r[2] * 0.6); CUR_MAT = 'hoof'; const T = J[4]; N(d, J[3], [T[0] - r[2] * 0.25, T[1] + r[2] * 1.05], r[2] * 0.95, r[2] * 1.12, r[2] * 0.7, z); E(d, T[0] + r[2] * 0.3, T[1] + r[2] * 0.62, z, r[2] * (S.paw ? 1.9 : 1.6), r[2] * 0.66, r[2] * (S.paw ? 1.35 : 1.15), r[2] * 0.5); CUR_MAT = null; };
  leg(S.fl, S.fr, S.fz, true); leg(S.hl, S.hr, S.hz, false); fn(E, N);
  const M = { prims, lofts, boneDefs: D, BI: Object.fromEntries(D.map((d, i) => [d[0], i])) }; [prims, lofts, BONE_DEFS] = keep; return M;
}
const DEER_S = { hips: [-0.40, 0.93], spine: [-0.05, 0.90], chest: [0.24, 0.88], neck1: [0.36, 0.97], neck2: [0.48, 1.16], head: [0.59, 1.35], ear: [0.575, 1.405, 0.045], tail: [[-0.60, 0.97], [-0.665, 0.87]], fz: 0.085, hz: 0.088,
  fl: [[0.27, 0.95], [0.20, 0.67], [0.25, 0.375], [0.243, 0.10], [0.275, 0]], hl: [[-0.43, 0.90], [-0.29, 0.67], [-0.545, 0.445], [-0.53, 0.11], [-0.50, 0]], fr: [0.052, 0.0255, 0.0185], hr: [0.066, 0.0265, 0.0185] };
const COYO_S = { hips: [-0.30, 0.52], spine: [-0.03, 0.52], chest: [0.20, 0.51], neck1: [0.28, 0.57], neck2: [0.36, 0.655], head: [0.43, 0.73], ear: [0.425, 0.775, 0.036], tail: [[-0.41, 0.54], [-0.50, 0.46], [-0.56, 0.35]], fz: 0.052, hz: 0.056, paw: true,
  fl: [[0.20, 0.55], [0.145, 0.375], [0.185, 0.205], [0.18, 0.052], [0.205, 0]], hl: [[-0.31, 0.50], [-0.21, 0.35], [-0.385, 0.215], [-0.365, 0.052], [-0.34, 0]], fr: [0.033, 0.0195, 0.0155], hr: [0.042, 0.0190, 0.0155] };
const HARE_S = { hips: [-0.13, 0.17], spine: [-0.03, 0.19], chest: [0.08, 0.17], neck1: [0.115, 0.195], neck2: [0.14, 0.225], head: [0.165, 0.255], ear: [0.160, 0.295, 0.016], tail: [[-0.225, 0.165]], fz: 0.034, hz: 0.052, paw: true,
  fl: [[0.085, 0.175], [0.055, 0.12], [0.085, 0.065], [0.080, 0.019], [0.094, 0]], hl: [[-0.12, 0.17], [-0.03, 0.115], [-0.165, 0.062], [-0.080, 0.018], [-0.062, 0]], fr: [0.0165, 0.0115, 0.0100], hr: [0.036, 0.0130, 0.0110] };
const BISON_S = { hips: [-0.75, 1.22], spine: [-0.10, 1.20], chest: [0.42, 1.15], neck1: [0.74, 1.17], neck2: [0.92, 1.12], head: [1.06, 1.06], ear: [1.03, 1.06, 0.19], tail: [[-1.08, 1.27], [-1.15, 1.02], [-1.16, 0.78]], fz: 0.185, hz: 0.175,
  fl: [[0.50, 1.20], [0.40, 0.76], [0.48, 0.43], [0.47, 0.125], [0.52, 0]], hl: [[-0.74, 1.14], [-0.56, 0.80], [-0.87, 0.53], [-0.85, 0.135], [-0.80, 0]], fr: [0.120, 0.066, 0.047], hr: [0.145, 0.060, 0.046] };
const PRONG_S = { hips: [-0.37, 0.88], spine: [-0.04, 0.86], chest: [0.24, 0.84], neck1: [0.34, 0.94], neck2: [0.45, 1.12], head: [0.56, 1.28], ear: [0.55, 1.33, 0.043], tail: [[-0.55, 0.92], [-0.62, 0.84]], fz: 0.075, hz: 0.080,
  fl: [[0.26, 0.90], [0.19, 0.62], [0.245, 0.35], [0.238, 0.09], [0.27, 0]], hl: [[-0.40, 0.86], [-0.27, 0.62], [-0.50, 0.41], [-0.49, 0.10], [-0.46, 0]], fr: [0.042, 0.021, 0.0155], hr: [0.050, 0.022, 0.0155] };
const ARMA_S = { hips: [-0.26, 0.21], spine: [-0.02, 0.20], chest: [0.18, 0.19], neck1: [0.24, 0.185], neck2: [0.29, 0.16], head: [0.37, 0.135], ear: [0.35, 0.19, 0.028], tail: [[-0.35, 0.19], [-0.48, 0.15], [-0.62, 0.11]], fz: 0.095, hz: 0.10, paw: true,
  fl: [[0.18, 0.19], [0.14, 0.12], [0.18, 0.06], [0.175, 0.015], [0.19, 0]], hl: [[-0.25, 0.18], [-0.18, 0.12], [-0.30, 0.065], [-0.285, 0.015], [-0.27, 0]], fr: [0.024, 0.014, 0.010], hr: [0.033, 0.016, 0.011] };
function wildModels() {
  return {
    deer: beast(DEER_S, (E, N) => {
      E('chest', 0.21, 0.81, 0, 0.245, 0.200, 0.135, 0.07, -0.12); E('spine', -0.09, 0.79, 0, 0.33, 0.170, 0.152, 0.08, 0.06); E('hips', -0.41, 0.85, 0, 0.215, 0.165, 0.130, 0.07, -0.25); E('chest', 0.18, 0.96, 0, 0.16, 0.055, 0.052, 0.08); E('spine', -0.10, 0.955, 0, 0.30, 0.040, 0.055, 0.07); E('hips', -0.43, 0.965, 0, 0.16, 0.06, 0.085, 0.07, -0.2);
      E('scap*', 0.285, 0.84, 0.080, 0.095, 0.165, 0.052, 0.06, -0.25); E('scap*', 0.225, 0.715, 0.088, 0.075, 0.075, 0.045, 0.05); E('fem*', -0.405, 0.80, 0.082, 0.135, 0.165, 0.060, 0.07, 0.35); E('fem*', -0.325, 0.69, 0.090, 0.085, 0.080, 0.045, 0.05); N('fem*', [-0.50, 0.84], [-0.47, 0.60], 0.075, 0.032, 0.05, 0.072, 0.086); N('tib*', [-0.50, 0.55], [-0.55, 0.45], 0.022, 0.020, 0.02, 0.088);
      N('neck1', [0.33, 0.93], [0.48, 1.16], 0.128, 0.084, 0.08, 0, 0, [1, 1, 0.80]); N('neck2', [0.46, 1.13], [0.60, 1.36], 0.084, 0.060, 0.05, 0, 0, [1, 1, 0.85]);
      E('head', 0.645, 1.385, 0, 0.088, 0.062, 0.052, 0.035, -0.45); N('head', [0.69, 1.365], [0.855, 1.275], 0.044, 0.0285, 0.035, 0, 0, [1, 1, 0.86]); E('head', 0.665, 1.335, 0.024, 0.065, 0.038, 0.024, 0.03, -0.5); E('head', 0.688, 1.412, 0.040, 0.026, 0.013, 0.014, 0.02, -0.5); CUR_MAT = 'nose'; E('head', 0.872, 1.278, 0, 0.018, 0.018, 0.020, 0.012); CUR_MAT = null; N('head', [0.72, 1.315], [0.835, 1.255], 0.026, 0.017, 0.015);
      CUR_MAT = 'ear'; for (const [X, s] of LR) { const a = vnorm([-0.22, 0.62, 0.72 * s]), [, b, c] = basis(a, vnorm([0.75, 0, 0.45 * s])); Ell(vmad([0.575, 1.405, 0.045 * s], a, 0.105), [0.112, 0.041, 0.0125], 0.02, 'ear' + X, [a, b, c]); Ell(vmad(vmad([0.575, 1.405, 0.045 * s], a, 0.118), c, (c[0] > 0 ? 1 : -1) * 0.014), [0.084, 0.026, 0.0125], 0.008, 'ear' + X, [a, b, c], 1); } CUR_MAT = null;
      N('tail1', [-0.585, 0.965], [-0.655, 0.885], 0.026, 0.021, 0.03); N('tail2', [-0.655, 0.885], [-0.675, 0.79], 0.021, 0.013, 0.015);
    }),
    coyote: beast(COYO_S, (E, N) => {
      E('chest', 0.165, 0.465, 0, 0.165, 0.130, 0.084, 0.05, -0.15); E('spine', -0.075, 0.480, 0, 0.215, 0.092, 0.078, 0.06, 0.08); E('hips', -0.295, 0.495, 0, 0.130, 0.100, 0.074, 0.05, -0.2); E('chest', 0.16, 0.575, 0, 0.12, 0.035, 0.040, 0.05);
      E('scap*', 0.205, 0.475, 0.050, 0.058, 0.100, 0.030, 0.04, -0.3); E('scap*', 0.160, 0.395, 0.052, 0.042, 0.045, 0.026, 0.03); E('fem*', -0.285, 0.435, 0.052, 0.080, 0.095, 0.034, 0.04, 0.4); E('fem*', -0.235, 0.365, 0.056, 0.050, 0.048, 0.028, 0.03); N('tib*', [-0.335, 0.31], [-0.39, 0.22], 0.017, 0.013, 0.015, 0.056);
      N('neck1', [0.24, 0.54], [0.36, 0.655], 0.088, 0.072, 0.05, 0, 0, [1, 1, 0.9]); N('neck2', [0.35, 0.645], [0.435, 0.725], 0.072, 0.054, 0.03); E('head', 0.455, 0.737, 0, 0.066, 0.052, 0.054, 0.025, -0.2); N('head', [0.49, 0.728], [0.600, 0.698], 0.034, 0.0185, 0.022, 0, 0, [1, 1, 0.85]); N('head', [0.49, 0.705], [0.582, 0.680], 0.020, 0.012, 0.01); E('head', 0.470, 0.708, 0.032, 0.045, 0.032, 0.024, 0.025); CUR_MAT = 'nose'; E('head', 0.612, 0.700, 0, 0.0115, 0.0110, 0.0115, 0.005); CUR_MAT = 'ear';
      for (const [X, s] of LR) { const a = vnorm([-0.10, 1, 0.30 * s]), [, b, c] = basis(a, vnorm([0.35, 0, -1 * s])), o = [0.425, 0.770, 0.034 * s]; Ell(vmad(o, a, 0.040), [0.062, 0.032, 0.0105], 0.012, 'ear' + X, [a, b, c]); Ell(vmad(vmad(o, a, 0.042), [1, 0, 0.35 * s], 0.0125), [0.044, 0.019, 0.010], 0.006, 'ear' + X, [a, b, c], 1); } CUR_MAT = null;
      N('tail1', [-0.405, 0.535], [-0.495, 0.465], 0.026, 0.036, 0.03); N('tail2', [-0.495, 0.465], [-0.555, 0.355], 0.036, 0.040, 0.02); N('tail3', [-0.555, 0.355], [-0.590, 0.235], 0.040, 0.010, 0.02);
    }),
    hare: beast(HARE_S, (E, N) => {
      E('hips', -0.115, 0.160, 0, 0.118, 0.092, 0.072, 0.03, -0.10); E('spine', -0.02, 0.168, 0, 0.12, 0.078, 0.062, 0.04); E('chest', 0.065, 0.158, 0, 0.085, 0.066, 0.052, 0.03, 0.2); E('fem*', -0.095, 0.130, 0.050, 0.072, 0.066, 0.026, 0.025, 0.2); E('scap*', 0.075, 0.145, 0.034, 0.032, 0.045, 0.018, 0.02);
      N('neck1', [0.10, 0.19], [0.155, 0.245], 0.048, 0.036, 0.025); E('head', 0.190, 0.265, 0, 0.050, 0.037, 0.033, 0.015, -0.35); E('head', 0.228, 0.248, 0, 0.026, 0.023, 0.023, 0.014); E('head', 0.205, 0.246, 0.014, 0.026, 0.018, 0.016, 0.012); CUR_MAT = 'nose'; E('head', 0.2535, 0.253, 0, 0.005, 0.0055, 0.006, 0.004); CUR_MAT = 'ear';
      for (const [X, s] of LR) { const a = vnorm([-0.42, 1, 0.22 * s]), [, b, c] = basis(a, vnorm([0.5, 0, 0.8 * s])), o = [0.160, 0.290, 0.016 * s]; Ell(vmad(o, a, 0.070), [0.078, 0.0205, 0.0068], 0.008, 'ear' + X, [a, b, c]); Ell(vmad(vmad(o, a, 0.076), c, (c[0] > 0 ? 1 : -1) * 0.0075), [0.060, 0.0125, 0.0062], 0.004, 'ear' + X, [a, b, c], 1); } CUR_MAT = 'tail'; E('tail1', -0.238, 0.175, 0, 0.030, 0.026, 0.022, 0.012, 0.5); CUR_MAT = null;
    }),
    bison: beast(BISON_S, (E, N) => {
      E('chest', 0.40, 1.08, 0, 0.47, 0.44, 0.285, 0.14, 0.05); E('chest', 0.34, 1.46, 0, 0.40, 0.25, 0.140, 0.16, -0.15); E('spine', -0.18, 1.04, 0, 0.62, 0.35, 0.315, 0.16, 0.06); E('spine', -0.15, 1.34, 0, 0.45, 0.12, 0.13, 0.14, 0.22); E('hips', -0.74, 1.12, 0, 0.37, 0.28, 0.235, 0.12, -0.12);
      E('scap*', 0.48, 1.00, 0.185, 0.22, 0.36, 0.105, 0.10, -0.15); E('scap*', 0.42, 0.76, 0.185, 0.15, 0.15, 0.085, 0.08); E('fem*', -0.72, 1.00, 0.165, 0.25, 0.28, 0.105, 0.10, 0.35); E('fem*', -0.60, 0.82, 0.180, 0.15, 0.14, 0.080, 0.08); N('fem*', [-0.90, 1.08], [-0.80, 0.72], 0.14, 0.065, 0.08, 0.14, 0.17); N('tib*', [-0.80, 0.68], [-0.89, 0.54], 0.050, 0.042, 0.04, 0.175);
      N('neck1', [0.62, 1.18], [0.96, 1.08], 0.33, 0.225, 0.14, 0, 0, [1, 1, 0.72]); E('neck2', 0.86, 0.94, 0, 0.17, 0.20, 0.13, 0.12);
      E('head', 1.135, 0.985, 0, 0.175, 0.205, 0.165, 0.07, 0.25); N('head', [1.18, 0.92], [1.335, 0.665], 0.142, 0.098, 0.07); N('head', [1.12, 0.84], [1.275, 0.635], 0.085, 0.066, 0.05); E('head', 1.18, 0.98, 0.115, 0.045, 0.030, 0.032, 0.03, -0.9); CUR_MAT = 'nose'; E('head', 1.375, 0.640, 0, 0.050, 0.060, 0.075, 0.03, -0.9); for (const s of [-1, 1]) Ell([1.412, 0.655, 0.042 * s], [0.020, 0.014, 0.014], 0.008, 'head', [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 1); CUR_MAT = 'ear';
      for (const [X, s] of LR) { const a = vnorm([-0.35, -0.12, 1 * s]), [, b, c] = basis(a, [0, 1, 0]); Ell(vmad([1.03, 1.035, 0.155 * s], a, 0.06), [0.095, 0.042, 0.022], 0.02, 'ear' + X, [a, b, c]); } CUR_MAT = null;
      N('tail1', [-1.06, 1.27], [-1.14, 1.04], 0.034, 0.024, 0.04); N('tail2', [-1.14, 1.04], [-1.155, 0.80], 0.022, 0.021, 0.02); N('tail3', [-1.155, 0.80], [-1.15, 0.66], 0.030, 0.012, 0.02);
    }),
    pronghorn: beast(PRONG_S, (E, N) => {
      E('chest', 0.20, 0.78, 0, 0.205, 0.150, 0.112, 0.06, -0.10); E('spine', -0.07, 0.76, 0, 0.285, 0.142, 0.118, 0.07, 0.05); E('hips', -0.38, 0.81, 0, 0.185, 0.135, 0.105, 0.06, -0.24);
      E('chest', 0.18, 0.88, 0, 0.135, 0.048, 0.047, 0.06); E('spine', -0.07, 0.875, 0, 0.255, 0.037, 0.050, 0.06); E('hips', -0.38, 0.875, 0, 0.145, 0.052, 0.070, 0.06, -0.2);
      E('scap*', 0.265, 0.79, 0.072, 0.075, 0.135, 0.043, 0.05, -0.28); E('scap*', 0.205, 0.675, 0.078, 0.062, 0.062, 0.038, 0.04);
      E('fem*', -0.37, 0.76, 0.074, 0.110, 0.140, 0.050, 0.06, 0.38); E('fem*', -0.29, 0.65, 0.080, 0.070, 0.068, 0.038, 0.04);
      N('neck1', [0.31, 0.90], [0.46, 1.12], 0.106, 0.070, 0.07, 0, 0, [1, 1, 0.82]); N('neck2', [0.44, 1.09], [0.57, 1.29], 0.072, 0.052, 0.045, 0, 0, [1, 1, 0.86]);
      E('head', 0.615, 1.315, 0, 0.078, 0.055, 0.047, 0.030, -0.42); N('head', [0.655, 1.29], [0.795, 1.21], 0.040, 0.026, 0.032, 0, 0, [1, 1, 0.88]); E('head', 0.625, 1.275, 0.021, 0.060, 0.032, 0.021, 0.025, -0.5);
      E('head', 0.652, 1.342, 0.037, 0.023, 0.011, 0.012, 0.018, -0.5); CUR_MAT = 'nose'; E('head', 0.807, 1.205, 0, 0.016, 0.016, 0.018, 0.010); CUR_MAT = null;
      CUR_MAT = 'ear'; for (const [X, s] of LR) { const a = vnorm([-0.25, 0.62, 0.74 * s]), [, b, c] = basis(a, vnorm([0.65, 0, 0.45 * s])); Ell(vmad([0.55, 1.33, 0.043 * s], a, 0.082), [0.095, 0.035, 0.010], 0.015, 'ear' + X, [a, b, c]); Ell(vmad(vmad([0.55, 1.33, 0.043 * s], a, 0.092), c, (c[0] > 0 ? 1 : -1) * 0.011), [0.070, 0.021, 0.010], 0.007, 'ear' + X, [a, b, c], 1); } CUR_MAT = null;
      N('tail1', [-0.545, 0.93], [-0.605, 0.875], 0.023, 0.018, 0.025); N('tail2', [-0.605, 0.875], [-0.635, 0.80], 0.018, 0.010, 0.014);
    }),
    armadillo: beast(ARMA_S, (E, N) => {
      E('chest', 0.15, 0.185, 0, 0.175, 0.100, 0.125, 0.035, -0.05); E('spine', -0.04, 0.195, 0, 0.220, 0.108, 0.135, 0.045); E('hips', -0.27, 0.185, 0, 0.140, 0.085, 0.100, 0.035, -0.18);
      CUR_MAT = 'shell'; for (const [x, y, rx, ry] of [[-0.235, 0.235, 0.075, 0.070], [-0.145, 0.255, 0.082, 0.078], [-0.055, 0.260, 0.086, 0.075], [0.035, 0.255, 0.090, 0.070], [0.125, 0.235, 0.085, 0.060]]) { E('spine', x, y, 0, rx, ry, 0.145, 0.016); E('spine', x, y - 0.045, 0.100, rx * 0.82, ry * 0.55, 0.034, 0.012); E('spine', x, y - 0.045, -0.100, rx * 0.82, ry * 0.55, 0.034, 0.012); }
      CUR_MAT = null; N('neck1', [0.22, 0.185], [0.32, 0.16], 0.082, 0.060, 0.045); E('head', 0.365, 0.145, 0, 0.075, 0.050, 0.045, 0.022, -0.32); N('head', [0.405, 0.13], [0.505, 0.105], 0.034, 0.018, 0.024, 0, 0, [1, 1, 0.8]); CUR_MAT = 'nose'; E('head', 0.515, 0.103, 0, 0.012, 0.012, 0.013, 0.008); CUR_MAT = 'ear';
      for (const [X, s] of LR) { const a = vnorm([-0.20, 0.92, 0.35 * s]), [, b, c] = basis(a, [1, 0, 0]); Ell(vmad([0.35, 0.19, 0.028 * s], a, 0.035), [0.045, 0.028, 0.009], 0.010, 'ear' + X, [a, b, c]); }
      CUR_MAT = 'shell'; N('tail1', [-0.34, 0.19], [-0.47, 0.155], 0.048, 0.043, 0.035); N('tail2', [-0.47, 0.155], [-0.57, 0.125], 0.043, 0.032, 0.028); N('tail3', [-0.57, 0.125], [-0.63, 0.105], 0.032, 0.012, 0.020); CUR_MAT = null;
    }),
  };
}
/* coats: base colours as plain hex, belly light, legs and back by height and normal */
const HIDE = {
  deer: ['#8d7255', '#6f5640', '#cdbda2'], coyote: ['#9b8668', '#62513f', '#d6c6a6'], hare: ['#93806180', '#5d4c3a', '#d8ccb6'], bison: ['#5a3c25', '#2a1a11', '#6d4a2e'],
  pronghorn: ['#b28a58', '#7b5535', '#eadfc7'], armadillo: ['#807464', '#51483c', '#b6aa93'],
};
function hideColor(kind, S) {
  const [a, b, w] = HIDE[kind].map(h => C(h.slice(0, 7))), top = S.chest[1], leg = S.fl[1][1];
  return (q, o) => {
    const { x, y, z, ny, nz } = q, m = q.near && q.near.mat, c = o.c.copy(a), f = kind === 'bison' ? 4 : kind === 'deer' ? 9 : kind === 'coyote' ? 16 : 34, n0 = fbmJS(x * f, y * f, z * f, 3), n1 = vnoise(x * f * 4, y * f * 4, z * f * 4); let wht = 0, blk = 0, bare = 0;
    c.lerp(b, clamp(smoothstep(0.3, 0.95, ny) * smoothstep(leg, top, y) * 0.7 + smoothstep(0.5, 0.72, n0) * 0.45, 0, 0.85)); const under = smoothstep(-0.25, -0.85, ny) * smoothstep(leg * 0.7, leg, y);
    if (kind === 'deer') {
      c.lerp(w, under * 0.85); c.lerp(w, smoothstep(0.5, 0.2, Math.abs(z) / 0.09) * smoothstep(leg * 0.5, leg * 0.9, y) * smoothstep(leg * 1.25, leg, y) * 0.5); wht = smoothstep(-0.575, -0.600, x + Math.abs(y - 0.87) * 0.18) * smoothstep(0.72, 0.78, y) * 0.95; if (x < -0.60 && y < 0.83 && Math.abs(z) < 0.03) { blk = 1; wht = 0; }
      const t = (x - 0.59) * 0.86 - (y - 1.36) * 0.5; if (q.wOf('head') > 0.5) { c.lerp(w, smoothstep(0.14, 0.20, t) * 0.75 + 0.5 * smoothstep(1.33, 1.28, y + (0.7 - x) * 0.5)); blk = Math.max(blk, smoothstep(0.05, 0.02, Math.hypot(x - 0.63, y - 1.435)) * 0.6); blk = Math.max(blk, 0.55 * Math.exp(-(((x - 0.70) / 0.022) ** 2) - ((y - 1.40) / 0.016) ** 2)); } wht = Math.max(wht, 0.62 * smoothstep(0.10, 0.75, q.nx - ny * 0.25 + (n1 - 0.5) * 0.35) * smoothstep(1.06, 1.20, y) * smoothstep(1.34, 1.27, y) * smoothstep(0.64, 0.58, x) * smoothstep(0.42, 0.48, x));
    } else if (kind === 'coyote') {
      c.lerp(w, clamp(under * 0.9 + smoothstep(0.35, 0.1, y) * 0.25, 0, 0.9)); c.lerp(C('#a8744a'), smoothstep(0.42, 0.25, y) * 0.5 + (q.wOf('earL') + q.wOf('earR')) * 0.7); blk = smoothstep(0.55, 0.95, ny) * smoothstep(0.50, 0.56, y) * smoothstep(0.42, 0.62, n1) * 0.75; if (x < -0.555 && y < 0.31) blk = 0.95; if (q.wOf('head') > 0.5) { const t = x - 0.49; c.lerp(C('#a8744a'), smoothstep(0, 0.05, t) * 0.5 * smoothstep(0, 0.4, ny)); wht = smoothstep(-0.1, -0.5, ny) * smoothstep(-0.03, 0.02, t) * 0.85; } wht = Math.max(wht, 0.55 * smoothstep(0.05, 0.75, q.nx - ny * 0.3 + (n1 - 0.5) * 0.4) * smoothstep(0.21, 0.28, x) * smoothstep(0.69, 0.62, y));
    } else if (kind === 'hare') { c.lerp(w, under * 0.9); blk = smoothstep(0.5, 0.75, n1) * 0.35 * smoothstep(0.1, 0.18, y); if (m === 'tail') { wht = ny < 0.5 ? 0.95 : 0; blk = ny > 0.6 ? 0.9 : 0; } if (m === 'ear' && y > 0.395) blk = 0.95; if (y < 0.05) c.lerp(w, 0.4); }
    else if (kind === 'bison') { const fr = smoothstep(-0.05, 0.35, x); c.lerp(C('#7c5433'), (1 - fr) * 0.35 + smoothstep(1.2, 1.5, y) * 0.35 * smoothstep(0.75, 0.4, x)); c.lerp(b, fr * smoothstep(1.15, 0.85, y) * 0.8 + q.wOf('head') * 0.85 + smoothstep(0.7, 0.5, y) * 0.9); if (x < -1.1 && y < 0.8) blk = 0.8; blk = Math.max(blk, q.wOf('head') * 0.35); }
    else if (kind === 'pronghorn') { // tan back, white belly and rump, two pale bars on the throat
      c.lerp(w, clamp(under * 0.95 + smoothstep(0.66, 0.38, y) * 0.18, 0, 0.95));
      c.lerp(w, smoothstep(-0.34, -0.48, x) * smoothstep(0.58, 0.82, y) * smoothstep(1.02, 0.88, y) * 0.9);
      const neck = Math.max(q.wOf('neck1'), q.wOf('neck2')) * smoothstep(0.18, 0.32, x);
      c.lerp(w, neck * (smoothstep(0.94, 0.98, y) * smoothstep(1.06, 1.02, y) + smoothstep(1.10, 1.14, y) * smoothstep(1.22, 1.18, y)) * 0.85);
      c.lerp(w, q.wOf('head') * smoothstep(0.55, 0.42, x) * smoothstep(1.20, 1.28, y) * 0.45);
      if (q.wOf('head') > 0.45) blk = Math.max(blk, smoothstep(0.74, 0.81, x) * smoothstep(1.30, 1.24, y) * 0.85);
      blk = Math.max(blk, smoothstep(0.32, 0.5, Math.abs(z)) * 0.0);
      blk = Math.max(blk, 0.40 * smoothstep(0.62, 0.94, n1) * smoothstep(0.90, 0.72, y));
    } else { // armadillo: banded shell, pale throat, legs and underside
      const shelly = m === 'shell' || (q.wOf('spine') + q.wOf('hips')) * smoothstep(0.16, 0.22, y) > 0.35;
      if (shelly) {
        c.copy(C('#786c5b')).multiplyScalar(0.72 + 0.46 * n0);
        const band = smoothstep(0.30, 0.62, Math.abs(Math.sin(x * 26.0 + n0 * 2.0)));
        c.lerp(C('#4d4438'), band * 0.52); blk = 0.16 + band * 0.18; wht = 0; bare = 0.28;
      } else {
        c.lerp(w, under * 0.9); c.lerp(C('#a3957d'), smoothstep(0.86, 0.62, y) * 0.45);
        if (q.wOf('head') > 0.45) { c.lerp(C('#a99b83'), 0.55); blk = Math.max(blk, smoothstep(0.44, 0.50, x) * 0.45); }
        blk = Math.max(blk, 0.28 * smoothstep(0.62, 0.85, n1) * smoothstep(0.18, 0.08, y));
      }
    }
    if (m === 'nose') { blk = 1; wht = 0; bare = 0.7; } if (m === 'ear' && kind !== 'hare' && kind !== 'armadillo') { const inner = smoothstep(0.1, 0.6, kind === 'deer' ? q.nx : q.nx * 0.9 + q.nz * Math.sign(z) * 0.3); if (kind !== 'bison') { c.lerp(w, inner * 0.8); blk = Math.max(blk, kind === 'deer' ? smoothstep(0.15, 0.2, Math.hypot(x - 0.575, y - 1.405, Math.abs(z) - 0.045)) * 0.5 * (1 - inner) : 0); } }
    if (m === 'ear' && kind === 'armadillo') { c.lerp(C('#b1a28a'), 0.35); blk = 0.12; }
    const hoof = m === 'hoof' && !S.paw && y < S.fl[3][1] * 0.52; if (hoof) c.copy(C('#1d1815')); c.multiplyScalar(0.92 + n0 * 0.2);
    let fx = -0.85, fy = -0.45; const lw = smoothstep(leg * 1.1, leg * 0.8, y); fx = lerp(fx, 0, lw); fy = lerp(fy, -1, lw); if (q.wOf('head') > 0.4) { fx = -0.8; fy = 0.35; } const dt = fx * q.nx + fy * ny; o.flow[0] = fx - q.nx * dt; o.flow[1] = fy - ny * dt; o.flow[2] = -nz * dt;
    o.pat[0] = wht; o.pat[1] = blk * (1 - wht); o.pat[2] = bare; o.rough = hoof ? 0.45 : 0.72; o.sheen = hoof ? 0 : 0.25; o.metal = 0; o.bump = hoof ? 7 : 0; o.breath = (q.wOf('spine') + q.wOf('chest')) * smoothstep(top, top * 0.8, y);
  };
}
function furGeo(M, n, pick, seed, even = false) { // longer guard hairs rooted on the surface; pick(x, y, z, n) -> { len, w, c, d } or null
  useModel(M); const r = mulberry32(seed), list = [], body = prims.filter(p => p.op === 0); let sum = 0; const cum = body.map(({ bb: b }) => { const x = b[3] - b[0], y = b[4] - b[1], z = b[5] - b[2]; return sum += x * y + y * z + x * z; }); // even: big parts get their share
  const bbs = prims.map(p => p.bb); if (even) for (const p of prims) p.bb = p.bb.map((v, i) => v + (i < 3 ? -p.k : p.k)); // wide blends reach past the boxes
  for (let t = 0; list.length < n && t < n * 12; t++) {
    const pickA = even ? r() * sum : 0, P = body[even ? cum.findIndex(v => v >= pickA) : Math.floor(r() * body.length)], b = P.bb, c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], o = [lerp(b[0], b[3], 0.3 + 0.4 * r()), lerp(b[1], b[4], 0.3 + 0.4 * r()), lerp(b[2], b[5], 0.3 + 0.4 * r())]; if (even && t % 2) { const e = body[Math.floor(r() * body.length)].bb, k = r(); for (let i = 0; i < 3; i++) o[i] = lerp(o[i], (e[i] + e[i + 3]) / 2, k); } void c; // where two parts blend
    if (sdfJS(...o) > -0.004) continue; const s = marchToSurface(o, vnorm([r() - 0.5, r() - 0.5, r() - 0.5]), 0.8), g = gradJS(s, 0.006), h = pick(s[0], s[1], s[2], g, r); if (!h) continue;
    list.push({ p: vmad(s, g, -0.002), n: g, d: vadd(vmul(g, h.up ?? 0.35), h.d), len: h.len * (0.7 + 0.6 * r()), w: h.w, curl: h.curl || [0, -0.10, 0], c: h.c.map(v => v * (0.7 + 0.6 * r())) });
  }
  const geo = strandMesh(list, null).geometry; if (even) { // where the body is hollow the tips would sink in: lift them back onto the coat
    const p = geo.attributes.position; for (let i = 2; i < p.count; i += 2) { const row = (i % 10) / 2; if (!row) continue; const c = [(p.getX(i) + p.getX(i + 1)) / 2, (p.getY(i) + p.getY(i + 1)) / 2, (p.getZ(i) + p.getZ(i + 1)) / 2], s = sdfJS(...c), want = 0.003 + 0.0035 * row; if (s >= want) continue; const g = gradJS(c, 0.006), k = want - s; for (const j of [i, i + 1]) p.setXYZ(j, p.getX(j) + g[0] * k, p.getY(j) + g[1] * k, p.getZ(j) + g[2] * k); }
  }
  prims.forEach((p, i) => p.bb = bbs[i]); return geo;
}
function skinGeo(g, M, fall = 0.014) { useModel(M); const f0 = SKIN_FALL; SKIN_FALL = fall; const p = g.attributes.position, n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), D = new Float32Array(BONE_COUNT); for (let i = 0; i < n; i++) { const s = skinAt(p.getX(i), p.getY(i), p.getZ(i), D); for (let k = 0; k < 4; k++) { si[i * 4 + k] = s[k]; sw[i * 4 + k] = s[4 + k]; } } g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); SKIN_FALL = f0; return g; }
const rgb = (h, k = 1) => { const c = C(h); return [c.r * k, c.g * k, c.b * k]; };
/* numbers that make the species behave: speeds in m/s, sight and flight distances in metres, hp in body shots */
const KIND = {
  deer: { S: DEER_S, h: 0.0115, hp: 2, r: 0.32, tall: 1.4, walk: 0.85, run: 11.5, flee: 34, see: 85, stride: [1.15, 5.6], lift: [0.10, 0.26], bob: 0.15, rc: 0.17, rn: 0.085, rh: 0.10, heart: [0.20, 0.79, 0.14], graze: [-1.72, -0.28, 1.08, 0.03, -0.08], off: [[0, 0.25, 0.5, 0.75], [0, 0.46, 0.12, 0.56]], eye: [0.682, 1.394, 0.046, 0.0155], lie: 0.15 },
  coyote: { S: COYO_S, h: 0.0082, hp: 1, r: 0.22, tall: 0.8, walk: 1.2, run: 9.5, flee: 38, see: 75, stride: [0.75, 3.1], lift: [0.06, 0.15], bob: 0.06, rc: 0.12, rn: 0.07, rh: 0.075, heart: [0.16, 0.46, 0.10], graze: [-1.30, -0.30, 0.85, 0.02, -0.06], off: [[0, 0.25, 0.5, 0.75], [0, 0.5, 0.14, 0.62]], eye: [0.496, 0.752, 0.033, 0.0085], lie: 0.085 },
  hare: { S: HARE_S, h: 0.0054, hp: 1, r: 0.12, tall: 0.4, walk: 0.55, run: 10.5, flee: 13, see: 34, stride: [0.34, 2.5], lift: [0.03, 0.12], bob: 0.16, rc: 0.095, rn: 0.04, rh: 0.055, heart: [0.06, 0.15, 0.07], graze: [-0.80, -0.20, 0.55, 0, -0.06], off: [[0, 0.5, 0.04, 0.6], [0, 0.48, 0.05, 0.62]], eye: [0.203, 0.278, 0.029, 0.0075], lie: 0.065 },
  bison: { S: BISON_S, h: 0.0215, hp: 5, r: 0.62, tall: 1.8, walk: 0.7, run: 9.0, flee: 17, see: 60, stride: [1.5, 4.6], lift: [0.12, 0.24], bob: 0.10, rc: 0.38, rn: 0.26, rh: 0.24, heart: [0.42, 0.92, 0.19], graze: [-0.30, -0.26, -0.18, 0.02, -0.02], off: [[0, 0.25, 0.5, 0.75], [0, 0.40, 0.14, 0.54]], eye: [1.212, 0.972, 0.146, 0.021], lie: 0.24 },
  pronghorn: { S: PRONG_S, h: 0.0105, hp: 2, r: 0.28, tall: 1.3, walk: 0.9, run: 13.0, flee: 32, see: 88, stride: [1.05, 5.4], lift: [0.09, 0.25], bob: 0.15, rc: 0.155, rn: 0.075, rh: 0.09, heart: [0.20, 0.75, 0.13], graze: [-1.55, -0.26, 0.98, 0.03, -0.09], off: [[0, 0.25, 0.5, 0.75], [0, 0.48, 0.13, 0.58]], eye: [0.637, 1.333, 0.038, 0.0125], lie: 0.14 },
  armadillo: { S: ARMA_S, h: 0.0050, hp: 1, r: 0.20, tall: 0.45, walk: 0.5, run: 4.6, flee: 9, see: 26, stride: [0.48, 1.9], lift: [0.035, 0.09], bob: 0.045, rc: 0.085, rn: 0.05, rh: 0.06, heart: [0.14, 0.18, 0.08], graze: [-0.90, -0.16, 0.55, 0.0, -0.10], off: [[0, 0.5, 0.06, 0.6], [0, 0.48, 0.05, 0.62]], eye: [0.412, 0.155, 0.028, 0.0075], lie: 0.07 },
};
async function buildWild(p0, p1) {
  const M = wildModels(), names = ['deer', 'hare', 'coyote', 'bison', 'pronghorn', 'armadillo'], lbl = { deer: 'Wypuszczam jelenie…', hare: 'Wypuszczam zające…', coyote: 'Wypuszczam kojoty…', bison: 'Wypuszczam bizony…', pronghorn: 'Wypuszczam widłorogi…', armadillo: 'Wypuszczam pancerniki…' };
  const eyeM = new THREE.MeshPhysicalMaterial({ color: 0x0a0705, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 }), nSp = names.length;
  for (let i = 0; i < nSp; i++) {
    const k = names[i], K = KIND[k], m = M[k], a = lerp(p0, p1, i / nSp), b = lerp(p0, p1, (i + 0.8) / nSp), col = hideColor(k, K.S), q = Math.max(1, Q.cow * 0.95);
    const near = (await meshModel(m, { h: K.h * q, smooth: 2, fall: K.S.chest[1] * 0.022 }, col, lbl[k], a, b)).geo, far = (await meshModel(m, { h: K.h * q * 2.1, smooth: 1, fall: K.S.chest[1] * 0.03 }, col, lbl[k], b, lerp(p0, p1, (i + 1) / nSp))).geo;
    let fur = null; const hk = Math.max(0.35, Q.hair);
    if (k === 'bison') { const dk = rgb('#23150d'), md = rgb('#4a2f1c'); fur = furGeo(m, 4200 * hk, (x, y, z, g, r) => { const hd = x > 0.98; if (x < 0.05 && y > 0.75) return r() < 0.10 ? { len: 0.045, w: 0.006, c: md, d: [-1, -0.5, 0] } : null; if (y < 0.55 || x < 0.05) return null; const beard = hd && y < 0.80 && x < 1.28, crown = hd && y > 1.04, chaps = !hd && y < 0.86 && x > 0.25 && x < 0.65; if (hd && !beard && !crown && x > 1.2) return null; return { len: beard ? 0.26 : crown ? 0.13 : chaps ? 0.17 : 0.10, w: 0.009, c: hd || chaps ? dk : md, d: beard ? [-0.1, -1, 0] : crown ? [0.5, 0.2, g[2] * 0.5] : [-0.5, -1, 0], up: beard ? 0.1 : 0.45, curl: [0, -0.16, 0] }; }, 5); }
    else if (k === 'coyote') { const gr = rgb('#8d7a5f'), dk = rgb('#33271e'), lt = rgb('#cfc0a0'); fur = furGeo(m, 3600 * hk, (x, y, z, g, r) => { if (y < 0.33 && x > -0.45 || x > 0.42) return null; const tail = x < -0.42; return { len: tail ? 0.055 : y > 0.55 || x > 0.2 ? 0.045 : 0.030, w: 0.0034, c: tail && y < 0.31 ? dk : g[1] > 0.5 && r() < 0.28 ? dk : g[1] < -0.2 ? lt : gr, d: tail ? [-0.45, -0.9, 0] : [-1, -0.35, 0], up: 0.4 }; }, 6); }
    else if (k === 'deer') { const gr = rgb('#86694c'), wt = rgb('#e4dac6'); fur = furGeo(m, 1500 * hk, (x, y, z, g) => { if (x < -0.56 && y > 0.74) return { len: 0.040, w: 0.0032, c: wt, d: [-0.5, -1, g[2] * 0.6], up: 0.5 }; if (x > 0.30 && x < 0.56 && y > 0.8 && y < 1.25) return { len: 0.030, w: 0.0032, c: gr, d: [-0.4, -1, 0], up: 0.3 }; return null; }, 7); }
    else if (k === 'pronghorn') { const gr = rgb('#a98454'), wt = rgb('#e7dcc4'), dk = rgb('#6b4a2e'); fur = furGeo(m, 1150 * hk, (x, y, z, g, r) => { if (y < 0.34) return null; const rump = x < -0.40 && y > 0.72, neck = x > 0.28 && x < 0.58 && y > 0.88; return { len: rump ? 0.032 : neck ? 0.026 : 0.020, w: 0.0027, c: rump || g[1] < -0.25 ? wt : y > 0.95 && r() < 0.25 ? dk : gr, d: [-1, -0.35, 0], up: 0.42 }; }, 9); }
    else if (k === 'armadillo') { const br = rgb('#8d7f68'), dk = rgb('#5a5145'); fur = furGeo(m, 420 * hk, (x, y, z, g) => { if (y > 0.16 || x > 0.30) return null; return { len: 0.010, w: 0.0012, c: y < 0.06 ? br : dk, d: [-1, -0.5, 0], up: 0.25 }; }, 10); }
    else { const gr = rgb('#8a775b'); fur = furGeo(m, 1300 * hk, (x, y, z, g) => y < 0.07 || x > 0.15 ? null : { len: 0.018, w: 0.0020, c: g[1] < -0.2 ? rgb('#d8ccb6') : gr, d: [-1, -0.3, 0], up: 0.35 }, 8); }
    skinGeo(fur, m); const horn = []; if (k === 'bison') for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([[1.07, 1.10, 0.13], [1.06, 1.13, 0.27], [1.06, 1.24, 0.335], [1.07, 1.36, 0.29]].map(p => new V3(p[0], p[1], p[2] * s))), g = new THREE.TubeGeometry(c, 14, 1, 10, false), p = g.attributes.position; for (let u = 0; u <= 14; u++) { const o = c.getPointAt(u / 14), rr = lerp(0.048, 0.006, Math.pow(u / 14, 1.2)); for (let j = 0; j <= 10; j++) { const v = u * 11 + j; p.setXYZ(v, o.x + (p.getX(v) - o.x) * rr, o.y + (p.getY(v) - o.y) * rr, o.z + (p.getZ(v) - o.z) * rr); } } g.computeVertexNormals(); horn.push(g); }
    if (k === 'pronghorn') for (const s of [-1, 1]) { // black keratin horns with a single forward prong
      const grow = (pts, r0, r1, seg) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], p[2] * s))), g = new THREE.TubeGeometry(c, seg, 1, 8, false), p = g.attributes.position; for (let u = 0; u <= seg; u++) { const o = c.getPointAt(u / seg), rr = lerp(r0, r1, Math.pow(u / seg, 1.15)); for (let j = 0; j <= 8; j++) { const v = u * 9 + j; p.setXYZ(v, o.x + (p.getX(v) - o.x) * rr, o.y + (p.getY(v) - o.y) * rr, o.z + (p.getZ(v) - o.z) * rr); } } g.computeVertexNormals(); horn.push(g); };
      grow([[0.628, 1.372, 0.034], [0.646, 1.440, 0.052], [0.655, 1.505, 0.049], [0.632, 1.552, 0.030]], 0.017, 0.0035, 10);
      grow([[0.648, 1.438, 0.048], [0.692, 1.462, 0.043], [0.706, 1.478, 0.036]], 0.008, 0.002, 5);
    }
    const eye = mergeAny([-1, 1].map(s => new THREE.SphereGeometry(K.eye[3], 14, 10).translate(K.eye[0], K.eye[1], K.eye[2] * s)));
    WILD.kinds[k] = { M: m, near, far, fur, eyeM, eye, horn: horn.length ? mergeAny(horn) : null, hornM: noisy(new THREE.MeshStandardMaterial({ roughness: 0.4 }), 'float a = fbm3(P, 14.0); diffuseColor.rgb = mix(vec3(0.030, 0.026, 0.024), vec3(0.10, 0.085, 0.07), a); gH = a * 0.002;') };
  }
  const rack = []; for (const s of [-1, 1]) for (const g of antlerGeos(s, 1)) rack.push(g.translate(0.625, 1.440, 0.032 * s)); WILD.rack = mergeAny(rack);
  makeBirds(); setupStains(); setupPrints(); populate(); await buildFoot(lerp(p0, p1, 0.9), p1);
}
function bloodyFur(U) { // guard hairs take the colour of the blood under them
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    for (const u of ['uBlood', 'uRun', 'uBloodN']) sh.uniforms[u] = U[u]; sh.uniforms.uN3 = { value: N3 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; ${NOISE_GLSL} ${BLOOD_PARS}${BLOOD_GLSL}`).replace('#include <color_fragment>', '#include <color_fragment>\nif (uBloodN > 0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.006, 0.004), bloodAt(vRest) * 0.9);');
  }; return m;
}
function makeAnimal(kind, o = {}) {
  const K = KIND[kind], R = WILD.kinds[kind]; useModel(R.M); const B = makeBones(), W = B.worldPos, group = new THREE.Group(), skel = new THREE.Skeleton(B.bones), idt = new THREE.Matrix4(), s = o.scale || 1; group.add(B.bones[0]); group.updateMatrixWorld(true); skel.calculateInverses(); group.scale.setScalar(s);
  const sph = new THREE.Sphere(new V3(0, K.S.chest[1] * 0.8, 0), K.S.chest[1] * 2.2), bind = (g, m) => { const x = new THREE.SkinnedMesh(g, m); x.castShadow = x.receiveShadow = true; x.bind(skel, idt); x.boundingSphere = sph; group.add(x); return x; }; const blood = bloodUniforms(), mesh = bind(R.near, makeCreatureMaterial(blood)), fur = bind(R.fur, bloodyFur(blood)); fur.castShadow = false;
  const at = (g, m) => { const x = new THREE.Mesh(g, m); x.position.set(-W.head[0], -W.head[1], 0); x.castShadow = true; B.by.head.add(x); return x; }; at(R.eye, R.eyeM); if (R.horn) at(R.horn, R.hornM); if (o.buck) at(WILD.rack, antlerMat());
  const d2 = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), a2 = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), legs = [];
  for (const [X, f] of [['L', false], ['L', true], ['R', false], ['R', true]]) { if (o.biped) { if (f) legs.push({ up: 'thigh' + X, b1: 'shin' + X, b2: 'shin' + X, b3: 'foot' + X, front: false, z: X === 'L' ? -0.17 : 0.17, foot: new V3(), from: new V3(), plant: new V3(), down: true, init: false }); continue; } const J = f ? K.S.fl : K.S.hl, n = f ? ['scap', 'fore', 'fcan', 'fhoof'] : ['fem', 'tib', 'hcan', 'hhoof'], z = (f ? K.S.fz : K.S.hz) * (X === 'L' ? -1 : 1); legs.push({ up: n[0] + X, b1: n[1] + X, b2: n[2] + X, b3: n[3] + X, front: f, J0: [...J[0], z], J1: J[1], J2: J[2], J3: J[3], toe: J[4], z, l1: d2(J[1], J[2]), l2: d2(J[2], J[3]), a12: a2(J[1], J[2]), a23: a2(J[2], J[3]), a03: a2(J[0], J[3]), bend: f ? 1 : -1, foot: new V3(), from: new V3(), plant: new V3(), down: true, init: false }); }
  scene.add(group);
  const A = { blood, W, carried: null, kind, K, S: K.S, scale: s, group, mesh, fur, B: B.by, legs, pos: new V3(), y: 0, yaw: rnd(3.1), v: 0, tv: 0, ty: 0, turn: 0, state: 'graze', t: Math.random() * 6, alert: 0, hp: K.hp, wound: 0, phase: Math.random(), down: 0, look: 0, lookT: 0, head: 1, headT: 1, pitch: 0, roll: 0, rollV: 0, fall: 0, seed: Math.random() * 50, herd: null, far: false, buck: !!o.buck, earT: 1, ear: [0, 0], hit: new V3(), die: 0, stop: 0 };
  A.ty = A.yaw; clearBlood(A); ANIMALS.push(A); return A;
}
const wildBlocked = (x, z) => waterDepth(x, z) > 0.05 || townDist(x, z) < 92 || Math.hypot(x - CABIN.x, z - CABIN.z) < 20 || Math.hypot(x - CORRAL.cx, z - CORRAL.cz) < 19 || Math.hypot(x - RANGE.x, z - RANGE.z) < 14 || normalAt(x, z, 1).y < 0.86;
const HOME = { deer: (d, w) => 0.35 + 0.65 * w - 0.33 * d, bison: (d, w) => 1 - d - w, coyote: d => 0.4 + 0.6 * d, hare: () => 1, pronghorn: (d, w) => 0.92 - 0.48 * w - 0.12 * d, armadillo: d => 0.22 + 0.78 * d }; // deer keep to the forest, bison and pronghorn to the open, coyotes and armadillos like the desert
function wildSpot(d0, d1, hidden, kind) { // somewhere sensible to appear; behind the camera or far off when the player could be looking
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * TAU, d = lerp(d0, d1, Math.random()), x = CW.pos.x + Math.cos(a) * d, z = CW.pos.z + Math.sin(a) * d; if (Math.hypot(x, z) > 700 || wildBlocked(x, z)) continue; if (HOME[kind] && i < 45 && Math.random() > HOME[kind](desertAt(x, z), woodAt(x, z))) continue;
    if (hidden) { const f = fwd(CAM.yaw), c = (Math.cos(a) * f.x + Math.sin(a) * f.z); if (c > 0.45 && d < 190) continue; } MT.x = x; MT.z = z; if (collide(MT, 1)) continue; return { x, z };
  } return null;
}
function placeHerd(H, d0, d1, hidden) { const p = wildSpot(d0, d1, hidden, H.kind); if (!p) return false; H.x = p.x; H.z = p.z; H.alarm = 0; H.m.forEach((A, i) => { if (A.carried) return; const a = i * 2.4 + Math.random(), d = (i ? 1.5 + Math.sqrt(i) * 3.4 : 0) * (A.kind === 'bison' ? 1.4 : 1); MT.x = p.x + Math.cos(a) * d; MT.z = p.z + Math.sin(a) * d; collide(MT, A.K.r); revive(A, MT.x, MT.z); }); return true; }
function revive(A, x, z) { A.pos.set(x, 0, z); A.y = heightAt(x, z); A.hp = A.K.hp; A.wound = 0; A.state = 'graze'; A.t = Math.random() * 5; A.v = A.tv = 0; A.alert = 0; A.fall = 0; A.roll = 0; A.rollV = 0; A.die = 0; A.prey = null; A.gone = false; A.carried = null; clearBlood(A); A.group.visible = true; A.yaw = A.ty = rnd(3.1); for (const L of A.legs) L.init = false; }
function populate() {
  const n = Q.trees > 0.9 ? 1 : 0.7, H = (kind, list) => { const h = { kind, m: list.map(o => makeAnimal(kind, o)), x: 0, z: 0, alarm: 0 }; for (const A of h.m) A.herd = h; HERDS.push(h); return h; };
  H('deer', [{ buck: true, scale: 1.04 }, { scale: 0.92 }, { scale: 0.95 }, { scale: 0.66 }]); if (n === 1) H('deer', [{ scale: 0.93 }, { buck: true, scale: 1.0 }, { scale: 0.90 }]); H('bison', n === 1 ? [{ scale: 1.05 }, { scale: 0.9 }, { scale: 0.92 }, { scale: 0.6 }] : [{ scale: 1.05 }, { scale: 0.9 }]); for (let i = 0; i < 4; i++) H('hare', [{ scale: 0.95 + Math.random() * 0.2 }]); H('coyote', [{ scale: 1 }]); if (n === 1) H('coyote', [{ scale: 0.94 }]);
  H('pronghorn', n === 1 ? [{ scale: 1.03 }, { scale: 0.95 }, { scale: 0.90 }] : [{ scale: 1.02 }, { scale: 0.94 }]);
  for (let i = 0; i < (n === 1 ? 4 : 3); i++) H('armadillo', [{ scale: 0.94 + Math.random() * 0.22 }]);
  const near = { deer: [48, 80], bison: [95, 140], hare: [22, 60], coyote: [80, 130], pronghorn: [55, 95], armadillo: [20, 46] }; for (const h of HERDS) if (!h.rare) placeHerd(h, ...near[h.kind], false) || placeHerd(h, 60, 200, false); WILD.ready = true;
}

/* ---------------- what they notice ---------------- */
function wildNoise() { // how far away the player can be heard
  let r = CW.mode === 'ride' ? 10 + Math.abs(HS.speed) * 4.6 : CW.speed > 3 ? 26 : CW.speed > 0.3 ? 9 : 2; if (GUN.shots !== WILD.shots) { WILD.shots = GUN.shots; WILD.bang = 1.2; } WILD.bang = Math.max(0, (WILD.bang || 0) - 0.02); if (WILD.bang > 1) r = 150; WILD.noise = r;
}
function sense(A, dt) {
  const dx = CW.pos.x - A.pos.x, dz = CW.pos.z - A.pos.z, d = Math.hypot(dx, dz), f = fwd(A.yaw), cs = (dx * f.x + dz * f.z) / (d || 1), move = CW.mode === 'ride' ? 1 : smoothstep(0.1, 3, CW.speed);
  const range = A.K.see * (0.35 + 0.65 * move) * (A.headT > 0.5 ? 1 : 0.6), saw = cs > (A.kind === 'coyote' ? -0.2 : -0.75) && d < range ? 1 - d / range : 0, heard = d < WILD.noise ? 1 - d / WILD.noise : 0;
  A.alert = clamp(A.alert + ((saw * 1.1 + heard * 1.5) - 0.12) * dt * (WILD.bang > 1 ? 12 : 1), 0, 1.3); if (d < A.K.flee * 0.35) A.alert = 1.3; A.dist = d; return d;
}
const awayYaw = (A, x, z) => Math.atan2(-(A.pos.z - z), A.pos.x - x);
function flee(A, from, boost = 0) { A.state = 'flee'; A.t = 5 + Math.random() * 4 + boost; A.alert = 1.3; A.fx = from.x; A.fz = from.z; if (A.herd && A.herd.alarm <= 0 && A.kind !== 'hare') { A.herd.alarm = 4; for (const O of A.herd.m) if (O !== A && O.state !== 'dead' && O.state !== 'flee') { O.state = 'alert'; O.t = 0.15 + Math.random() * 0.7; O.bolt = from; } if (A.dist < 90) alarmSound(A); } }
function think(A, dt, t) {
  const K = A.K, d = sense(A, dt), P = CW.pos; A.t -= dt; A.stop = Math.max(0, A.stop - dt);
  if (A.state === 'graze') {
    if (A.alert > 0.45 || d < K.flee) { if (A.kind === 'bison' && d > K.flee) { A.alert *= 0.97; } else { A.state = 'alert'; A.t = 1.0 + Math.random() * 2.4; A.bolt = null; } }
    else if (A.t < 0) { // graze a while, look up, stroll on towards the herd
      if (A.tv > 0.05 || Math.random() < 0.3) { A.tv = 0; A.headT = Math.random() < 0.75 ? 0 : 1; A.t = 4 + Math.random() * 9; A.lookT = rnd(0.9); } else { const H = A.herd, a = Math.random() * TAU, r = Math.random() * (A.kind === 'bison' ? 14 : 9); A.ty = Math.atan2(-(H.z + Math.sin(a) * r - A.pos.z), H.x + Math.cos(a) * r - A.pos.x); A.tv = K.walk * (0.7 + Math.random() * 0.5); A.headT = A.kind === 'hare' ? 1 : 0.62; A.t = 2.5 + Math.random() * 5; A.lookT = 0; }
    }
    if (A.kind === 'coyote' && A.state === 'graze' && A.wound <= 0) { let best = 48, prey = null; for (const O of ANIMALS) if (O.kind === 'hare' && O.state !== 'dead' && O.group.visible) { const e = Math.hypot(O.pos.x - A.pos.x, O.pos.z - A.pos.z); if (e < best) { best = e; prey = O; } } if (prey && Math.random() < dt * 0.25) { A.state = 'hunt'; A.prey = prey; A.t = 22; } }
  } else if (A.state === 'alert') {
    A.tv = 0; A.headT = 1; A.ty = Math.abs(angDiff(awayYaw(A, P.x, P.z) + Math.PI, A.yaw)) > 1.3 ? awayYaw(A, P.x, P.z) + Math.PI : A.yaw; A.lookT = clamp(angDiff(awayYaw(A, P.x, P.z) + Math.PI, A.yaw), -1.3, 1.3);
    if (A.bolt && A.t < 0) flee(A, A.bolt); else if (d < K.flee || A.alert > 1.05) { if (A.t < 0.6 || d < K.flee * 0.6) flee(A, P); } else if (A.t < 0) { A.state = 'graze'; A.t = 1 + Math.random() * 2; A.alert *= 0.5; }
  } else if (A.state === 'flee') {
    A.headT = 1; A.lookT = 0; const hurt = A.wound > 0 ? lerp(0.55, 0.28, clamp(A.wound / K.hp, 0, 1)) : 1; A.tv = K.run * hurt * (0.94 + 0.06 * Math.sin(A.seed)) * (A.t < 1.5 && d > K.flee * 1.6 ? 0.45 : 1); let y = awayYaw(A, d < 120 ? P.x : A.fx, d < 120 ? P.z : A.fz);
    if (A.prey0) y = awayYaw(A, A.prey0.pos.x, A.prey0.pos.z); if (A.kind === 'hare') y += 0.85 * Math.sign(Math.sin(t * 3.1 + A.seed)) * (d < 40 || A.prey0 ? 1 : 0.3); else if (A.herd.m.length > 1) { let sx = 0, sz = 0, n = 0; for (const O of A.herd.m) if (O !== A && O.state === 'flee') { sx += O.pos.x; sz += O.pos.z; n++; } if (n) { const e = Math.atan2(-(sz / n - A.pos.z), sx / n - A.pos.x), far = Math.hypot(sx / n - A.pos.x, sz / n - A.pos.z); y += clamp(angDiff(e, y), -0.5, 0.5) * smoothstep(5, 16, far); } } A.ty = y;
    if (A.t < 0) { if (d < K.flee * 2.2 && !(A.wound > 1)) A.t = 2; else { A.state = 'graze'; A.prey0 = null; A.t = 3; A.tv = 0; A.alert = 0.3; A.herd.x = A.pos.x; A.herd.z = A.pos.z; A.herd.alarm = 0; } }
  } else if (A.state === 'hunt') {
    const O = A.prey; if (!O || O.state === 'dead' || A.t < 0 || d < K.flee * 0.8) { A.state = 'graze'; A.prey = null; A.t = 2; A.tv = 0; } else { const e = Math.hypot(O.pos.x - A.pos.x, O.pos.z - A.pos.z); A.ty = awayYaw(A, O.pos.x, O.pos.z) + Math.PI; A.tv = e > 22 ? 2.6 : e > 11 && O.state !== 'flee' ? 1.0 : K.run; A.headT = e > 11 && O.state !== 'flee' ? 0.45 : 1; A.lookT = 0; if (e < 12 && O.state !== 'flee') { O.prey0 = A; O.state = 'flee'; O.t = 9; O.fx = A.pos.x; O.fz = A.pos.z; } if (e < 0.75) { O.hp = 0; fell(O, fwd(A.yaw), false); A.state = 'eat'; A.t = 26; A.tv = 0; } }
  } else if (A.state === 'eat') { A.tv = 0; A.headT = 0; if (A.t < 0 || d < K.flee) { if (A.prey) A.prey.gone = true; A.prey = null; d < K.flee ? flee(A, P) : (A.state = 'graze'); } }
  else if (A.state === 'charge') {
    A.headT = 0.45; A.lookT = 0; A.tv = K.run * (A.wound > 2 ? 0.75 : 1); A.ty = awayYaw(A, P.x, P.z) + Math.PI; const ridden = CW.mode === 'ride';
    if (d < (ridden ? 1.9 : 1.45) * A.scale) { const f = fwd(A.yaw); bisonHit(f, A.v); A.state = 'flee'; A.t = 7; A.fx = P.x; A.fz = P.z; A.herd.alarm = 0; } else if (A.t < 0) flee(A, P);
  }
  if (A.wound > 0 && A.state !== 'dead') { A.bleed = (A.bleed || 0) + dt * A.wound / K.hp; if (A.bleed > 26) fell(A, fwd(A.yaw), true); }
}
function bisonHit(f, v) {
  harm('cow', CW.mode === 'ride' ? 0.12 : 0.22 + v * 0.03); if (CW.mode === 'ride') harm('horse', 0.16 + v * 0.02); thudSound(CW.pos, 0, 1.6); if (CW.mode === 'ride') { HS.vel.x += f.x * 4; HS.vel.z += f.z * 4; HS.spook = 1.2; HS.speed = Math.max(HS.speed, 4); return; }
  CW.vault = null; CW.vel.set(f.x * (3 + v * 0.45), 0, f.z * (3 + v * 0.45)); CW.vy = 3.1; CW.grounded = false; CW.flV += 5; CW.crouchV = 1.5; dustPuff(CW.pos.x, CW.y, CW.pos.z, 8, 1.2); GUN.aimW = 0;
}
function hurt() { const e = $('hurt'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); CAM.kick += 0.10; CAM.kickY += rnd(0.12); }

/* ---------------- moving over the land ---------------- */
function steer(A, dt) { // look ahead; if the way is blocked, try either side
  const K = A.K; A.chk = (A.chk || 0) - dt; if (A.v < 0.2 && A.tv < 0.2) { A.dodge = 0; return; } if (A.chk > 0) return; A.chk = A.v > 4 ? 0.12 : 0.4; const look = 1.2 + A.v * 0.75, y0 = A.ty, bad = yaw => { const f = fwd(yaw); for (const u of [0.45, 1]) { MT.x = A.pos.x + f.x * look * u; MT.z = A.pos.z + f.z * look * u; const x = MT.x, z = MT.z; if (waterDepth(x, z) > 0.35 || collide(MT, K.r * 1.3, A.y, K.tall) || A.state !== 'charge' && Math.hypot(x - CABIN.x, z - CABIN.z) < 9) return true; if (heightAt(x, z) - A.y > look * u * 0.9) return true; } return false; };
  const base = A.yaw + clamp(angDiff(y0, A.yaw), -0.8, 0.8); if (!bad(base)) { A.dodge = 0; return; } const s = A.dodge ? Math.sign(A.dodge) : Math.random() < 0.5 ? 1 : -1; for (const k of [0.5, -0.5, 1.0, -1.0, 1.7, -1.7, 2.6]) if (!bad(base + k * s)) { A.dodge = angDiff(base + k * s, y0) || 0.01; return; } A.dodge = Math.PI;
}
function moveAnimal(A, dt) {
  const K = A.K; steer(A, dt); const want = A.ty + (A.dodge || 0), acc = A.tv > A.v ? (A.v < 2 ? 5 : 8) : 7; A.v += clamp(A.tv - A.v, -acc * dt, acc * dt);
  const tm = Math.min(A.kind === 'hare' ? 9 : A.kind === 'bison' ? 1.8 : 3.4, 9 / Math.max(A.v, 1.2)) * (A.v < 0.1 ? 0.5 : 1), dy = angDiff(want, A.yaw), go = A.v > 0.05 || Math.abs(dy) > 0.5; A.turn += ((go ? clamp(dy * 3, -tm, tm) : 0) - A.turn) * damp(8, dt); A.yaw += A.turn * dt;
  const f = fwd(A.yaw); A.pos.x += f.x * A.v * dt; A.pos.z += f.z * A.v * dt; MT.x = A.pos.x; MT.z = A.pos.z; if (collide(MT, K.r, A.y, K.tall)) { A.pos.x = MT.x; A.pos.z = MT.z; A.v *= 1 - 1.5 * dt; }
  for (const O of A.herd.m) if (O !== A && O.group.visible) { const ex = A.pos.x - O.pos.x, ez = A.pos.z - O.pos.z, e = Math.hypot(ex, ez), m = (K.r + O.K.r) * 1.5; if (e < m && e > 1e-3 && O.state !== 'dead') { const k = (m - e) * damp(3, dt); A.pos.x += ex / e * k; A.pos.z += ez / e * k; } }
  for (const [o, r] of [[CW.pos, 0.3], [HS.pos, 0.75]]) { const ex = A.pos.x - o.x, ez = A.pos.z - o.z, e = Math.hypot(ex, ez), m = K.r + r; if (e < m && e > 1e-3) { A.pos.x += ex / e * (m - e); A.pos.z += ez / e * (m - e); } }
  const g = heightAt(A.pos.x, A.pos.z); A.y += (g - A.y) * damp(16, dt);
}

/* ---------------- hit, fall ---------------- */
const _a1 = new V3(), _a2 = new V3(), _a3 = new V3(), _a4 = new V3();
function traceAnimals(o, d, best) { // capsules along the trunk and neck, a ball for the head; the heart lies low behind the shoulder
  for (const A of ANIMALS) {
    if (!A.group.visible || A.gone || A.carried) continue; _a1.set(A.pos.x - o.x, A.y + A.S.chest[1] * A.scale * 0.8 - o.y, A.pos.z - o.z); const tc = _a1.dot(d), R = A.S.chest[1] * 1.6 * A.scale; if (tc < -R || tc > best.t + R || _a1.lengthSq() - tc * tc > R * R) continue;
    const B = A.B, s = A.scale, cap = (a, b, r, zone) => { // ray against a capsule, by closest approach of two lines
      const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, wx = o.x - a.x, wy = o.y - a.y, wz = o.z - a.z, aa = ux * ux + uy * uy + uz * uz, bb = ux * d.x + uy * d.y + uz * d.z, c = ux * wx + uy * wy + uz * wz, e = d.x * wx + d.y * wy + d.z * wz, D = aa - bb * bb; let v = D > 1e-9 ? clamp((c - bb * e) / D, 0, 1) : 0; const t = v * bb - e; if (t < 0) return; _a4.set(a.x + ux * v - o.x - d.x * t, a.y + uy * v - o.y - d.y * t, a.z + uz * v - o.z - d.z * t); const q = _a4.length(); if (q > r) return; const tt = Math.max(0, t - Math.sqrt(r * r - q * q)); if (tt < best.t) best = { t: tt, hit: true, mat: 'hide', animal: A, zone, n: d.clone().negate() }; };
    B.hips.getWorldPosition(_a1); B.chest.getWorldPosition(_a2); const dn = A.K.rc * s * 0.45; _a1.y -= dn; _a2.y -= dn; cap(_a1, _a2, A.K.rc * s, 'body'); B.neck1.getWorldPosition(_a1); B.head.getWorldPosition(_a3); cap(_a1, _a3, A.K.rn * s, 'neck'); const W = A.S, hx = A.K.eye[0] - W.head[0], hy = A.K.eye[1] - W.head[1]; B.head.localToWorld(_a1.set(hx * 0.6, hy * 0.6, 0)); B.head.localToWorld(_a2.set(hx * 1.5, hy - (A.kind === 'bison' ? 0.25 : 0.03), 0)); cap(_a1, _a2, A.K.rh * s, 'head');
    for (const L of A.legs) { B[L.b1].getWorldPosition(_a1); cap(_a1, L.foot, 0.045 * s * A.S.chest[1], 'leg'); }
    if (best.animal === A && best.zone === 'body') { const H = A.K.heart; B.chest.localToWorld(_a1.set(H[0] - W.chest[0], H[1] - W.chest[1], 0)); _a2.copy(_a1).sub(o); const t = _a2.dot(d); if (_a2.lengthSq() - t * t < (H[2] * s) ** 2) best.zone = 'heart'; }
  } return best;
}
function hitAnimal(h, d, dmg = 1, few = false) {
  const A = h.animal, p = h.p; woundAt(A, p, d, h.zone, few ? 0.55 : 0.8 + 0.25 * Math.min(2, dmg), !few && h.zone !== 'leg' && (dmg > 1.2 || Math.random() < 0.5)); bloodSpray(p, d, few ? 0.4 : 1); if (A.state !== 'dead' && !few) A.hits++;
  for (let i = 0; i < (few ? 1 : 4); i++) puff(p.x, p.y, p.z, -d.x * Math.random() * 1.5 + rnd(0.7), Math.random() * 0.9, -d.z * Math.random() * 1.5 + rnd(0.7), { T: 0.7, s0: 0.04, s1: 0.30, c: [0.42, 0.35, 0.27], a: 0.35, drag: 3 }); if (!few) { thudSound(p, 0, 0.9); hitMark(); } if (A.state === 'dead') return;
  A.hit.copy(d); const kill = (h.zone === 'head' || h.zone === 'heart') && (dmg >= 1 || A.K.hp < 5) || h.zone === 'neck' && A.K.hp < 5 && dmg >= 1; A.wound += dmg * (h.zone === 'leg' ? 0.5 : h.zone === 'neck' ? 1.5 : 1); A.lame = h.zone === 'leg' ? A.legs.findIndex(L => L.foot.distanceTo(p) < 0.5 * A.scale) : A.lame; A.hp -= dmg * (h.zone === 'leg' ? 0.4 : h.zone === 'neck' ? 2 : 1); A.v *= few ? 0.95 : 0.7;
  if (kill || A.hp <= 0) { fell(A, d, true); for (const O of A.herd.m) if (O !== A && O.state !== 'dead') flee(O, CW.pos); return; }
  if (A.kind === 'bison' && A.dist < 48 && Math.random() < 0.65) { A.state = 'charge'; A.t = 9; bisonSound(A.pos, 1.5); } else flee(A, CW.pos, 4);
}
function fell(A, d, mine) { // the legs go first, then the body rolls over, carried on by its own speed and the slope
  if (A.state === 'dead') return; A.state = 'dead'; A.die = 0; A.fall = 0; A.bleed = 0; A.lame = undefined; const f = fwd(A.yaw), n = normalAt(A.pos.x, A.pos.z), side = d.x * -f.z + d.z * f.x + (n.x * -f.z + n.z * f.x) * 1.5; A.side = (Math.abs(side) > 0.05 ? Math.sign(side) : Math.random() < 0.5 ? 1 : -1); A.rollV = 0; A.roll = 0; A.vx = f.x * A.v; A.vz = f.z * A.v; if (mine) { WILD.kills++; GUN.kills = WILD.kills; questKill(A.kind); }
}
function poseDead(A, dt) {
  if (A.kind === 'foot') return poseFootDead(A, dt);
  const B = A.B, S = A.S, K = A.K, s = A.scale; A.die += dt; const f = fwd(A.yaw), n = normalAt(A.pos.x, A.pos.z), sp = Math.hypot(A.vx, A.vz), st = Math.hypot(n.x, n.z);
  if (sp > 0.02 || st > 0.5) { const fr = Math.max(0, sp - (A.die < 0.3 ? 2.5 : 6.0) * dt) / (sp || 1); A.vx *= fr; A.vz *= fr; if (st > 0.42) { A.vx += n.x * GRAV * 0.5 * dt; A.vz += n.z * GRAV * 0.5 * dt; } A.pos.x += A.vx * dt; A.pos.z += A.vz * dt; MT.x = A.pos.x; MT.z = A.pos.z; if (collide(MT, K.r, A.y, 0.5)) { A.pos.x = MT.x; A.pos.z = MT.z; A.vx *= 0.5; A.vz *= 0.5; } if (sp > 2 && Math.random() < dt * 20) dustPuff(A.pos.x, A.y, A.pos.z, 2, 0.8); }
  A.y = heightAt(A.pos.x, A.pos.z); const sink = smoothstep(0, 0.42, A.die) , hb = S.chest[1] * 0.92, lie = K.lie; if (A.die > 0.22 && A.roll < 1.45) { A.rollV += (2.5 + 9 * Math.sin(A.roll)) * dt * Math.sqrt(0.9 / S.chest[1]); A.roll = Math.min(1.45, A.roll + A.rollV * dt); if (A.roll >= 1.45) { thudSound(A.pos, 0, clamp(S.chest[1] * 1.1, 0.2, 1.2)); dustPuff(A.pos.x, A.y, A.pos.z, 4 + S.chest[1] * 8 | 0, 0.7 + S.chest[1] * 0.5); } }
  const g = A.group, e = 0.5, pit = Math.atan2(heightAt(A.pos.x + f.x * e, A.pos.z + f.z * e) - heightAt(A.pos.x - f.x * e, A.pos.z - f.z * e), 2 * e), bank = -Math.atan2(heightAt(A.pos.x - f.z * e, A.pos.z + f.x * e) - heightAt(A.pos.x + f.z * e, A.pos.z - f.x * e), 2 * e); g.position.set(A.pos.x, A.y, A.pos.z); g.rotation.set(bank * sink, A.yaw, pit * sink, 'YZX');
  const r = A.side * A.roll, k = smoothstep(0.1, 1.2, A.roll), hy = lerp(hb, Math.max(lie * 1.6, hb * 0.45), sink), cy = lerp(hy, lie, k), B0 = B.root; B0.rotation.set(r, 0, 0.05 * sink); B0.position.set(0, cy - hb * Math.cos(r), -hb * Math.sin(r)); B.hips.rotation.set(0, 0, 0); B.spine.rotation.set(0, 0.10 * A.side * k, -0.05 * sink); B.chest.rotation.set(0, 0.06 * A.side * k, 0);
  const dr = damp(7, dt), lim = (b, x, y, z) => { b.rotation.x += (x - b.rotation.x) * dr; b.rotation.y += (y - b.rotation.y) * dr; b.rotation.z += (z - b.rotation.z) * dr; }; lim(B.neck1, 0, -0.14 * A.side * k, -0.55 * sink + 0.25 * k); lim(B.neck2, 0, -0.10 * A.side * k, -0.25 * sink); lim(B.head, 0, 0.04 * A.side * k, -0.10); for (const X of ['L', 'R']) lim(B['ear' + X], 0, 0, -0.2);
  A.legs.forEach((L, i) => { const j = 0.12 * Math.sin(i * 2.1 + A.seed), bent = 1 - k; lim(B[L.up], 0.10 * (L.z * A.side > 0 ? 1 : -1) * k, 0, L.front ? -0.10 + j + 0.35 * bent : 0.18 + j + 0.45 * bent); lim(B[L.b1], 0, 0, L.front ? 0.25 + j - 0.9 * bent : -0.35 + j - 0.7 * bent); lim(B[L.b2], 0, 0, L.front ? -0.55 - j - 0.9 * bent : 0.35 - j + 1.1 * bent); lim(B[L.b3], 0, 0, -0.45); B[L.b3].getWorldPosition(L.foot); });
  for (let i = 1; B['tail' + i]; i++) lim(B['tail' + i], 0, 0, 0.1); g.updateMatrixWorld(true);
}

/* ---------------- standing, walking, running ---------------- */
function poseAnimal(A, dt, t) {
  if (A.kind === 'foot') return poseFootman(A, dt, t);
  const B = A.B, S = A.S, K = A.K, g = A.group, f = fwd(A.yaw), s = A.scale, v = A.v, rn = smoothstep(K.walk * 1.6, K.run * 0.5, v), m = smoothstep(0.03, K.walk * 0.6, v), L0 = S.chest[1], e = 0.35 * L0 * 1.2; for (const b in B) if (B[b].userData.rest) B[b].position.copy(B[b].userData.rest);
  const pit = Math.atan2(heightAt(A.pos.x + f.x * e, A.pos.z + f.z * e) - heightAt(A.pos.x - f.x * e, A.pos.z - f.z * e), 2 * e); A.pitch += (clamp(pit, -0.6, 0.6) - A.pitch) * damp(9, dt); A.bank = lerp(A.bank || 0, clamp(-A.turn * v * 0.03, -0.3, 0.3), damp(6, dt));
  A.head += (A.headT - A.head) * damp(A.state === 'alert' || A.state === 'flee' ? 9 : 2.2, dt); A.look += (A.lookT - A.look) * damp(4, dt); const gz = 1 - A.head, G = K.graze;
  const far = Math.max(...A.legs.map(L => L.init ? Math.hypot(L.plant.x - L.hx, L.plant.z - L.hz) : 0)), step = v > 0.04 || Math.abs(A.turn) > 0.25 || far > 0.16 * s * L0, stride = lerp(K.stride[0], K.stride[1], rn) * s, cad = Math.max(v / stride, step ? 0.9 / Math.sqrt(s * L0) : 0), duty = lerp(0.64, A.kind === 'hare' ? 0.20 : 0.24, rn), off = K.off; if (step) A.phase = (A.phase + cad * dt) % 1; const ph = A.phase;
  const lameK = A.lame !== undefined && A.lame >= 0 ? 1 : 0, bob = K.bob * rn * (0.35 + 0.65 * Math.sin(TAU * (ph - 0.18)) * 0.5 + 0.10) * (A.kind === 'hare' ? 1.1 : 1) - m * (1 - rn) * 0.008 * L0 - lameK * m * 0.04 * L0 * Math.max(0, Math.sin(TAU * ph)), rock = rn * 0.10 * Math.cos(TAU * (ph - 0.09)) * (A.kind === 'bison' ? 0.7 : 1);
  g.position.set(A.pos.x, A.y, A.pos.z); g.rotation.set(A.bank, A.yaw, A.pitch, 'YZX');
  const crouch = A.kind === 'hare' ? 0 : 0, idle = 1 - m; B.root.position.y = bob - gz * G[3] * 0.9 - crouch; B.root.rotation.set(0, 0, rock + gz * G[4] * idle + 0); const bend = A.turn * 0.10;
  const flex = rn * 0.16 * Math.cos(TAU * (ph - 0.94)) * (A.kind === 'bison' ? 0.4 : A.kind === 'hare' ? 2.0 : 1); const wkA = m * (1 - rn); B.hips.rotation.set(0.04 * wkA * Math.sin(TAU * (ph - 0.06)), -bend - 0.05 * wkA * Math.cos(TAU * ph), flex * 0.7); B.spine.rotation.set(-0.03 * wkA * Math.sin(TAU * (ph - 0.06)), bend * 0.5 + 0.05 * wkA * Math.cos(TAU * ph), -flex); B.chest.rotation.set(0, bend - 0.035 * wkA * Math.cos(TAU * (ph - 0.25)), flex * 0.2); g.updateMatrixWorld(true);
  for (let i = 0; i < 4; i++) {
    const L = A.legs[i], o = lerp(off[0][i], off[1][i], rn), p = (ph - o + 4) % 1, home = _a1.set(L.toe[0], 0, L.z); home.applyMatrix4(g.matrixWorld); L.hx = home.x; L.hz = home.z; const st = duty / Math.max(cad, 0.01), sw = (1 - duty) / Math.max(cad, 0.01); let lift = 0, u2 = 0; const lame = A.lame === i;
    if (!L.init) { L.plant.set(home.x, heightAt(home.x, home.z), home.z); L.foot.copy(L.plant); L.from.copy(L.plant); L.init = true; L.down = true; }
    if (step) {
      if (p < duty) { if (!L.down) { L.down = true; L.plant.copy(L.foot); L.plant.y = heightAt(L.plant.x, L.plant.z); if (A.dist < 45) { if (A.kind === 'bison' || A.kind === 'deer' && v > 3) hoofSound(L.plant, v * (A.kind === 'bison' ? 1 : 0.4), A.kind === 'bison' ? 1.1 : 0.35); if (v > 4 && A.kind !== 'hare') dustPuff(L.plant.x, L.plant.y, L.plant.z, 1, A.kind === 'bison' ? 1 : 0.5); } } L.foot.copy(L.plant); }
      else { if (L.down) { L.down = false; L.from.copy(L.foot); } const u = (p - duty) / (1 - duty), k = u * u * (3 - 2 * u), lead = (1 - u) * sw + st * 0.5, x = home.x + f.x * v * lead, z = home.z + f.z * v * lead; L.foot.set(lerp(L.from.x, x, k), lerp(L.from.y, heightAt(x, z), k), lerp(L.from.z, z, k)); lift = lerp(K.lift[0], K.lift[1], rn) * Math.sin(Math.PI * Math.pow(u, 0.8)) * lerp(0.6, 1, m) * (lame ? 1.4 : 1); u2 = Math.sin(Math.PI * u); }
      if (lame && L.down) lift = 0.10 * L0;                                                        // carried, hardly put down
    } else L.foot.copy(L.plant);
    const q = g.worldToLocal(_a2.copy(L.foot)), reach = L0 * 1.05, dx = L.toe[0] - L.J3[0], lx = clamp(q.x - dx, L.J3[0] - reach, L.J3[0] + reach), ly = L.J3[1] + clamp(q.y, -0.3 * L0, 0.5 * L0) + lift, R = B.root, dz = clamp(q.z - L.z, -0.2 * L0, 0.2 * L0);
    legSpace(g, B[L.up], L, lx, ly, L.z + dz, _v3); const tx = _v3.x, hgt = Math.max(0.05, L.J0[1] - _v3.y), pz = R.rotation.z + B.hips.rotation.z + (L.front ? B.spine.rotation.z + B.chest.rotation.z : 0), th = Math.atan2(_v3.z - L.J0[2], hgt), c2 = solveLeg(L, tx, L.J0[1] - hgt / Math.cos(th), B); B[L.up].rotation.x = -th; B[L.b3].rotation.z = -c2 - pz + (L.down ? 0.25 * rn * smoothstep(0, duty, p) : -0.9 * u2 * Math.max(m, 0.4));
  }
  // neck, head, ears, tail
  const br = Math.sin(t * 1.7 + A.seed) * 0.012, nod = -m * (1 - rn) * 0.055 * Math.cos(2 * TAU * (ph - 0.12)) + rn * 0.06 * Math.cos(TAU * (ph - 0.04)), chew = gz * idle * 0.03 * Math.sin(t * 7 + A.seed), up = A.state === 'alert' ? 0.16 : 0, low = rn * (A.kind === 'deer' ? -0.12 : A.kind === 'bison' ? -0.05 : -0.35), ch = A.state === 'charge' ? -0.25 : 0, bl = A.look * (1 - gz * 0.7);
  B.neck2.position.multiplyScalar(1 + 0.16 * gz); B.head.position.multiplyScalar(1 + 0.16 * gz);
  B.neck1.rotation.set(0, bl * 0.35 + bend, lerp(0, G[0], gz) + br + nod + up + low + ch - A.pitch * 0.4 - rock * 0.6); B.neck2.rotation.set(0, bl * 0.35, lerp(0, G[1], gz) + up * 0.4 + nod * 0.4 + low * 0.3); B.head.rotation.set(Math.sin(t * 0.6 + A.seed) * 0.03, bl * 0.35, lerp(0, G[2], gz) - up * 1.1 - nod - low * 1.1 + chew - ch * 0.5);
  A.earT -= dt; if (A.earT < 0) { A.earT = 0.5 + Math.random() * 3; A.ear = [rnd(0.7), rnd(0.7)]; } const fl = rn > 0.5 && A.kind !== 'deer' ? -0.7 : 0; ['L', 'R'].forEach((X, i) => { const b = B['ear' + X], al = A.state === 'alert'; b.rotation.y += ((al ? (X === 'L' ? 1 : -1) * -0.15 + A.look * 0.3 : A.ear[i]) - b.rotation.y) * damp(9, dt); b.rotation.z += (fl - b.rotation.z) * damp(6, dt); });
  const tl = A.kind === 'bison' ? 0.10 + (A.state === 'charge' ? -1.6 : 0) : A.kind === 'coyote' ? -0.3 * rn : A.kind === 'deer' ? (A.state === 'flee' ? -0.35 : 0) : 0, wag = (A.kind === 'bison' ? 0.28 : 0.15) * Math.max(0, Math.sin(t * 0.9 + A.seed)) * Math.sin(t * 8 + A.seed); for (let i = 1; B['tail' + i]; i++) { B['tail' + i].rotation.z += (tl / i - B['tail' + i].rotation.z) * damp(5, dt); B['tail' + i].rotation.x = wag * (i > 1 ? 1 : 0.4); }
}
function updateAnimals(dt, t) {
  if (!WILD.ready) return; wildNoise(); const c = camera.position, cf = fwd(CAM.yaw);
  for (const H of HERDS) { H.alarm = Math.max(0, H.alarm - dt); // the whole herd gone or far off: start again somewhere out of sight
    H.chk = (H.chk || Math.random() * 2) - dt; if (H.chk > 0) continue; H.chk = 2; if (H.rare) { rareHerd(H); continue; } let d = 1e9, live = 0; for (const A of H.m) { if (A.carried) continue; const seen = Math.hypot(A.pos.x - CW.pos.x, A.pos.z - CW.pos.z); if (A.state !== 'dead') live++; else if (A.gone || A.die > 180) { const b = (A.pos.x - c.x) * cf.x + (A.pos.z - c.z) * cf.z < 0; if (seen > 70 || (b && seen > 14)) { A.group.visible = false; A.gone = true; } } if (A.group.visible) d = Math.min(d, seen); }
    if (H.m.every(A => A.carried)) continue; if (d > 240 || (!live && (d === 1e9))) placeHerd(H, 110, 175, true); }
  for (const A of ANIMALS) {
    if (!A.group.visible) continue; if (A.carried) { poseCarried(A, dt, t); continue; } if (A.kind === 'bison' && A.state === 'graze' && (A.low2 = (A.low2 ?? 4 + Math.random() * 20) - dt) < 0) { A.low2 = 14 + Math.random() * 30; if (A.dist < 90) bisonSound(A.pos, 0.6); } bleed(A, dt); const d = A.dist = Math.hypot(A.pos.x - c.x, A.pos.z - c.z), back = (A.pos.x - c.x) * cf.x + (A.pos.z - c.z) * cf.z < -4 && d > 12; if (A.state !== 'dead') { think(A, dt, t); if (A.state !== 'dead') moveAnimal(A, dt); }
    A.lag = (A.lag || 0) + dt; if (back && d > 30 || d > 90 && A.lag < 0.03) { if (A.state !== 'dead' || A.die > 3) { A.group.position.set(A.pos.x, A.y, A.pos.z); if (!back) A.group.rotation.y = A.yaw; continue; } } // nobody is looking closely
    const h = Math.min(A.lag, 0.06); A.lag = 0; const far = d > (34 + A.S.chest[1] * 14) * (Q.animFar ?? 1); if (far !== A.far) { A.far = far; A.mesh.geometry = far ? WILD.kinds[A.kind].far : WILD.kinds[A.kind].near; A.mesh.castShadow = d < 110; } A.fur.visible = d < (40 + A.S.chest[1] * 35) * (Q.furFar ?? 1);
    if (A.state === 'dead') { if (A.die < 4 || A.die < 8 && d < 60) poseDead(A, h); else A.die += h; } else poseAnimal(A, h, t);
  }
  updateBirds(dt, t);
}

/* ---------------- birds ---------------- */
function makeBirds() {
  const paint = (g, f) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(f(p.getX(i), p.getY(i), p.getZ(i)), i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); g.computeVertexNormals(); return g; }, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  const el = (rx, ry, rz, x, y, a = 0) => new THREE.SphereGeometry(1, 18, 12).scale(rx, ry, rz).rotateZ(a).translate(x, y, 0);
  const quill = (span, ch, n, c0, c1, tip) => { // feathers as overlapping blades along +z
    const P = [], Cc = []; for (let i = 0; i < n; i++) { const u = i / (n - 1), z = span * (0.06 + 0.62 * u), a = lerp(0.1, 1.15, u * u), L = ch * lerp(1, 1.35, u), w = span / n * 1.15, dx = -Math.cos(a), dz = Math.sin(a), x0 = ch * 0.28 * (1 - u * 0.6), y = 0.002 * i, e = [x0 + dx * L, y - 0.006, z + dz * L]; const A = [x0, y, z - w / 2], B = [x0, y, z + w / 2], M1 = [x0 + dx * L * 0.7 - dz * w * 0.6, y, z + dz * L * 0.7 + dx * w * 0.6], M2 = [x0 + dx * L * 0.7 + dz * w * 0.6, y, z + dz * L * 0.7 - dx * w * 0.6]; for (const T of [[A, B, M1], [B, M2, M1], [M1, M2, e]]) for (const q of T) { P.push(...q); const k = Math.hypot(q[0] - x0, q[2] - z) / L; Cc.push(...(k > 0.6 ? tip : i % 2 ? c0 : c1)); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.computeVertexNormals(); return g; };
  const qb = rgb('#7d6a56'), qg = rgb('#6f7680'), qk = rgb('#17120f'), qw = rgb('#d9cfbd'), quail = mergeGeometries([paint(el(0.085, 0.058, 0.052, 0, 0, 0.35), (x, y, z) => y < -0.02 ? (vnoise(x * 120, y * 120, z * 120) > 0.5 ? qw : qb) : x > 0.03 ? qg : qb), paint(el(0.030, 0.029, 0.026, 0.088, 0.070), (x, y) => y < 0.062 ? qk : y < 0.070 ? qw : rgb('#6b3f25')), paint(new THREE.ConeGeometry(0.008, 0.020, 8).rotateZ(-Math.PI / 2).translate(0.122, 0.066, 0), () => qk), paint(new THREE.ConeGeometry(0.009, 0.045, 6).rotateZ(-0.7).translate(0.100, 0.115, 0), () => qk), paint(new THREE.BoxGeometry(0.075, 0.006, 0.040).rotateZ(0.35).translate(-0.10, -0.030, 0), () => qg), ...[-1, 1].map(s => paint(new THREE.CylinderGeometry(0.003, 0.003, 0.05, 5).translate(0.005, -0.075, 0.018 * s), () => rgb('#4a3a2c')))]);
  const vk = rgb('#120e0c'), vb = rgb('#1d1613'), vg = rgb('#4b4744'), vult = mergeGeometries([paint(el(0.33, 0.12, 0.13, 0, 0), () => vb), paint(el(0.06, 0.045, 0.04, 0.36, 0.03), () => rgb('#7c2c22')), paint(new THREE.ConeGeometry(0.018, 0.07, 8).rotateZ(-Math.PI / 2).translate(0.44, 0.02, 0), () => rgb('#c9b793')), paint(new THREE.BoxGeometry(0.34, 0.012, 0.20).translate(-0.42, 0, 0), () => vk)]);
  const wq = quill(0.17, 0.095, 8, qb, qg, rgb('#5a4a3c')), wv = quill(0.95, 0.42, 13, vk, vb, vg); for (const g of [wq, wv]) { const n = g.attributes.position.count; void n; }
  const bird = (body, wing, kind, s) => { const g = new THREE.Group(), b = new THREE.Mesh(body, mat), W = [-1, 1].map(k => { const w = new THREE.Mesh(wing, mat); w.scale.z = k; w.position.set(0.01, kind === 'quail' ? 0.028 : 0.04, 0.03 * k); g.add(w); w.castShadow = true; return w; }); b.castShadow = true; g.add(b); g.scale.setScalar(s); scene.add(g); const B = { kind, g, b, W, p: new V3(), v: new V3(), yaw: rnd(3), st: 'ground', t: Math.random() * 3, seed: Math.random() * 40, r: kind === 'quail' ? 0.085 : 0.3, flock: null, tv: 0 }; BIRDS.push(B); return B; };
  for (let f = 0; f < 2; f++) { const F = { m: [], x: 0, z: 0 }; for (let i = 0; i < 7; i++) { const b = bird(quail, wq, 'quail', 1.15 + Math.random() * 0.15); b.flock = F; F.m.push(b); } const s = wildSpot(18 + f * 16, 46 + f * 30, false) || { x: 25, z: 20 }; landFlock(F, s.x, s.z); } for (let i = 0; i < 2; i++) { const b = bird(vult, wv, 'vulture', 1.15); b.st = 'soar'; b.R = 34 + i * 22; b.h = 46 + i * 15; b.ph = i * 2.5; }
}
function landFlock(F, x, z) { F.x = x; F.z = z; F.m.forEach((b, i) => { const a = i * 2.4, d = 0.5 + Math.sqrt(i) * 0.7; b.p.set(x + Math.cos(a) * d, 0, z + Math.sin(a) * d); b.p.y = heightAt(b.p.x, b.p.z) + 0.115; b.v.set(0, 0, 0); b.st = 'ground'; b.t = Math.random() * 3; b.g.visible = true; }); }
function flush(F, from) { if (F.up) return; F.up = true; flutterSound(F.m[0].p); const a0 = Math.atan2(F.z - from.z, F.x - from.x); F.m.forEach(b => { if (b.st !== 'ground') return; b.st = 'wait'; b.t = Math.random() * 0.35; const a = a0 + rnd(0.75), s = 8 + Math.random() * 4; b.dir = [Math.cos(a) * s, 4.2 + Math.random() * 2.2, Math.sin(a) * s]; }); }
function dropBird(b, d) { b.st = 'fall'; b.v.x += d.x * 3; b.v.z += d.z * 3; b.sp = rnd(9); bloodSpray(b.p, d, 0.5); WILD.kills++; GUN.kills = WILD.kills; questKill('quail'); for (let i = 0; i < 9; i++) puff(b.p.x, b.p.y, b.p.z, rnd(0.9), rnd(0.8), rnd(0.9), { T: 1.6, s0: 0.03, s1: 0.06, c: [0.42, 0.37, 0.31], a: 0.8, drag: 3, g: 0.4 }); if (b.flock) flush(b.flock, CW.pos); }
function updateBirds(dt, t) {
  const seen = new Set();
  for (const b of BIRDS) {
    const g = b.g, F = b.flock; if (F && !seen.has(F)) { seen.add(F); const d = Math.hypot(F.x - CW.pos.x, F.z - CW.pos.z), n = CW.mode === 'ride' ? 6 + Math.abs(HS.speed) * 1.6 : 4.5 + CW.speed * 1.5; if (!F.up && (d < n || WILD.bang > 1 && d < 55)) flush(F, CW.pos); if (d > 170 || F.up && F.m.every(m => m.st === 'ground' || m.st === 'dead')) { if (d > 170) { const s = wildSpot(60, 110, true); if (s) { landFlock(F, s.x, s.z); F.up = false; } } else { F.up = false; let x = 0, z = 0, k = 0; for (const m of F.m) if (m.st === 'ground') { x += m.p.x; z += m.p.z; k++; } if (k) { F.x = x / k; F.z = z / k; } else F.x += 1e3; } } }
    if (b.st === 'soar') { b.ph += dt * 8.5 / b.R; const cx = b.cx ?? (b.cx = CW.pos.x), cz = b.cz ?? (b.cz = CW.pos.z); b.cx += (CW.pos.x - cx) * dt * 0.02; b.cz += (CW.pos.z - cz) * dt * 0.02; b.p.set(b.cx + Math.cos(b.ph) * b.R, heightAt(b.cx, b.cz) + b.h + Math.sin(t * 0.13 + b.seed) * 6, b.cz + Math.sin(b.ph) * b.R); g.position.copy(b.p); g.rotation.set(-0.30 + Math.sin(t * 0.9 + b.seed) * 0.05, -b.ph - Math.PI / 2, 0.03, 'YXZ'); const fl = Math.max(0, Math.sin(t * 0.21 + b.seed) - 0.86) * 4, a = 0.20 + fl * Math.sin(t * 7); b.W[0].rotation.x = a; b.W[1].rotation.x = -a; continue; }
    if (b.st === 'dead' || !g.visible) continue; b.t -= dt; const gy = heightAt(b.p.x, b.p.z) + 0.115; let fold = 0, flap = 0, pitch = 0;
    if (b.st === 'ground') { if (b.t < 0) { b.t = 0.6 + Math.random() * 2.6; b.peck = Math.random() < 0.6; b.tv = b.peck ? 0 : 0.35 + Math.random() * 0.5; if (!b.peck) b.yaw += rnd(1.3); if (F && Math.hypot(b.p.x - F.x, b.p.z - F.z) > 4) b.yaw = Math.atan2(-(F.z - b.p.z), F.x - b.p.x); } const f = fwd(b.yaw); b.p.x += f.x * b.tv * dt; b.p.z += f.z * b.tv * dt; b.p.y = gy; pitch = b.peck ? -0.55 * Math.max(0, Math.sin(b.t * 9)) : 0.06 * Math.sin(t * 22) * (b.tv > 0 ? 1 : 0); fold = 1; }
    else if (b.st === 'wait') { fold = 1; if (b.t < 0) { b.st = 'fly'; b.t = 3.2 + Math.random() * 2; b.v.set(...b.dir); } }
    else if (b.st === 'fly') { b.v.y += (b.t > 2.2 ? 1.2 - b.v.y * 0.9 : -1.6 - b.v.y * 1.2) * dt; MT.x = b.p.x; MT.z = b.p.z; if (collide(MT, 0.6, b.p.y, 0.2)) { b.v.y += 14 * dt; } b.p.addScaledVector(b.v, dt); b.yaw = Math.atan2(-b.v.z, b.v.x); flap = b.t > 1.0 ? 1 : 0.15; pitch = clamp(b.v.y * 0.07, -0.3, 0.5); const low = gy + 0.9; if (b.t > 0.3 && b.p.y < low) b.p.y = low; if (b.t < 0.3 && b.p.y <= gy + 0.05) { if (waterDepth(b.p.x, b.p.z) > 0.02) b.t = 1.6; else { b.st = 'ground'; b.t = 1; b.p.y = gy; } } }
    else if (b.st === 'fall') { b.v.y -= GRAV * dt; b.v.multiplyScalar(1 - 0.6 * dt); b.p.addScaledVector(b.v, dt); g.rotation.x += b.sp * dt; g.rotation.z += b.sp * 0.6 * dt; if (b.p.y < gy - 0.05) { b.p.y = gy - 0.055; b.st = 'dead'; g.rotation.set(2.6, b.yaw, 0); thudSound(b.p, 0, 0.25); } g.position.copy(b.p); b.W[0].rotation.set(0.5, 0.6, 0); b.W[1].rotation.set(-0.2, -0.4, 0); continue; }
    g.position.copy(b.p); g.rotation.set(0, b.yaw, pitch, 'YZX'); const w = fold ? 0 : flap * 1.05 * Math.sin(t * 62 + b.seed) + 0.25; for (const k of [0, 1]) { const s = k ? 1 : -1; b.W[k].rotation.set(fold ? s * 0.25 : -s * w, fold ? -s * 1.38 : 0, 0); b.W[k].scale.set(fold ? 0.42 : 1, 1, s * (fold ? 0.62 : 1)); }
  }
}
function traceBirds(o, d, best) { for (const b of BIRDS) { if (b.st === 'dead' || b.st === 'fall' || !b.g.visible) continue; _a1.subVectors(b.p, o); const t = _a1.dot(d); if (t < 0 || t > best.t || _a1.lengthSq() - t * t > b.r * b.r) continue; best = { t, hit: true, mat: 'bird', bird: b, n: d.clone().negate() }; } return best; }
