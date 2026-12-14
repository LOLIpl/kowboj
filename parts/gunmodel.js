
/* =====================================================================
   Single-action revolver (.45, 5.5" barrel) from real dimensions, in metres.
   Local frame: +x = muzzle, +y = up, +z = right side; origin = web of the hand.
   ===================================================================== */
function noisy(mat, body, decl = '') { // small per-pixel variation on standard materials, in object space
  mat.onBeforeCompile = sh => {
    sh.uniforms.uN3 = { value: N3 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; ${NOISE_GLSL} ${decl} float gR = 0.0; float gH = 0.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 P = vRest; ${body} }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + gR, 0.05, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumpN(normal, -vViewPosition, gH);');
  };
  mat.customProgramCacheKey = () => body; return mat;
}
const GMAT = {
  blued: noisy(new THREE.MeshPhysicalMaterial({ color: 0x3b4250, metalness: 1, roughness: 0.27 }),
    'float a = fbm3(P, 60.0), s = nz(P * vec3(0.08, 1.0, 1.0), 2600.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.27, 0.24), smoothstep(0.56, 0.74, a) * 0.55); gR = (a - 0.5) * 0.35 + (s - 0.5) * 0.14;'),
  frame: noisy(new THREE.MeshPhysicalMaterial({ color: 0x6a6660, metalness: 1, roughness: 0.33 }),
    'vec2 a = nz2(P, 130.0), b = nz2(P, 260.0); vec3 c = mix(vec3(0.17, 0.19, 0.25), vec3(0.36, 0.28, 0.20), smoothstep(0.35, 0.65, a.x * 0.7 + b.x * 0.3)); c = mix(c, vec3(0.42, 0.42, 0.43), smoothstep(0.55, 0.8, a.y)); diffuseColor.rgb = c; gR = (b.y - 0.5) * 0.25;'),
  brass: noisy(new THREE.MeshPhysicalMaterial({ color: 0xb98a3c, metalness: 1, roughness: 0.3 }), 'float a = fbm3(P, 90.0); diffuseColor.rgb *= mix(0.55, 1.15, a); gR = (a - 0.5) * 0.5;'),
  steel: noisy(new THREE.MeshPhysicalMaterial({ color: 0xa8a29a, metalness: 1, roughness: 0.34 }), 'float a = fbm3(P, 91.0); diffuseColor.rgb *= mix(0.5, 1.12, a); gR = (a - 0.5) * 0.5;'),
  lead: new THREE.MeshStandardMaterial({ color: 0x6d6a68, metalness: 0.8, roughness: 0.6 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x08080a, metalness: 0.4, roughness: 0.9 }),
  walnut: noisy(new THREE.MeshPhysicalMaterial({ color: 0x5a3018, metalness: 0, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
    'float g = nz(P * vec3(1.0, 0.16, 1.0) + nz(P, 60.0) * 0.004, 900.0), b = nz(P * vec3(1.0, 0.25, 1.0), 190.0); diffuseColor.rgb *= mix(0.5, 1.35, b) * mix(0.75, 1.15, g); gR = (g - 0.5) * 0.2; gH = g * 0.00008;'),
};
function loftRings(rings, K = 20) { // rings: [centre, axisU, axisV, ru, rv, power]
  const P = [], I = [], n = rings.length;
  for (const [c, u, v, ru, rv, pw = 2] of rings) for (let k = 0; k < K; k++) {
    const a = k / K * TAU, ca = Math.cos(a), sa = Math.sin(a), e = 2 / pw;
    P.push(...vadd(c, vadd(vmul(u, Math.sign(ca) * Math.pow(Math.abs(ca), e) * ru), vmul(v, Math.sign(sa) * Math.pow(Math.abs(sa), e) * rv))));
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + (k + 1) % K, c = a + K, d = b + K; I.push(a, b, c, b, d, c); }
  const c0 = P.length / 3; P.push(...rings[0][0], ...rings[n - 1][0]);
  for (let k = 0; k < K; k++) { I.push(c0, (k + 1) % K, k); I.push(c0 + 1, (n - 1) * K + k, (n - 1) * K + (k + 1) % K); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const shapeOf = pts => { const s = new THREE.Shape(); s.moveTo(...pts[0]); for (const p of pts.slice(1)) p.length === 4 ? s.quadraticCurveTo(...p) : s.lineTo(...p); s.closePath(); return s; };
function extr(shape, depth, bevel = 0.0012, seg = 2) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: seg, curveSegments: 14 });
  g.translate(0, 0, -(depth - bevel * 2) / 2); return g;
}
const CASING = new THREE.LatheGeometry([[0, 0], [0, 0.0064], [0.0012, 0.0064], [0.0013, 0.0055], [0.026, 0.0054]].map(([y, r]) => new THREE.Vector2(r, y)), 18).rotateZ(-Math.PI / 2);
function makeRevolver() {
  const G = new THREE.Group(), X = new THREE.Group(); G.add(X);
  X.position.set(0.062, 0.030, 0);                                       // bore axis sits above the web of the hand
  const add = (geo, mat, parent = X) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const cyl = (r1, r2, len, x, y = 0, z = 0, seg = 28) => { const g = new THREE.CylinderGeometry(r2, r1, len, seg); g.rotateZ(-Math.PI / 2); g.translate(x + len / 2, y, z); return g; };
  // barrel with a crowned muzzle, ejector tube, front sight
  add(new THREE.LatheGeometry([[0.0, 0.0105], [0.004, 0.0098], [0.010, 0.0090], [0.1385, 0.0079], [0.1400, 0.0072], [0.1400, 0.0058], [0.1300, 0.0056], [0.1300, 0.0]].map(([y, r]) => new THREE.Vector2(r, y)), 32).rotateZ(-Math.PI / 2), GMAT.blued);
  add(cyl(0.0055, 0.0055, 0.0015, 0.1292), GMAT.dark);
  add(cyl(0.0052, 0.0049, 0.098, 0.002, -0.0136, 0.0052, 16), GMAT.blued);
  add(new THREE.SphereGeometry(0.0049, 14, 10).translate(0.100, -0.0136, 0.0052), GMAT.blued);
  add(extr(shapeOf([[0.112, 0.006], [0.134, 0.006], [0.1335, 0.0105], [0.130, 0.0165, 0.122, 0.0135], [0.112, 0.006]]), 0.0024, 0.0004), GMAT.blued);
  // frame with the cylinder window cut out
  const fr = shapeOf([[0.0, 0.0105], [0.004, 0.006], [0.006, -0.012], [0.002, -0.030], [-0.004, -0.0375], [-0.046, -0.0395], [-0.062, -0.034], [-0.073, -0.020], [-0.074, -0.004], [-0.066, 0.006], [-0.054, 0.0115], [-0.030, 0.0125], [0.0, 0.0105]]);
  const win = new THREE.Path(); win.moveTo(-0.0435, 0.0082); win.lineTo(-0.0010, 0.0072); win.lineTo(-0.0010, -0.0325); win.lineTo(-0.0435, -0.0325); win.closePath(); fr.holes.push(win);
  add(extr(fr, 0.0155, 0.0022, 3), GMAT.frame);
  add(new THREE.CylinderGeometry(0.0212, 0.0198, 0.0085, 36).rotateZ(Math.PI / 2).translate(-0.0490, -0.0118, 0), GMAT.frame); // recoil shield
  add(cyl(0.0058, 0.0058, 0.003, 0.0035, -0.0122), GMAT.steel);                                                              // base pin
  add(new THREE.SphereGeometry(0.0092, 16, 12).scale(0.6, 1, 0.5).translate(-0.0505, -0.0105, 0.0170), GMAT.frame);          // loading gate
  for (const [x, y] of [[-0.052, -0.030], [-0.062, -0.010], [-0.006, -0.0330]]) for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.0021, 0.0021, 0.001, 12).rotateX(Math.PI / 2).translate(x, y, s * 0.0080), GMAT.steel);
  // cylinder: six flutes, six chambers
  const drum = new THREE.Group(); drum.position.set(-0.0222, -0.0118, 0); X.add(drum);
  const dr = 0.0206, sh = new THREE.Shape();
  for (let i = 0; i < 144; i++) {
    const a = i / 144 * TAU, u = Math.abs(wrapA((a * 6) % TAU)) / 6, d = u < 0.21 ? Math.sqrt(Math.max(0, 1 - (u / 0.21) ** 2)) * 0.0034 : 0, r = dr - d;
    if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  sh.closePath();
  const full = new THREE.Shape(); full.absarc(0, 0, dr, 0, TAU);
  const chambers = [], hole = s => { for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU, p = new THREE.Path(); p.absarc(Math.cos(a) * 0.0127, Math.sin(a) * 0.0127, 0.0056, 0, TAU, true); s.holes.push(p); } };
  hole(sh); hole(full);
  const toX = g => g.rotateY(Math.PI / 2);
  add(toX(new THREE.ExtrudeGeometry(sh, { depth: 0.0275, bevelEnabled: false, curveSegments: 12 })).translate(-0.0072, 0, 0), GMAT.blued, drum);
  add(toX(new THREE.ExtrudeGeometry(full, { depth: 0.0122, bevelEnabled: false, curveSegments: 40 })).translate(-0.0198, 0, 0), GMAT.blued, drum);
  add(cyl(0.0185, 0.0185, 0.001, -0.004), GMAT.dark, drum);
  for (let i = 0; i < 6; i++) {
    const a = (i + 0.5) / 6 * TAU, g = new THREE.Group(); g.position.set(-0.0206, Math.sin(a) * 0.0127, -Math.cos(a) * 0.0127);
    const shell = add(CASING, GMAT.brass, g), bullet = add(new THREE.SphereGeometry(0.0054, 14, 10).scale(1.5, 1, 1).translate(0.031, 0, 0), GMAT.lead, g);
    drum.add(g); chambers.push({ g, shell, bullet });
  }
  // hammer, trigger, guard
  const hammer = new THREE.Group(); hammer.position.set(-0.060, -0.014, 0); X.add(hammer);
  add(extr(shapeOf([[-0.004, -0.004], [0.005, -0.002], [0.0065, 0.016], [0.0085, 0.0235], [0.004, 0.0255], [-0.002, 0.0265], [-0.012, 0.0345, -0.0175, 0.0335], [-0.0165, 0.0300], [-0.008, 0.0270, -0.0065, 0.018], [-0.004, -0.004]]), 0.0062, 0.0008), GMAT.steel, hammer);
  const trigger = new THREE.Group(); trigger.position.set(-0.034, -0.036, 0); X.add(trigger);
  add(extr(shapeOf([[-0.004, 0.003], [0.003, 0.003], [0.0015, -0.008, 0.0065, -0.0190], [0.0035, -0.0205], [-0.004, -0.010, -0.004, 0.003]]), 0.0050, 0.0008), GMAT.steel, trigger);
  const gc = new THREE.CatmullRomCurve3([[-0.004, -0.037], [-0.0035, -0.050], [-0.013, -0.063], [-0.029, -0.066], [-0.045, -0.059], [-0.055, -0.044], [-0.061, -0.037]].map(([x, y]) => new V3(x, y, 0)));
  const gg = new THREE.TubeGeometry(gc, 30, 0.0022, 8); gg.scale(1, 1, 1.9); add(gg, GMAT.frame);
  // grip: plough-handle shape, walnut panels on a steel strap
  const spine = [[-0.0635, -0.014, 0.0150], [-0.0705, -0.028, 0.0140], [-0.0770, -0.045, 0.0140], [-0.0835, -0.063, 0.0152], [-0.0905, -0.081, 0.0172], [-0.0980, -0.097, 0.0198], [-0.1005, -0.1015, 0.0188]];
  const rg = w => spine.map(([x, y, r], i) => { const a = spine[Math.max(i - 1, 0)], b = spine[Math.min(i + 1, spine.length - 1)], t = vnorm([b[0] - a[0], b[1] - a[1], 0]); return [[x, y, 0], [-t[1], t[0], 0], [0, 0, 1], r * (w ? 1 : 0.93), w ? 0.0046 : 0.0112 + 0.0032 * (i / 6), w ? 4 : 2.5]; });
  add(loftRings(rg(false), 24), GMAT.walnut); add(loftRings(rg(true), 24), GMAT.frame);
  G.userData = { drum, chambers, hammer, trigger, muzzle: new V3(0.062 + 0.141, 0.030, 0), gate: new V3(0.062 - 0.05, 0.018, 0.02) };
  return G;
}
