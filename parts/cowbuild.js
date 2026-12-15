
/* ---------------- neckerchief and holster ---------------- */
const SCARF_M = garment(() => {
  CUR_MAT = 'roll';
  const T = basis([1, -0.34, 0], [0.34, 1, 0]), c = [-0.004, 1.500, 0];
  pushPrim({ op: 0, k: 0.02, bone: 'neck', glsl: '', js: (x, y, z) => {
    const p = [x - c[0], y - c[1], z], u = vdot(p, T[0]), v = vdot(p, T[1]), a = Math.atan2(z, u), R = 0.0640 + 0.0065 * Math.cos(a), q = Math.hypot(u, z) - R;
    return Math.hypot(q * 1.15, v * 0.80) - (0.0155 + 0.003 * Math.sin(a * 5 + v * 60) + 0.004 * Math.max(0, Math.cos(a))); } }, [-0.10, 1.43, -0.1], [0.1, 1.57, 0.1]);
  CUR_MAT = 'bib';
  pushPrim({ op: 0, k: 0.014, bone: 'chest', glsl: '', js: (x, y, z) => { // soft triangle hanging over the collar bones
    const t = clamp((1.492 - y) / 0.125, 0, 1), w = 0.070 * (1 - t * 0.93), cx = 0.073 + 0.042 * Math.sin(t * 1.9) - z * z * 5.5 + 0.004 * Math.sin(z * 120 + y * 40) * t;
    return Math.max(Math.abs(x - cx) * 0.8 - 0.0052, (Math.abs(z) - w) * 0.75, (y - 1.50) * 0.9, (1.365 - y) * 0.9); } }, [0.02, 1.36, -0.08], [0.13, 1.51, 0.08]);
  CUR_MAT = null;
});
const SCARF = { red: C('#8e1d17'), cream: C('#cdbf9f') };
function colorScarf(q, o) {
  const { x, y, z } = q, v = y / 0.0165, row = Math.floor(v), u = Math.atan2(z, x) * 0.07 / 0.0165 + (row & 1) * 0.5;
  const fu = u - Math.floor(u) - 0.5, fv = v - row - 0.5;
  o.c.copy(SCARF.red); o.c.lerp(SCARF.cream, (1 - smoothstep(0.14, 0.24, Math.hypot(fu, fv))) * 0.75);
  o.rough = 0.85; o.sheen = 0.6; o.bump = 1; o.pat[1] = 0.15; o.pat[2] = 0.05;
}
const scarfFolds = q => (foldN(q.x * 18, q.y * 40 + Math.abs(q.z) * 30, q.z * 18) - 0.6) * 0.006;
const HOLSTER_M = garment(() => {
  CUR_MAT = 'holster'; const z0 = 0.2045;
  Cone([0.004, 0.925, z0], [0.010, 0.765, z0 + 0.004], 0.0375, 0.0250, 0.01, 'holster', [1, 1, 0.66]);
  Ell([0.002, 0.915, 0.1855], [0.036, 0.075, 0.0065], 0.008, 'holster');                                  // skirt against the leg
  Cone([0.006, 0.99, z0], [0.0105, 0.79, z0 + 0.003], 0.0300, 0.0185, 0.002, 'holster', [1, 1, 0.60], 1);  // hollow
  pushPrim({ op: 1, k: 0.003, bone: 'holster', glsl: '', js: (x, y, z) => z < 0.1915 ? 1 : (0.915 + 0.016 * Math.cos((x + 0.01) * 60)) - y }, [-0.06, 0.90, 0.19], [0.06, 1.02, 0.25]);
  CUR_MAT = null;
});
const HOLSTER_C = C('#5f3518');
function colorHolster(q, o) {
  const { x, y, z } = q; o.c.copy(HOLSTER_C); o.rough = 0.46; o.sheen = 0.05; o.bump = 2; o.pat[0] = 0.3 + 0.4 * smoothstep(0.79, 0.76, y); o.pat[1] = 0.12;
  o.pat[2] = Math.min(Math.abs(y - 0.905 - 0.016 * Math.cos((x + 0.01) * 60)), Math.abs(y - 0.835), Math.abs(y - 0.824), Math.abs(x + 0.024 - (0.9 - y) * 0.09));
  if (z < 0.19 && y > 0.9) o.pat[2] = 0.05;
}

/* =====================================================================
   Build the cowboy: garments, hat, hair, belt, holster, small hardware
   ===================================================================== */
const cowU = { uBreath: { value: 0 } };
let COW = null;
// bind a static geometry (in rest-pose space) to the cowboy, taking weights from the garment under it
function skinnedPart(geo, M, skel, mat) {
  useModel(M); const p = geo.attributes.position, n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), D = new Float32Array(BONE_COUNT);
  for (let i = 0; i < n; i++) { const s = skinAt(p.getX(i), p.getY(i), p.getZ(i), D); for (let k = 0; k < 4; k++) { si[i * 4 + k] = s[k]; sw[i * 4 + k] = s[4 + k]; } }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); skinLike(geo, M);
  const m = new THREE.SkinnedMesh(geo, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.bind(skel, new THREE.Matrix4()); return m;
}
const mergeAny = list => mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g));
function strandMesh(list, mat) { // short hairs as two-sided ribbons: {p, d, n, len, w, curl, c}
  const K = 4, P = [], N = [], Cc = [], I = [];
  for (const s of list) {
    let p = s.p.slice(), d = vnorm(s.d); const side = vnorm(vcross(d, s.n)), v0 = P.length / 3;
    for (let i = 0; i <= K; i++) {
      const t = i / K, w = s.w * (1 - t * 0.85), k = lerp(0.6, 1.1, t);
      for (const e of [0.5, -0.5]) { P.push(p[0] + side[0] * w * e, p[1] + side[1] * w * e, p[2] + side[2] * w * e); N.push(s.n[0], s.n[1], s.n[2]); Cc.push(s.c[0] * k, s.c[1] * k, s.c[2] * k); }
      d = vnorm(vadd(d, s.curl)); p = vmad(p, d, s.len / K);
    }
    for (let i = 0; i < K; i++) { const a = v0 + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, mat); m.castShadow = false; m.receiveShadow = true; return m;
}
async function buildCowboy(p0 = 0.44, p1 = 0.80) {
  useModel(SHIRT_M); const R = makeBones(), k = Q.cow, skel = new THREE.Skeleton(R.bones);
  const group = new THREE.Group(); group.add(R.bones[0]); group.updateMatrixWorld(true); skel.calculateInverses();
  const mat = makeCreatureMaterial(cowU), matD = makeCreatureMaterial(cowU); matD.side = THREE.DoubleSide;
  const cm = ex => makeCreatureMaterial({ ...cowU, ...ex });
  const matShirt = cm({ uTint: CLOTH_U.tint.shirt }), matVest = cm({ uTint: CLOTH_U.tint.vest }), matPants = cm({ uTint: CLOTH_U.tint.pants, uFade: CLOTH_U.fade }), matScarf = cm({ uScarfA: CLOTH_U.scarfA, uScarfB: CLOTH_U.scarfB });
  let verts = 0; const parts = {};
  const add = async (name, M, h, fn, disp, o = {}, mt = mat) => {
    const a = p0 + (p1 - p0) * Object.keys(parts).length / 8;
    const r = await meshModel(M, { h: h * k, displace: disp, ...o }, fn, 'Ubieram kowboja…', a, a + (p1 - p0) / 8);
    const m = new THREE.SkinnedMesh(r.geo, mt); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.bind(skel, new THREE.Matrix4()); group.add(m); parts[name] = m; verts += r.stats.verts;
  };
  await add('shirt', SHIRT_M, 0.0048, colorShirt, shirtFolds, { baked: 'koszula' }, matShirt);
  await add('vest', VEST_M, 0.0042, colorVest, vestFolds, { baked: 'kamizelka' }, matVest);
  await add('jeans', JEANS_M, 0.0050, colorJeans, jeansFolds, { baked: 'dzinsy' }, matPants);
  await add('boots', BOOTS_M, 0.0034, colorBoots, bootFolds, { smooth: 1, ao: 0.6, baked: 'buty' });
  await add('gloves', GLOVES_M, 0.0022, colorGloves, gloveFolds, { fall: 0.0032, smooth: 1, ao: 0.22, baked: 'rekawice', dense: true });
  await add('head', HEAD_M, 0.0019, colorHead, null, { smooth: 1, ao: 0.28, fall: 0.02, baked: 'glowa', dense: true });
  await add('scarf', SCARF_M, 0.0032, colorScarf, scarfFolds, { smooth: 1, ao: 0.4, fall: 0.02, baked: 'chusta' }, matScarf);
  await add('holster', HOLSTER_M, 0.0028, colorHolster, null, { smooth: 1, ao: 0.4 });
  const B = R.by, W = R.worldPos, at = (bone, obj, p) => { obj.position.set(p[0] - W[bone][0], p[1] - W[bone][1], p[2] - W[bone][2]); B[bone].add(obj); return obj; };
  const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
  const strapOpt = (color, pat = [0.3, 0.12, 0.05]) => ({ color, rough: 0.5, bump: 2, pat });

  /* hat */
  const hat = new THREE.Group(); // filled by wearHat()
  hat.rotation.z = -0.075; at('head', hat, [-0.012, 1.752, 0]);

  /* eyes: sclera, iris and pupil drawn per pixel; a lid shell closes over them when he blinks */
  const eyeM = noisy(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 0.6 }),
    `vec3 e = normalize(P); float a = acos(clamp(e.x, -1.0, 1.0)), th = atan(e.z, e.y);
     float fib = nz(vec3(cos(th) * 0.10, sin(th) * 0.10, a * 0.02), 260.0), vein = smoothstep(0.62, 0.78, nz(e * 0.1, 210.0)) * smoothstep(0.5, 1.1, a);
     vec3 scl = mix(vec3(0.31, 0.27, 0.235), vec3(0.30, 0.11, 0.08), vein * 0.5 + smoothstep(0.9, 1.4, a) * 0.35);
     vec3 iri = mix(vec3(0.06, 0.085, 0.095), vec3(0.17, 0.215, 0.21), fib) * mix(1.25, 0.65, smoothstep(0.25, 0.5, a)); iri = mix(vec3(0.20, 0.13, 0.06), iri, smoothstep(0.17, 0.30, a));
     vec3 c = mix(iri, vec3(0.012, 0.014, 0.016), smoothstep(0.44, 0.50, a)); c = mix(c, scl, smoothstep(0.50, 0.545, a)); c = mix(vec3(0.003), c, smoothstep(0.155, 0.185, a));
     diffuseColor.rgb = c * (0.55 + 0.45 * smoothstep(0.55, -0.1, e.y));`);
  const eyes = [], lids = [];
  for (const s of [-1, 1]) {
    const e = at('head', new THREE.Group(), EYE_C(s)), ball = mesh(new THREE.SphereGeometry(EYE_R * 0.985, 36, 28), eyeM); ball.castShadow = false; e.add(ball); eyes.push(ball);
    const lid = mesh(dress(new THREE.SphereGeometry(EYE_R + 0.0007, 28, 14, 0, TAU, 0, Math.PI * 0.42), { color: '#9a6448', rough: 0.5, sheen: 0.05, bump: 3 }), matD); lid.castShadow = false; e.add(lid); lids.push(lid);
  }

  /* hair, brows, moustache, stubble */
  useModel(HEAD_M); const r = mulberry32(77), hs = [], base = CC.hair;
  const col = (k, g = 0) => { const v = k * (0.65 + r() * 0.8); return [lerp(base.r, 0.22, g) * v, lerp(base.g, 0.17, g) * v, lerp(base.b, 0.13, g) * v]; };
  const onSkin = (c, d) => { const s = marchToSurface(c, vnorm(d), 0.2), n = gradJS(s, 0.0015); return { p: vmad(s, n, -0.0008), n }; };
  const HD = Math.max(0.5, Q.hair);
  for (let i = 0; i < 2600 * HD; i++) { // moustache: grows from under the nose, combed out and down over the upper lip
    const s = i & 1 ? 1 : -1, u = Math.pow(r(), 0.85), v = r(), o = onSkin([0.04, lerp(1.6435, 1.6345, v) - u * u * 0.0095, 0.0008 * s + u * 0.0300 * s], [1, 0, 0.2 * u * s]);
    hs.push({ p: o.p, n: o.n, d: vadd(vmul(o.n, 0.62), [0.0, -0.50 - 0.25 * u, (0.30 + 0.62 * u) * s]), len: (0.0085 + 0.0055 * r() + 0.005 * u) * (0.75 + 0.25 * Math.sin(u * 40 + v * 9)), w: 0.00030, curl: vadd(vmul(o.n, -0.16), [0, -0.13 + 0.04 * u, 0.06 * s]), c: col(1.25, r() < 0.22 ? 0.75 : 0.22 * r()) });
  }
  for (let i = 0; i < 640 * HD; i++) { // brows
    const s = i & 1 ? 1 : -1, u = r(), z = lerp(0.0115, 0.053, u), y = 1.7165 + 0.0035 * Math.sin(u * 2.2) - 0.0035 * u * u + (r() - 0.5) * 0.0068 * (1 - u * 0.55), o = onSkin([0.02, y, z * s], [1, 0, 0.25 * u * s]);
    hs.push({ p: o.p, n: o.n, d: vadd(vmul(o.n, 0.35), [0, 0.55 - u * 0.9, s * (0.35 + u)]), len: 0.0055 + 0.0040 * r(), w: 0.00023, curl: vmul(o.n, -0.10), c: col(0.9) });
  }
  const hp = parts.head.geometry.attributes, hi = parts.head.geometry.index.array, nt = hi.length / 3, bc = [0, 0, 0], mix3 = (a, t) => [0, 1, 2].map(k => a.getComponent(hi[t], k) * bc[0] + a.getComponent(hi[t + 1], k) * bc[1] + a.getComponent(hi[t + 2], k) * bc[2]);
  for (let i = 0; i < 15000 * HD; i++) { // stubble and short back-and-sides
    const t = Math.floor(r() * nt) * 3; bc[0] = r(); bc[1] = r() * (1 - bc[0]); bc[2] = 1 - bc[0] - bc[1]; const p = mix3(hp.position, t), n = vnorm(mix3(hp.normal, t)), st = hp.aPat.getX(hi[t]);
    if (st < 0.45 || p[1] > 1.772 || p[1] < 1.55) continue;
    const s = Math.sign(p[2]) || 1, scalp = hairLine(p[0], p[1], Math.abs(p[2])) > 0.0015, front = smoothstep(-0.01, 0.02, p[0]);
    if (scalp) hs.push({ p: vmad(p, n, -0.001), n, d: vadd(vmul(n, 0.22), [-0.45 * (1 - front * 0.7), -0.9, 0.05 * s]), len: lerp(0.014 + 0.020 * r() * smoothstep(0.0, 0.06, -p[0]), 0.008, front), w: lerp(0.0007, 0.0005, front), curl: vadd(vmul(n, -0.07), [0, -0.1, 0]), c: col(1.0, r() < 0.12 ? 0.6 : 0.05) });
    else hs.push({ p: vmad(p, n, -0.0005), n, d: vadd(vmul(n, 0.55), [0.05, -0.8, 0]), len: 0.0016 + 0.0024 * r() * r(), w: 0.00017, curl: vmul(n, -0.05), c: col(0.95, p[0] > 0.06 && r() < 0.3 ? 0.7 : 0.1) });
  }
  const hm = strandMesh(hs, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, specularIntensity: 0.35, side: THREE.DoubleSide }));
  at('head', hm, [0, 0, 0]);

  /* gun belt with cartridge loops, buckle */
  useModel(JEANS_M);
  const ax = vnorm([1, -0.03, 0.02]), az = vnorm([0.0, -0.10, 1]), L = loopOnSurface([0, 0.955, 0], ax, az, 72, 0.0035);
  const C2 = loopOnSurface([0, 0.955, 0], ax, az, 23, 0.0115, Math.PI * 0.80, Math.PI * 1.62), up = vcross(az, ax);
  const shells = [], tips = [], loops = [];
  for (const p of C2.pts) {
    const M = new THREE.Matrix4().compose(new V3(...p), new Q4().setFromUnitVectors(AY, _v1.set(...vmul(up, Math.sign(up[1]))).normalize()), new V3(1, 1, 1));
    shells.push(new THREE.CylinderGeometry(0.0056, 0.0056, 0.030, 10).translate(0, -0.003, 0).applyMatrix4(M), new THREE.CylinderGeometry(0.0064, 0.0064, 0.0014, 10).translate(0, -0.018, 0).applyMatrix4(M));
    tips.push(new THREE.SphereGeometry(0.0053, 10, 8).scale(1, 1.5, 1).translate(0, 0.012, 0).applyMatrix4(M)); loops.push(new THREE.CylinderGeometry(0.0070, 0.0070, 0.015, 10, 1, true).translate(0, -0.001, 0).applyMatrix4(M));
  }
  group.add(skinnedPart(dress(strapGeo(L.pts, L.nr, 0.050, 0.0042, true), strapOpt('#4a2a15')), JEANS_M, skel, matD),
    skinnedPart(mergeAny(shells), JEANS_M, skel, GMAT.brass), skinnedPart(mergeAny(tips), JEANS_M, skel, GMAT.lead), skinnedPart(dress(mergeAny(loops), strapOpt('#3d2210')), JEANS_M, skel, matD));
  const bk = L.pts[0], plate = mergeAny([new THREE.BoxGeometry(0.005, 0.052, 0.062), new THREE.SphereGeometry(0.018, 16, 10).scale(0.3, 1, 1.1).translate(0.002, 0, 0)]);
  plate.rotateZ(Math.atan2(L.nr[0][1], L.nr[0][0])); plate.translate(bk[0] + 0.0055, bk[1], bk[2]); group.add(skinnedPart(plate, JEANS_M, skel, GMAT.brass));

  /* buttons on the waistcoat and the shirt, spurs */
  const btn = (M, y, z, r0, lift) => {
    useModel(M); const s = marchToSurface([0.02, y, z], [1, 0, 0], 0.3), n = gradJS(s, 0.004);
    return new THREE.CylinderGeometry(r0, r0 * 1.08, 0.0028, 14).applyQuaternion(new Q4().setFromUnitVectors(AY, _v1.set(...n))).translate(...vmad(s, n, lift));
  };
  const vb = [], sb = [];
  for (let i = 0; i < 5; i++) { const y = 1.015 + i * 0.053; vb.push(btn(VEST_M, y, -VEST_Z(y) - 0.016, 0.0072, 0.0030)); }
  for (let i = 0; i < 4; i++) sb.push(btn(SHIRT_M, 1.065 + i * 0.066, 0, 0.0052, 0.0016));
  group.add(skinnedPart(mergeAny(vb), VEST_M, skel, GMAT.brass), skinnedPart(dress(mergeAny(sb), { color: '#d9cdb4', rough: 0.35, bump: 4 }), SHIRT_M, skel, mat));
  for (const [S, s] of LR) {
    const z = 0.110 * s, y = 0.066, star = new THREE.Shape();
    for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, rr = i & 1 ? 0.0085 : 0.0185; if (i) star.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else star.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    star.closePath();
    at('foot' + S, mesh(mergeAny([
      new THREE.TorusGeometry(0.0415, 0.0034, 8, 24, Math.PI).scale(1, 1.25, 1.8).rotateX(Math.PI / 2).rotateY(-Math.PI / 2).translate(-0.026, y, z),
      new THREE.CylinderGeometry(0.0032, 0.0040, 0.030, 8).rotateZ(Math.PI / 2 + 0.2).translate(-0.091, y - 0.002, z),
      new THREE.ExtrudeGeometry(star, { depth: 0.0018, bevelEnabled: false }).translate(-0.110, y - 0.004, z - 0.0009)]), GMAT.steel), [0, 0, 0]);
    useModel(BOOTS_M); const st = loopOnSurface([-0.006, 0.076, z], vnorm([1, 0.42, 0]), [0, 0, 1], 28, 0.0012); // spur strap over the instep
    group.add(skinnedPart(dress(strapGeo(st.pts, st.nr, 0.013, 0.0028, true), strapOpt('#2c190d', [0.2, 0.3, 0.05])), BOOTS_M, skel, matD));
  }
  const gun = makeRevolver();
  scene.add(group);
  COW = { group, by: B, bones: R.bones, worldPos: W, parts, hat, eyes, lids, gun, skel, matD, stats: { verts } };
  stowColt(true); setupOutfit(); if (!hatOwned(SET.hat)) { SET.hat = 'kowbojski'; saveSet(); } wearHat(SET.hat); applyCloth();
}
// the revolver lives either in the holster or in the right hand; the hand frame has the forearm along -y and the thumb along +x
const GUN_Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3(0, -1, 0), new V3(1, 0, 0), new V3(0, 0, 1)));
function stowColt(holstered) {
  const g = COW.guns ? COW.guns.colt : COW.gun, W = COW.worldPos; g.quaternion.copy(GUN_Q);
  if (holstered) { COW.by.holster.add(g); g.position.set(0.006 - W.holster[0], 0.962 - W.holster[1], 0.2035 - W.holster[2]); }
  else { COW.by.handR.add(g); g.position.set(0.060 - W.handR[0], 0.866 - W.handR[1], 0.3130 - W.handR[2]); }
}
