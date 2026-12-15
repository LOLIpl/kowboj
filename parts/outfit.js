/* =====================================================================
   Clothes that move: the skirt of the waistcoat is a ring of pendulums, sleeves and trouser legs are loose bags
   on springs, the ends of the neckerchief are a small cloth (Verlet), the hat rocks and its brim gives.
   And the hats themselves: HATS, wearHat().
   uHem: 0-11 ring round the waistcoat, 12-13 sleeves, 14-15 trouser legs, 16-23 brim of the hat (seen by aCloth: weight, index)
   ===================================================================== */
const HEM = 12, BRIM = 8;
cowU.uHem = { value: Array.from({ length: HEM + 4 + BRIM }, () => new V3()) };
const FIT = { p: new V3(), v: new V3(), a: new V3(), hp: new V3(), hv: new V3(), ha: new V3(), on: false, hem: [], bag: [], brim: [], hat: { x: 0, z: 0, vx: 0, vz: 0 }, hol: { x: 0, z: 0, vx: 0, vz: 0, zf: 0 }, tails: null, back: null };

/* ---------------- hats ---------------- */
const HATS = {
  kowbojski: { name: 'Kowbojski', color: '#8a6d4c', band: '#2a180d', brim: 0.083, curl: 0.060, dip: 0.017, H: 0.122, taper: 0.13, crease: 0.034, pinch: 0.019, price: 0, note: 'Skórzany filc, szerokie rondo. Dobry na każdy dzień.' },
  ranczera: { name: 'Jasny ranczerski', color: '#cdbb98', band: '#5a3a20', brim: 0.096, curl: 0.072, dip: 0.020, H: 0.138, taper: 0.15, crease: 0.040, pinch: 0.023, price: 12, note: 'Jasny filc z ciemną tasiemką. Chłodny i elegancki.' },
  hazardzisty: { name: 'Czarny hazardzisty', color: '#1c1916', band: '#6b1c18', brim: 0.080, curl: 0.016, dip: 0.004, H: 0.100, taper: 0.06, crease: 0, pinch: 0, flat: 0.016, price: 14, note: 'Czarny, z płaskim rondem. Na wieczór w saloonie.' },
  slomkowy: { name: 'Słomkowy', color: '#c8a35a', band: '#7a2c20', brim: 0.104, curl: 0.030, dip: 0.016, H: 0.112, taper: 0.17, crease: 0.016, pinch: 0.014, straw: true, price: 8, note: 'Pleciony kapelusz na upały.' },
  sombrero: { name: 'Sombrero', color: '#b48a4a', band: '#8a2418', brim: 0.185, curl: 0.060, dip: -0.052, pow: 3.2, H: 0.185, taper: 0.46, crease: 0.010, pinch: 0.012, trim: '#8a2418', straw: true, price: 22, note: 'Szerokie rondo, chroni głowę od słońca i deszczu.' },
  kawalerzysty: { name: 'Kawaleryjski', color: '#39434f', band: '#c79a32', brim: 0.078, curl: 0.026, dip: 0.012, H: 0.120, taper: 0.12, crease: 0.030, pinch: 0.010, cord: true, price: 18, note: 'Granatowy z żółtym sznurem.' },
  melonik: { name: 'Melonik', color: '#211d1a', band: '#0d0b0a', brim: 0.046, curl: 0.030, dip: 0.004, H: 0.112, taper: 0.06, crease: 0, pinch: 0, dome: true, price: 16, note: 'Sztywny, okrągły. Nie każdemu pasuje.' },
  brak: { name: 'Bez kapelusza', price: 0, note: 'Zdejmij kapelusz i pokaż włosy.' },
};
function hatOwned(id) { return id === 'kowbojski' || id === 'brak' || !!(PURSE.hats && PURSE.hats[id] && Object.hasOwn(HATS, id)); }
function setHat(id) { // change the hat only to one he owns
  if (!Object.hasOwn(HATS, id) || !hatOwned(id)) return false;
  SET.hat = id; saveSet(); wearHat(id); return true;
}

/* ---------------- clothes: shirt, waistcoat, trousers and neckerchief ---------------- */
const CLOTH_PARTS = ['shirt', 'vest', 'pants', 'scarf'];
const CLOTH_DEF = { shirt: 'plociana', vest: 'skorzana', pants: 'dzinsy', scarf: 'czerwona' };
const clothTint = (base, hex) => { const b = C(base), t = C(hex); return [t.r / b.r, t.g / b.g, t.b / b.b]; };
const clothCol = hex => { const c = C(hex); return [c.r, c.g, c.b]; };
const OUTFIT = {
  shirt: {
    plociana: { name: 'Koszula płócienna', note: 'Zwykła, wyblakła koszula z płótna.', price: 0, tint: [1, 1, 1] },
    czerwona: { name: 'Koszula czerwona', note: 'Ceglasta koszula z grubej bawełny.', price: 6, tint: clothTint('#b9ab92', '#b54636') },
    niebieska: { name: 'Koszula niebieska', note: 'Wyblakły błękit, dobry na upał.', price: 6, tint: clothTint('#b9ab92', '#7090ad') },
    oliwkowa: { name: 'Koszula oliwkowa', note: 'Zielonkawy odcień jak sucha trawa.', price: 6, tint: clothTint('#b9ab92', '#7c8a55') },
    czarna: { name: 'Koszula czarna', note: 'Ciemna i praktyczna.', price: 7, tint: clothTint('#b9ab92', '#35322f') },
    musztardowa: { name: 'Koszula musztardowa', note: 'Ciepły, żółtawy kolor.', price: 7, tint: clothTint('#b9ab92', '#d0a850') },
  },
  vest: {
    skorzana: { name: 'Kamizelka skórzana', note: 'Ciemna skóra, codzienny strój kowboja.', price: 0, tint: [1, 1, 1] },
    czarna: { name: 'Kamizelka czarna', note: 'Czarna skóra, do czarnego kapelusza.', price: 8, tint: clothTint('#3b2517', '#1d1b19') },
    brazowa: { name: 'Kamizelka jasnobrązowa', note: 'Podpalana skóra, jaśniejsza od zwykłej.', price: 9, tint: clothTint('#3b2517', '#6a4525') },
    wisniowa: { name: 'Kamizelka wiśniowa', note: 'Głęboka czerwień.', price: 10, tint: clothTint('#3b2517', '#6b2419') },
    granatowa: { name: 'Kamizelka granatowa', note: 'Ciemny granat.', price: 9, tint: clothTint('#3b2517', '#22314c') },
    zielona: { name: 'Kamizelka butelkowa', note: 'Ciemna butelkowa zieleń.', price: 9, tint: clothTint('#3b2517', '#25402d') },
  },
  pants: {
    dzinsy: { name: 'Spodnie dżinsowe', note: 'Klasyczne niebieskie dżinsy.', price: 0, tint: [1, 1, 1], fade: [0.150, 0.200, 0.265] },
    czarne: { name: 'Spodnie czarne', note: 'Ciemne, prawie bez połysku.', price: 10, tint: clothTint('#26364f', '#27282c'), fade: clothCol('#55575e') },
    khaki: { name: 'Spodnie khaki', note: 'Piaskowy materiał na prerię.', price: 11, tint: clothTint('#26364f', '#8a7350'), fade: clothCol('#c7b28a') },
    brazowe: { name: 'Spodnie brązowe', note: 'Skórzane bryczesy.', price: 11, tint: clothTint('#26364f', '#6b4a2e'), fade: clothCol('#a8845a') },
    szare: { name: 'Spodnie szare', note: 'Szary materiał roboczy.', price: 10, tint: clothTint('#26364f', '#6c6e70'), fade: clothCol('#a8abad') },
  },
  scarf: {
    czerwona: { name: 'Chusta czerwona', note: 'Czerwona w jasne kropki.', price: 0, a: C('#8e1d17'), b: C('#cdbf9f') },
    niebieska: { name: 'Chusta niebieska', note: 'Granatowa w jasne kropki.', price: 5, a: C('#2f5580'), b: C('#cfd8e0') },
    zielona: { name: 'Chusta zielona', note: 'Leśna zieleń w kremowe kropki.', price: 5, a: C('#3f5c33'), b: C('#d5d4ae') },
    zolta: { name: 'Chusta żółta', note: 'Złocista z jasnymi kropkami.', price: 5, a: C('#b98a30'), b: C('#f0e3bf') },
    czarna: { name: 'Chusta czarna', note: 'Czarna w szare kropki.', price: 5, a: C('#262321'), b: C('#9e968b') },
  },
};
const CLOTH_U = {
  tint: { shirt: { value: new THREE.Color(1, 1, 1) }, vest: { value: new THREE.Color(1, 1, 1) }, pants: { value: new THREE.Color(1, 1, 1) } },
  fade: { value: new THREE.Color(0.150, 0.200, 0.265) }, scarfA: { value: new THREE.Color('#8e1d17') }, scarfB: { value: new THREE.Color('#cdbf9f') },
};
function clothOwned(part, id) { const V = OUTFIT[part] && OUTFIT[part][id]; return !!V && (V.price === 0 || !!(PURSE.cloth && PURSE.cloth[part] && PURSE.cloth[part][id])); }
function clothWorn(part) { const id = SET.cloth && SET.cloth[part]; return clothOwned(part, id) ? id : CLOTH_DEF[part]; }
function applyCloth() { // push the chosen colours into the shader uniforms, the knot and the loose ends of the neckerchief
  if (!COW) return;
  for (const p of ['shirt', 'vest', 'pants']) { const t = OUTFIT[p][clothWorn(p)].tint; CLOTH_U.tint[p].value.setRGB(t[0], t[1], t[2]); }
  const f = OUTFIT.pants[clothWorn('pants')].fade; CLOTH_U.fade.value.setRGB(f[0], f[1], f[2]);
  const s = OUTFIT.scarf[clothWorn('scarf')]; CLOTH_U.scarfA.value.copy(s.a); CLOTH_U.scarfB.value.copy(s.b);
  if (COW.knot) { const c = s.a, a = COW.knot.geometry.attributes.color; for (let i = 0; i < a.count; i++) a.setXYZ(i, c.r, c.g, c.b); a.needsUpdate = true; }
}
function setCloth(part, id) {
  if (!Object.hasOwn(OUTFIT, part) || !clothOwned(part, id)) return false;
  SET.cloth = { ...(SET.cloth || {}), [part]: id }; saveSet(); applyCloth(); return true;
}
function hatGeo(K) { // one closed surface: sweatband, underside, edge, top, crown
  const U = 120, P = [], I = [], A = [], AO = [], CL = [], hx = 0.1015, hz = 0.0835, Hc = K.H, vr = K.dome ? 0.30 : 0.82;
  const brim = (t, a, under) => { // t 0 at the crown, 1 at the edge
    const w = K.brim + 0.010 * Math.cos(a) ** 2, ca = Math.cos(a), sa = Math.sin(a), s2 = Math.pow(Math.abs(sa), 1.6);
    const lift = K.curl * s2 * Math.pow(t, K.pow || 2.1) - K.dip * Math.pow(Math.abs(ca), K.dip < 0 ? 1.4 : 3) * Math.pow(t, K.pow || 2) * (ca > 0 ? 1.25 : 0.8) + 0.0022 * Math.sin(a * 3 + 1) * t;
    const inw = 1 - Math.min(0.2, K.curl * 3.3) * s2 * t * t;
    return [ca * (hx + w * t * inw), 0.004 + lift - (under ? 0.0032 : 0), sa * (hz + w * t * inw)];
  };
  const crown = (v, a) => {
    const ca = Math.cos(a), sa = Math.sin(a), tp = 1 - K.taper * v - 0.02 * Math.sin(v * 3), e = Math.max(0, (v - vr) / (1 - vr));
    const r = v < vr ? 1 : K.dome ? Math.sqrt(Math.max(0, 1 - e * e)) : Math.sqrt(Math.max(0, 1 - e * e)) * 0.55 + 0.45 * (1 - e);
    let x = ca * hx * tp * r, z = sa * hz * tp * r, y = 0.004 + Hc * (v < vr ? v : vr + (1 - vr) * Math.sin(e * Math.PI / 2));
    y += 0.010 * ca * smoothstep(0.3, 1, v) * r * (K.dome ? 0 : 1); if (K.flat) y -= K.flat * smoothstep(0.86, 1, v);                        // front a little higher
    y -= K.crease * Math.exp(-((z / 0.019) ** 2)) * smoothstep(0.66, 0.98, v) * (0.75 + 0.25 * ca * r);                 // centre crease
    for (const s of [-1, 1]) { const g = Math.exp(-(((x - 0.048) / 0.032) ** 2) - (((z - s * 0.054) / 0.024) ** 2)) * smoothstep(0.35, 0.85, v); z -= s * K.pinch * g; y -= K.pinch * 0.52 * g; } // pinches
    return [x, y, z];
  };
  const rows = [], weave = K.straw ? 0.0016 : 0; let nb = 14;
  for (let i = 0; i <= 3; i++) rows.push([a => [Math.cos(a) * hx * 0.94, 0.045 * (1 - i / 3), Math.sin(a) * hz * 0.94], 0]);
  for (let i = 0; i <= nb; i++) rows.push([a => brim(i / nb, a, true), i / nb]);
  for (let i = nb; i >= 0; i--) rows.push([a => brim(i / nb, a, false), i / nb]);
  for (let i = 1; i <= 30; i++) rows.push([a => crown(Math.pow(i / 30, 0.9), a), 0]);
  rows.forEach(([f, t], r) => { for (let u = 0; u < U; u++) {
    const a = u / U * TAU, p = f(a), n = (vnoise(p[0] * 22 + 5, p[1] * 22, p[2] * 22) - 0.5) * 0.004 + weave * ((r + (u >> 1)) & 1 ? 0.5 : -0.5); P.push(p[0], p[1] + n, p[2]);
    A.push(r > 33 && r < 46 ? Math.max(0, 1 - Math.abs(r - 36) / 10) : 0, r > 18 ? 0.6 : 0.35, 0.05); CL.push(t * t, 16 + a / TAU * BRIM);
    AO.push(r < 19 ? 0.35 + 0.5 * Math.min(1, r / 17) : r < 34 ? 1 - 0.25 * (r - 19) / 15 : 1);
  } });
  for (let r = 0; r < rows.length - 1; r++) for (let u = 0; u < U; u++) { const a = r * U + u, b = r * U + (u + 1) % U, c = a + U, d = b + U; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aPat', new THREE.Float32BufferAttribute(A, 3)); g.setAttribute('aAO', new THREE.Float32BufferAttribute(AO, 1)); g.setAttribute('aCloth', new THREE.Float32BufferAttribute(CL, 2)); g.setIndex(I); g.computeVertexNormals();
  const ring = (f, N) => { const pts = [], nr = []; for (let u = 0; u < 64; u++) { const a = -u / 64 * TAU; pts.push(f(a)); nr.push(N(a)); } return [pts, nr]; }, out = a => vnorm([Math.cos(a) / hx, 0.05, Math.sin(a) / hz]);
  return { g, band: ring(a => crown(0.07, a), out), cord: ring(a => vadd(crown(0.16, a), [0, 0, 0]), out), trim: ring(a => vadd(brim(0.965, a, false), [0, 0.0022, 0]), a => vnorm([-Math.cos(a) * 0.25, 1, -Math.sin(a) * 0.25])) };
}
function makeHat(K) {
  const hat = new THREE.Group(), H = hatGeo(K), mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; hat.add(o); return o; }, st = c => ({ color: c, rough: 0.5, bump: K.straw ? 1 : 2, pat: [0.3, 0.12, 0.05] });
  mesh(dress(H.g, { color: K.color, rough: 0.95, sheen: K.straw ? 0.12 : 0.45, bump: K.straw ? 1 : 6 }), COW.matD); mesh(dress(strapGeo(H.band[0], H.band[1], K.cord ? 0.009 : K.trim ? 0.030 : 0.019, K.cord ? 0.005 : 0.0024, true), st(K.band)), COW.matD);
  if (K.cord) mesh(dress(strapGeo(H.cord[0], H.cord[1], 0.006, 0.0045, true), st(K.band)), COW.matD);
  if (K.trim) { const g = dress(strapGeo(H.trim[0], H.trim[1], 0.010, 0.0016, true), st(K.trim)), p = g.attributes.position, c = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { c[i * 2] = 0.94; c[i * 2 + 1] = 16 + ((Math.atan2(p.getZ(i), p.getX(i)) / TAU + 1) % 1) * BRIM; } g.setAttribute('aCloth', new THREE.BufferAttribute(c, 2)); mesh(g, COW.matD); }
  if (!K.dome && !K.cord && !K.trim) { const q = H.band[0][14], o = mesh(new THREE.TorusGeometry(0.0085, 0.0018, 8, 20), GMAT.steel); o.position.set(q[0], q[1], q[2] - 0.003); }
  return hat;
}
const onTop = (x, y, az) => Math.max(hairLine(x, y, az), Math.min(y - 1.772 - 0.10 * Math.max(0, az - 0.045), 0.086 - x - 0.5 * Math.max(0, az - 0.03) + 0.25 * (y - 1.79))); // the hairline without a hat: above the forehead, back at the temples
function topHair() { // only seen without a hat: a cap of hair colour over the scalp and strands combed over it
  const R = mulberry32(91), g = COW.parts.head.geometry, hp = g.attributes, hi = g.index.array, nt = hi.length / 3, hs = [], base = CC.hair, b = [0, 0, 0], mix3 = (a, t) => [0, 1, 2].map(k => a.getComponent(hi[t], k) * b[0] + a.getComponent(hi[t + 1], k) * b[1] + a.getComponent(hi[t + 2], k) * b[2]), G = new THREE.Group(), T = [], CP = [], CN = [], CCc = [];
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.7, specularIntensity: 0.2, envMapIntensity: 0.6, side: THREE.DoubleSide });
  for (let t = 0; t < nt; t++) { const V = [0, 1, 2].map(k => { const i = hi[t * 3 + k]; return [hp.position.getX(i), hp.position.getY(i), hp.position.getZ(i), i]; }); if (V.some(v => v[1] < 1.735 || onTop(v[0], v[1], Math.abs(v[2])) < 0.002)) continue; T.push(t); for (const v of V) { const k = 0.55 + 0.35 * vnoise(v[0] * 60, v[1] * 60, v[2] * 260), up = 0.0032 * smoothstep(0.002, 0.012, onTop(v[0], v[1], Math.abs(v[2]))), n = [hp.normal.getX(v[3]), hp.normal.getY(v[3]), hp.normal.getZ(v[3])]; CP.push(v[0] + n[0] * up, v[1] + n[1] * up, v[2] + n[2] * up); CN.push(...n); CCc.push(base.r * k, base.g * k, base.b * k); } }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(CP, 3)); cg.setAttribute('normal', new THREE.Float32BufferAttribute(CN, 3)); cg.setAttribute('color', new THREE.Float32BufferAttribute(CCc, 3)); G.add(new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.4 })));
  const area = T.map(t => { const p = [0, 1, 2].map(k => new V3().fromBufferAttribute(hp.position, hi[t * 3 + k])); return p[1].sub(p[0]).cross(p[2].sub(p[0])).length(); }); let sum = 0; const cum = area.map(a => sum += a);
  for (let i = 0; i < 15000 * Math.max(0.6, Q.hair); i++) {
    const q = R() * sum; let lo = 0, up = cum.length - 1; while (lo < up) { const m = (lo + up) >> 1; if (cum[m] < q) lo = m + 1; else up = m; } const t = T[lo] * 3; b[0] = R(); b[1] = R() * (1 - b[0]); b[2] = 1 - b[0] - b[1]; const p = mix3(hp.position, t);
    const n = vnorm(mix3(hp.normal, t)), v = 0.6 + R() * 0.9, side = p[2] > -0.022 ? 0.55 : -0.8, k = smoothstep(1.742, 1.79, p[1]); // parted on the left, combed back
    hs.push({ p: vmad(p, n, 0.001), n, d: vadd(vmul(n, 0.30 + 0.25 * R()), [-0.85 + 0.25 * R(), -0.10, side * (0.45 + 0.35 * R())]), len: lerp(0.016, 0.036 + 0.018 * R(), k), w: 0.0012, curl: vadd(vmul(n, -0.17), [-0.10, -0.08, 0.03 * side]), c: [base.r * v, base.g * v, base.b * v] });
  }
  G.add(strandMesh(hs, mat)); const W = COW.worldPos.head; G.position.set(-W[0], -W[1], -W[2]); COW.by.head.add(G); return G;
}
function wearHat(id) {
  if (!Object.hasOwn(HATS, id)) id = 'kowbojski'; const bare = id === 'brak', H = COW.hats || (COW.hats = {}); if (!bare && !H[id]) { H[id] = makeHat(HATS[id]); COW.hat.add(H[id]); }
  for (const k in H) H[k].visible = k === id; if (bare && !COW.top) COW.top = topHair(); if (COW.top) COW.top.visible = bare; COW.hatId = id;
}

/* ---------------- what is loose, and how loose ---------------- */
function setupOutfit() {
  const attr = (name, fn) => { const m = COW.parts[name], g = m.geometry, p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, c = new Float32Array(p.count * 2), idx = b => COW.bones.indexOf(COW.by[b]); for (let i = 0; i < p.count; i++) { const r = fn(p.getX(i), p.getY(i), p.getZ(i), b => { const q = idx2[b] ?? (idx2[b] = idx(b)); let w = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === q) w += sw.getComponent(i, k); return w; }); if (r) { c[i * 2] = r[0]; c[i * 2 + 1] = r[1]; } } g.setAttribute('aCloth', new THREE.BufferAttribute(c, 2)); }, idx2 = {};
  COW.parts.vest.geometry.computeBoundingBox(); const y0 = COW.parts.vest.geometry.boundingBox.min.y;
  attr('vest', (x, y, z) => [Math.pow(smoothstep(y0 + 0.20, y0 + 0.01, y), 1.2), ((Math.atan2(z, x) / TAU + 1) % 1) * HEM]);
  attr('shirt', (x, y, z, w) => { for (const [S, s] of SIDES) { const a = w('uarm' + S) + w('farm' + S); if (a > 0.3) { const e = COW.worldPos['farm' + S], d = Math.hypot(x - e[0], y - e[1], z - e[2]); return [a * smoothstep(0.24, 0.05, d), s < 0 ? 12 : 13]; } } return null; });
  attr('jeans', (x, y, z, w) => { for (const [S, s] of SIDES) { const a = w('shin' + S) + w('thigh' + S); if (a > 0.3) return [a * Math.exp(-(((y - 0.44) / 0.09) ** 2)), s < 0 ? 14 : 15]; } return null; });
  for (let i = 0; i < HEM; i++) { const a = i / HEM * TAU; FIT.hem.push({ c: Math.cos(a), s: Math.sin(a), x: 0, z: 0, vx: 0, vz: 0 }); }
  for (const b of ['farmL', 'farmR', 'shinL', 'shinR']) FIT.bag.push({ b: COW.by[b], o: new V3(), v: new V3(), p: new V3(), pv: new V3() }); for (let i = 0; i < BRIM; i++) FIT.brim.push({ y: 0, v: 0 });
  // how far the back sticks out, read off the finished clothes: the neckerchief must not sink into it
  const T = FIT.back = { y0: 1.22, dy: 0.02, z0: -0.15, dz: 0.02, ny: 17, nz: 16, x: null }; T.x = new Float32Array(T.ny * T.nz).fill(-0.06);
  for (const n of ['vest', 'shirt', 'scarf']) { const p = COW.parts[n].geometry.attributes.position; for (let i = 0; i < p.count; i++) { const j = Math.round((p.getY(i) - T.y0) / T.dy), k = Math.round((p.getZ(i) - T.z0) / T.dz); if (j >= 0 && j < T.ny && k >= 0 && k < T.nz) T.x[j * T.nz + k] = Math.min(T.x[j * T.nz + k], p.getX(i)); } }
  // two ends of the neckerchief hanging from the knot at the nape
  const NL = 9, NW = 4, nodes = [], links = [], P = new Float32Array(NL * NW * 2 * 3), U = [], I = [], at = (t, i, j) => t * NL * NW + i * NW + j;
  for (let t = 0; t < 2; t++) for (let i = 0; i < NL; i++) for (let j = 0; j < NW; j++) { const u = i / (NL - 1), w = lerp(0.012, 0.062, Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.62))) * (1 - smoothstep(0.72, 1, u) * 0.92), sg = t ? 1 : -1; nodes.push({ p: new V3(), q: new V3(), r: [-0.088 - 0.006 * t, 1.515 - u * (t ? 0.155 : 0.175), sg * 0.010 + sg * u * 0.030 + (j / (NW - 1) - 0.5) * w], pin: i === 0, f: 0.6 + 0.4 * u }); U.push(j / (NW - 1) * w / 0.062 + 0.5 * t, u * 2.6); }
  const L = (a, b, k) => { const p = nodes[a].r, q = nodes[b].r; links.push([a, b, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), k]); };
  for (let t = 0; t < 2; t++) for (let i = 0; i < NL; i++) for (let j = 0; j < NW; j++) { if (i < NL - 1) L(at(t, i, j), at(t, i + 1, j), 1); if (j < NW - 1) L(at(t, i, j), at(t, i, j + 1), 1); if (i < NL - 1 && j < NW - 1) { L(at(t, i, j), at(t, i + 1, j + 1), 0.5); L(at(t, i, j + 1), at(t, i + 1, j), 0.5); I.push(at(t, i, j), at(t, i + 1, j), at(t, i, j + 1), at(t, i, j + 1), at(t, i + 1, j), at(t, i + 1, j + 1)); } if (i < NL - 2) L(at(t, i, j), at(t, i + 2, j), 0.22); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide }); m.defines = { USE_UV: '' };
  m.onBeforeCompile = sh => { sh.uniforms.uScarfA = CLOTH_U.scarfA; sh.uniforms.uScarfB = CLOTH_U.scarfB; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uScarfA; uniform vec3 uScarfB;').replace('#include <color_fragment>', `#include <color_fragment>
  { vec2 q = vUv * vec2(3.6, 3.6); float rw = floor(q.y); q.x += mod(rw, 2.0) * 0.5; vec2 f = fract(q) - 0.5; diffuseColor.rgb = mix(uScarfA, uScarfB, (1.0 - smoothstep(0.15, 0.25, length(f))) * 0.75) * 0.9; }`); };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); FIT.tails = { nodes, links, g, mesh, on: false };
  const kn = new THREE.Mesh(dress(mergeAny([new THREE.SphereGeometry(0.0125, 14, 10).scale(0.8, 1, 1.15), new THREE.TorusGeometry(0.0085, 0.0052, 8, 14).rotateY(Math.PI / 2).translate(-0.004, 0, 0)]), { color: '#8e1d17', rough: 0.85, sheen: 0.4, bump: 1 }), COW.matD), W = COW.worldPos.neck; kn.position.set(-0.084 - W[0], 1.519 - W[1], -W[2]); kn.castShadow = true; COW.by.neck.add(kn); COW.knot = kn;
}

/* ---------------- one step of everything ---------------- */
const _f1 = new V3(), _f2 = new V3(), _f3 = new V3(), _fw = new V3(), _fq = new Q4(), _fi = new THREE.Matrix4();
function trackPoint(p, P, V, A, dt) { // velocity and acceleration of a point of the body, smoothed; false after a jump in space
  _f3.copy(p).sub(P).divideScalar(dt); P.copy(p); if (_f3.lengthSq() > 900) { V.set(0, 0, 0); A.set(0, 0, 0); return false; } _f1.copy(_f3).sub(V).divideScalar(dt); V.copy(_f3); A.lerp(_f1, damp(28, dt)); if (A.length() > 45) A.setLength(45); return true;
}
function updateOutfit(dt, t) {
  if (!FIT.tails) return; const B = COW.by, W = COW.worldPos, H = cowU.uHem.value, ch = B.chest; dt = clamp(dt, 0.002, 0.05);
  const gust = 0.9 + 0.7 * wob(t * 0.7, 21) + 0.35 * wob(t * 3.1, 22), still = indoorsAt(CW.pos.x, CW.pos.z) ? 0 : 1; _fw.set(1.5 * gust, 0.15 * wob(t * 2.3, 5), 0.9 * gust + 0.5 * wob(t * 1.9, 8)).multiplyScalar(still);
  // the waistcoat, in the rib cage's own frame
  ch.localToWorld(_f2.set(-W.chest[0], 1.0 - W.chest[1], 0)); const ok = trackPoint(_f2, FIT.p, FIT.v, FIT.a, dt); ch.getWorldQuaternion(_fq).invert();
  const ac = _f2.copy(FIT.a).applyQuaternion(_fq).clone(), gr = _f2.set(0, -9.81, 0).applyQuaternion(_fq).clone(), air = _f2.copy(_fw).sub(FIT.v).applyQuaternion(_fq).clone(), al = air.length(), kn = SIDES.map(([S]) => ch.worldToLocal(B['shin' + S].getWorldPosition(_f1)).sub(_f2.copy(B['thigh' + S].getWorldPosition(_f2)).applyMatrix4(_fi.copy(ch.matrixWorld).invert())).normalize().clone());
  const n = Math.max(1, Math.ceil(dt / 0.009)), h = dt / n;
  for (let q = 0; q < n; q++) for (let i = 0; i < HEM; i++) {
    const N = FIT.hem[i], a = FIT.hem[(i + HEM - 1) % HEM], b = FIT.hem[(i + 1) % HEM], flap = al * (0.10 * al + 0.5) * wob(t * 9 + i * 0.7 + q * h * 9, 30 + (i >> 1)), w0 = -gr.y / 0.17;
    let fx = gr.x - ac.x * 0.9 + air.x * (0.5 + 0.10 * al) + N.c * flap * 0.35 - N.x * (w0 + 55) + (a.x + b.x - 2 * N.x) * 45 - N.vx * 7, fz = gr.z - ac.z * 0.9 + air.z * (0.5 + 0.10 * al) + N.s * flap * 0.35 - N.z * (w0 + 55) + (a.z + b.z - 2 * N.z) * 45 - N.vz * 7;
    fx += N.c * Math.max(0, ac.y - 4) * 0.5; fz += N.s * Math.max(0, ac.y - 4) * 0.5;                              // dropping: the cloth floats up and out
    N.vx += fx * h; N.vz += fz * h; N.x += N.vx * h; N.z += N.vz * h;
    let push = 0; SIDES.forEach(([, s], k) => { const K = kn[k], up = clamp(K.x * 1.1 + 0.12, 0, 1); push = Math.max(push, 0.050 * up * smoothstep(0.35, 0.95, N.c * 0.86 + N.s * s * 0.50)); });
    let r = N.x * N.c + N.z * N.s, g = -N.x * N.s + N.z * N.c; const r1 = clamp(r, push, 0.085), g1 = clamp(g, -0.04, 0.04); if (r1 !== r || g1 !== g) { let vr = N.vx * N.c + N.vz * N.s, vg = -N.vx * N.s + N.vz * N.c; if (r1 !== r) vr *= -0.1; if (g1 !== g) vg *= -0.1; N.x = r1 * N.c - g1 * N.s; N.z = r1 * N.s + g1 * N.c; N.vx = vr * N.c - vg * N.s; N.vz = vr * N.s + vg * N.c; }
  }
  for (let i = 0; i < HEM; i++) { const N = FIT.hem[i]; H[i].set(N.x, (N.x * N.x + N.z * N.z) * 2.6, N.z); }
  // sleeves and trouser legs: each a bag that lags behind its bone
  FIT.bag.forEach((b, i) => { b.b.getWorldPosition(_f2); _f3.copy(_f2).sub(b.p).divideScalar(dt); const jump = _f3.lengthSq() > 900; _f1.copy(_f3).sub(b.pv).divideScalar(dt); b.p.copy(_f2); b.pv.copy(_f3); if (jump || !ok) { b.o.set(0, 0, 0); b.v.set(0, 0, 0); } else { if (_f1.length() > 60) _f1.setLength(60); const A = _f1, R = _f2.copy(_fw).sub(b.pv); A.multiplyScalar(-0.55).addScaledVector(R, 0.35 + 0.05 * R.length()); A.y -= 1.6; const S = i < 2 ? 1 : 0.7; for (let q = 0; q < n; q++) { b.v.addScaledVector(A, h * S); b.v.addScaledVector(b.o, -230 * h); b.v.multiplyScalar(Math.exp(-11 * h)); b.o.addScaledVector(b.v, h); } const m = i < 2 ? 0.019 : 0.013; if (b.o.length() > m) b.o.setLength(m); } H[12 + i].copy(b.o).applyQuaternion(b.b.getWorldQuaternion(_fq).invert()); });
  // the hat: loose by a finger's width, the brim springs with every step and lifts in the wind
  B.head.localToWorld(_f2.set(0, 0.12, 0)); const ok2 = trackPoint(_f2, FIT.hp, FIT.hv, FIT.ha, dt); B.head.getWorldQuaternion(_fq).invert(); const ha = _f2.copy(FIT.ha).applyQuaternion(_fq).clone(), hw = _f2.copy(_fw).sub(FIT.hv).applyQuaternion(_fq).clone(), T = FIT.hat; if (!ok2) ha.set(0, 0, 0);
  for (let q = 0; q < n; q++) { T.vz += (ha.x * 0.9 - hw.x * 0.16 * Math.abs(hw.x) * 0.5 - T.z * 260 - T.vz * 16) * h; T.vx += (-ha.z * 0.9 + hw.z * 0.4 - T.x * 260 - T.vx * 16) * h; T.z = clamp(T.z + T.vz * h, -0.07, 0.07); T.x = clamp(T.x + T.vx * h, -0.07, 0.07);
    for (let i = 0; i < BRIM; i++) { const b = FIT.brim[i], a = i / BRIM * TAU, into = Math.max(0, hw.x * -Math.cos(a) - hw.z * Math.sin(a)); b.v += (-ha.y * 0.55 + into * into * 0.035 + into * 0.5 * wob(t * 13 + i, 40 + i) - b.y * 420 - b.v * 13) * h; b.y = clamp(b.y + b.v * h, -0.016, 0.026); } }
  COW.hat.rotation.set(T.x, 0, -0.075 + T.z); FIT.brim.forEach((b, i) => H[16 + i].set(0, b.y, 0));
  // the holster swings on its loop; the pose has already set where it would hang
  { const h0 = B.holster, S = FIT.hol, hz = h0.rotation.z; for (let q = 0; q < n; q++) { S.vz += (-ac.x * 0.8 - S.z * 120 - S.vz * 6) * h; S.vx += (ac.z * 0.6 - S.x * 120 - S.vx * 6) * h; S.z += S.vz * h; S.x = Math.min(0.02, S.x + S.vx * h); } S.z = clamp(S.z, -0.22, 0.22); S.x = Math.max(S.x, -0.16); h0.rotation.z = hz + S.z; h0.rotation.x = S.x; h0.updateMatrixWorld(true); }
  // the neckerchief
  const C = FIT.tails, K = FIT.back; B.neck.updateMatrixWorld(true); const m2 = 2 * n, hh = dt / m2, inv = _fi.copy(ch.matrixWorld).invert(), knot = (N, o) => B.neck.localToWorld(o.set(N.r[0] - W.neck[0], N.r[1] - W.neck[1], N.r[2] - W.neck[2])), rest = (N, o) => ch.localToWorld(o.set(N.r[0] - W.chest[0], N.r[1] - W.chest[1], N.r[2] - W.chest[2]));
  if (!C.on || !ok) { C.on = true; for (const N of C.nodes) { rest(N, N.p); N.q.copy(N.p); } }
  const from = C.nodes.filter(N => N.pin).map(N => [N, N.p.clone(), knot(N, new V3())]);
  for (let q = 0; q < m2; q++) {
    for (const [N, a, b] of from) { N.p.lerpVectors(a, b, (q + 1) / m2); N.q.copy(N.p); }
    for (const N of C.nodes) { if (N.pin) continue; _f1.copy(N.p).sub(N.q).multiplyScalar(Math.exp(-2.2 * hh)); N.q.copy(N.p); const u = _f1.length() / hh; if (u > 14) _f1.multiplyScalar(14 / u); _f2.copy(_fw).addScaledVector(_f1, -1 / hh); const s = _f2.length(), ph = t * 11 + N.r[1] * 46 + q * hh * 11; _f2.multiplyScalar((1.1 + 0.28 * s) * N.f); _f2.x += 0.30 * s * Math.sin(ph) * N.f; _f2.z += 0.34 * s * Math.cos(ph * 0.83 + N.r[2] * 30) * N.f; _f2.y += -9.81 + 0.12 * s * Math.sin(ph * 1.2); N.p.add(_f1).addScaledVector(_f2, hh * hh); }
    for (let it = 0; it < 4; it++) for (const [a, b, l, k] of C.links) { const A = C.nodes[a], D = C.nodes[b], d = _f1.copy(D.p).sub(A.p), L0 = d.length() || 1e-6, e = (L0 - l) / L0 * k; if (k < 0.3 && L0 > l) continue; if (A.pin && D.pin) continue; if (A.pin) D.p.addScaledVector(d, -e); else if (D.pin) A.p.addScaledVector(d, e); else { A.p.addScaledVector(d, e * 0.5); D.p.addScaledVector(d, -e * 0.5); } }
    for (const N of C.nodes) { if (N.pin) continue; _f1.copy(N.p).applyMatrix4(inv); const y = (_f1.y + W.chest[1] - K.y0) / K.dy, z = (_f1.z - K.z0) / K.dz, j = clamp(Math.floor(y), 0, K.ny - 2), k = clamp(Math.floor(z), 0, K.nz - 2), fy = clamp(y - j, 0, 1), fz = clamp(z - k, 0, 1), X = K.x, lim = lerp(lerp(X[j * K.nz + k], X[j * K.nz + k + 1], fz), lerp(X[(j + 1) * K.nz + k], X[(j + 1) * K.nz + k + 1], fz), fy) - 0.007 - W.chest[0]; if (_f1.x > lim && _f1.x < lim + 0.16) { _f1.x = lim; ch.localToWorld(_f1); N.p.copy(_f1); N.q.lerp(N.p, 0.35); } }
  }
  const PA = C.g.attributes.position; C.nodes.forEach((N, i) => PA.setXYZ(i, N.p.x, N.p.y, N.p.z)); PA.needsUpdate = true; C.g.computeVertexNormals();
}
