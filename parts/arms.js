
/* =====================================================================
   Arms and money: the long guns and their models, what the player owns
   (saved between visits), the gun rack in the cabin and its price list.
   Every gun: +x = muzzle, +y = up, +z = right side, origin = where the right hand grips.
   ===================================================================== */
const ARMS = {
  colt: { name: 'Rewolwer .45', note: 'Sześć naboi, poręczny także na koniu.', cap: 6, v: 275, dmg: 1, cool: 0.42, kick: 0.034, rec: 9.5, spread: 0.0004, load: 0.52, fov: 36, price: 0, pack: 20, cost: 2, max: 60, loud: 1 },
  lever: { name: 'Karabin dźwigniowy .44', note: 'Dziesięć naboi, szybki i celny.', two: 1, cap: 10, v: 400, dmg: 1.6, cool: 0.74, kick: 0.030, rec: 6.5, spread: 0.0003, load: 0.44, fov: 30, price: 55, pack: 20, cost: 4, max: 60, loud: 1.15 },
  shot: { name: 'Dubeltówka kal. 12', note: 'Dziewięć śrucin na strzał, groźna do 30 metrów.', two: 1, cap: 2, v: 360, dmg: 0.5, pellets: 9, choke: 0.017, cool: 0.34, kick: 0.062, rec: 11, spread: 0.002, load: 0.62, fov: 42, price: 35, pack: 10, cost: 3, max: 40, loud: 1.4, breaks: 0.62 },
  sharps: { name: 'Karabin na bizony .50', note: 'Jeden nabój, ale kładzie bizona. Sięga najdalej.', two: 1, cap: 1, v: 430, dmg: 5, cool: 0.5, kick: 0.075, rec: 12, spread: 0.0001, load: 0.95, fov: 19, price: 90, pack: 10, cost: 5, max: 30, loud: 1.6, breaks: 1 },
};
function cleanPurse(s) { // anything missing or odd in a saved purse becomes what a new game starts with
  const P = { bank: 0, kit: 0, money: 15, own: { colt: 1 }, long: '', spare: { colt: 60 }, kills: 0, finds: {}, hats: { kowbojski: 1 }, cloth: {} }; if (!s || !Number.isFinite(s.money)) return P;
  const hats = { kowbojski: 1 }; if (s.hats && typeof s.hats === 'object') for (const k in s.hats) if (s.hats[k] && Object.hasOwn(HATS, k)) hats[k] = 1;
  const cloth = {}; if (s.cloth && typeof s.cloth === 'object') for (const part in OUTFIT) { const o = s.cloth[part]; if (o && typeof o === 'object') for (const k in o) if (o[k] && Object.hasOwn(OUTFIT[part], k) && OUTFIT[part][k].price > 0) (cloth[part] = cloth[part] || {})[k] = 1; }
  Object.assign(P, s, { own: { ...s.own, colt: 1 }, spare: { colt: 60, ...s.spare }, finds: { ...s.finds }, hats, cloth, bank: Math.max(0, +s.bank || 0), kit: clamp(Math.floor(+s.kit || 0), 0, 3) }); if (P.long && !(Object.hasOwn(ARMS, P.long) && P.own[P.long])) P.long = ''; return P;
}
const PURSE = cleanPurse(null);
try { Object.assign(PURSE, cleanPurse(JSON.parse(localStorage.getItem('kowboj-postep') || 'null'))); } catch { /* storage blocked */ }
const savePurse = () => { if (GAME.ready) PURSE.kills = GUN.kills; try { localStorage.setItem('kowboj-postep', JSON.stringify(PURSE)); } catch { /* storage blocked */ } };
const dollars = v => '$' + v.toFixed(2).replace('.', ',').replace(',00', '');
function earn(v) { PURSE.money = Math.round((PURSE.money + v) * 100) / 100; savePurse(); }
let toastT = 0;
function toast(s) { const e = $('toast'); e.textContent = s; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 3800); }

/* ---------------- models ---------------- */
// a stock or fore-end: stations [x, y, half height, half width], rounded like a worked piece of walnut
const woodLoft = (st, pw = 2.5, K = 22) => loftRings(st.map(([x, y, h, w], i) => { const a = st[Math.max(0, i - 1)], b = st[Math.min(st.length - 1, i + 1)], t = vnorm([b[0] - a[0], b[1] - a[1], 0]); return [[x, y, 0], [-t[1], t[0], 0], [0, 0, 1], h, w, pw]; }), K);
const tubeX = (r0, r1, x0, x1, y, z = 0, n = 24) => new THREE.CylinderGeometry(r1, r0, x1 - x0, n).rotateZ(-Math.PI / 2).translate((x0 + x1) / 2, y, z);
const loopGeo = (pts, r = 0.0032, flat = 2.2) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new V3(x, y, 0))), 34, r, 8); g.scale(1, 1, flat); return g; };
const hammerGeo = () => extr(shapeOf([[-0.005, -0.006], [0.006, -0.004], [0.007, 0.014], [0.009, 0.022], [0.004, 0.026], [-0.012, 0.034, -0.019, 0.032], [-0.016, 0.028], [-0.007, 0.024, -0.007, 0.014]]), 0.007, 0.0008);
const triggerGeo = () => extr(shapeOf([[-0.004, 0.004], [0.003, 0.004], [0.0015, -0.008, 0.006, -0.019], [0.003, -0.0205], [-0.004, -0.010, -0.004, 0.004]]), 0.005, 0.0008);
const cased = () => cased.m || (cased.m = noisy(new THREE.MeshPhysicalMaterial({ color: 0x5f5b57, metalness: 1, roughness: 0.36 }), 'float a = fbm3(P, 26.0), b = nz(P + 3.0, 60.0); diffuseColor.rgb = mix(mix(vec3(0.135, 0.145, 0.185), vec3(0.22, 0.175, 0.135), smoothstep(0.38, 0.62, a)), vec3(0.26, 0.26, 0.27), smoothstep(0.55, 0.85, b) * 0.6); gR = (a - 0.5) * 0.3;'));  // colour case-hardened steel
const STOCK = [[0.062, 0.030, 0.021, 0.0160], [0.030, 0.021, 0.0185, 0.0155], [-0.012, 0.010, 0.0175, 0.0155], [-0.050, 0.005, 0.0200, 0.0165], [-0.110, -0.002, 0.0300, 0.0185], [-0.200, -0.014, 0.0430, 0.0200], [-0.300, -0.027, 0.0550, 0.0205], [-0.352, -0.034, 0.0610, 0.0200]];
function bareKit() { const K = kit(), add = K.add; K.add = (m, g, ...a) => { g.deleteAttribute('uv'); return add(m, g, ...a); }; return K; } // lofted wood has no uv, so nothing may
function longParts() { const G = new THREE.Group(), grp = (x, y) => { const g = new THREE.Group(); g.position.set(x, y, 0); G.add(g); return g; }, put = (g, geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; }; return { G, grp, put, K: bareKit() }; }
function makeLever() {
  const { G, grp, put, K } = longParts();
  K.add(GMAT.walnut, woodLoft(STOCK)); K.add(GMAT.brass, woodLoft([[-0.350, -0.034, 0.0615, 0.0205], [-0.357, -0.035, 0.0615, 0.0205]]));
  K.add(GMAT.blued, extr(shapeOf([[0.050, 0.000], [0.050, 0.050], [0.062, 0.060], [0.226, 0.066], [0.240, 0.060], [0.240, 0.004], [0.226, -0.006], [0.110, -0.010], [0.070, -0.008]]), 0.031, 0.0022, 3));
  K.add(GMAT.walnut, woodLoft([[0.240, 0.032, 0.0235, 0.0185], [0.300, 0.031, 0.0230, 0.0190], [0.400, 0.031, 0.0205, 0.0175], [0.462, 0.031, 0.0195, 0.0165]], 2.8)); K.add(GMAT.blued, woodLoft([[0.455, 0.033, 0.0215, 0.0180], [0.474, 0.033, 0.0215, 0.0180]], 2.8));
  K.add(GMAT.blued, tubeX(0.0108, 0.0090, 0.235, 0.715, 0.048)); K.add(GMAT.blued, tubeX(0.0082, 0.0082, 0.40, 0.690, 0.0265)); K.add(GMAT.blued, tubeX(0.0092, 0.0092, 0.684, 0.694, 0.0265)); K.add(GMAT.dark, tubeX(0.0056, 0.0056, 0.7145, 0.7158, 0.048));
  K.add(GMAT.blued, extr(shapeOf([[0.655, 0.018], [0.655, 0.060], [0.668, 0.060], [0.668, 0.018]]), 0.0235, 0.0015)); K.add(GMAT.steel, extr(shapeOf([[0.690, 0.056], [0.708, 0.056], [0.704, 0.069], [0.696, 0.069]]), 0.0024, 0.0003)); K.add(GMAT.blued, extr(shapeOf([[0.275, 0.057], [0.320, 0.057], [0.283, 0.067], [0.275, 0.067]]), 0.010, 0.0006));
  K.add(GMAT.blued, new THREE.SphereGeometry(0.011, 16, 10).scale(1.5, 0.8, 0.25).translate(0.150, 0.022, 0.0158)); for (const [x, y] of [[0.085, 0.012], [0.205, 0.020], [0.120, 0.044]]) for (const s of [-1, 1]) K.add(GMAT.steel, new THREE.CylinderGeometry(0.0028, 0.0028, 0.001, 12).rotateX(Math.PI / 2).translate(x, y, s * 0.0158));
  K.build(G); const bolt = grp(0, 0); put(bolt, extr(shapeOf([[0.070, 0.0625], [0.215, 0.0675], [0.215, 0.0715], [0.075, 0.0690]]), 0.016, 0.001), GMAT.steel);
  const hammer = grp(0.060, 0.044); put(hammer, hammerGeo(), GMAT.steel); const trigger = grp(0.083, -0.010); put(trigger, triggerGeo(), GMAT.steel);
  const lever = grp(0.118, -0.006); put(lever, loopGeo([[0.004, 0.000], [0.000, -0.022], [-0.016, -0.036], [-0.040, -0.034], [-0.052, -0.016], [-0.058, -0.010], [-0.066, -0.022], [-0.096, -0.044], [-0.140, -0.048], [-0.162, -0.034], [-0.150, -0.019], [-0.110, -0.014], [-0.060, -0.010]]), GMAT.blued);
  G.userData = { hammer, trigger, lever, bolt, muzzle: new V3(0.716, 0.048, 0), gate: new V3(0.150, 0.020, 0.018), port: new V3(0.15, 0.075, 0), fore: new V3(0.335, 0.008, 0), butt: new V3(-0.357, -0.035, 0), hang: [0.18, 0.05] }; return G;
}
function makeShotgun() {
  const { G, grp, put, K } = longParts();
  K.add(GMAT.walnut, woodLoft(STOCK)); K.add(GMAT.blued, woodLoft([[-0.350, -0.034, 0.0612, 0.0202], [-0.356, -0.035, 0.0612, 0.0202]]));
  K.add(cased(), extr(shapeOf([[0.052, 0.004], [0.052, 0.046], [0.085, 0.058], [0.118, 0.060], [0.118, 0.030], [0.162, 0.026], [0.168, 0.014], [0.160, 0.004], [0.100, -0.004]]), 0.040, 0.004, 3)); K.add(GMAT.blued, loopGeo([[0.150, 0.000], [0.146, -0.020], [0.120, -0.036], [0.086, -0.032], [0.066, -0.012], [0.058, 0.000]], 0.0026)); K.add(GMAT.steel, extr(shapeOf([[0.062, 0.056], [0.100, 0.0615], [0.100, 0.0655], [0.062, 0.0600]]), 0.008, 0.001));
  for (const x of [0.092, 0.112]) K.add(GMAT.steel, triggerGeo().translate(x, -0.002, 0)); K.build(G);
  const hammer = grp(0.083, 0.046); for (const s of [-1, 1]) put(hammer, hammerGeo().translate(0, 0, s * 0.0215), GMAT.steel);
  const br = grp(0.150, 0.016), B = bareKit(), chambers = []; const x0 = -0.032;                      // everything forward of the hinge pin drops when it is opened
  for (const s of [-1, 1]) { B.add(GMAT.blued, tubeX(0.0155, 0.0112, x0, 0.18, 0.030, s * 0.0130)); B.add(GMAT.blued, tubeX(0.0112, 0.0108, 0.18, 0.610, 0.030, s * 0.0130 * 0.92)); B.add(GMAT.dark, tubeX(0.0092, 0.0092, 0.6095, 0.6112, 0.030, s * 0.0120)); B.add(GMAT.dark, tubeX(0.0102, 0.0102, x0 - 0.0012, x0, 0.030, s * 0.0130)); }
  B.add(GMAT.blued, extr(shapeOf([[x0, 0.036], [x0, 0.046], [0.60, 0.0410], [0.60, 0.034]]), 0.009, 0.0008)); B.add(GMAT.brass, new THREE.SphereGeometry(0.0028, 10, 8).translate(0.598, 0.0435, 0)); B.add(GMAT.walnut, woodLoft([[0.012, 0.008, 0.014, 0.019], [0.060, 0.006, 0.019, 0.0225], [0.150, 0.008, 0.018, 0.0215], [0.215, 0.015, 0.011, 0.0160], [0.232, 0.020, 0.005, 0.0100]], 2.4)); B.build(br);
  for (const s of [-1, 1]) { const g = new THREE.Group(); br.add(g); const shell = put(g, tubeX(0.0112, 0.0112, x0 - 0.0035, x0 - 0.0005, 0.030, s * 0.0130, 18), GMAT.brass); chambers.push({ g, shell, bullet: shell }); }
  G.userData = { hammer, trigger: new THREE.Group(), pivot: br, chambers, muzzle: new V3(0.762, 0.046, 0), gate: new V3(0.115, 0.055, 0), port: new V3(0.10, 0.07, 0), fore: new V3(0.300, 0.004, 0), butt: new V3(-0.356, -0.035, 0), hang: [0.20, 0.04] }; return G;
}
function makeSharps() {
  const { G, grp, put, K } = longParts();
  K.add(GMAT.walnut, woodLoft(STOCK.map(([x, y, h, w]) => [x, y, h * 1.04, w * 1.06]))); K.add(cased(), woodLoft([[-0.350, -0.034, 0.0645, 0.0218], [-0.358, -0.035, 0.0645, 0.0218]]));
  K.add(cased(), extr(shapeOf([[0.048, 0.000], [0.048, 0.044], [0.075, 0.056], [0.110, 0.068], [0.172, 0.068], [0.180, 0.060], [0.180, 0.000], [0.165, -0.010], [0.095, -0.010]]), 0.036, 0.003, 3)); const oct = new THREE.CylinderGeometry(0.0135, 0.0172, 0.655, 8).rotateY(Math.PI / 8).rotateZ(-Math.PI / 2).translate(0.505, 0.046, 0).toNonIndexed(); oct.computeVertexNormals(); K.add(GMAT.blued, oct); K.add(GMAT.dark, tubeX(0.0066, 0.0066, 0.832, 0.8336, 0.046));
  K.add(GMAT.walnut, woodLoft([[0.180, 0.026, 0.0215, 0.0200], [0.260, 0.025, 0.0215, 0.0208], [0.400, 0.026, 0.0185, 0.0188], [0.455, 0.029, 0.0150, 0.0160]], 2.7)); K.add(cased(), woodLoft([[0.450, 0.029, 0.0155, 0.0165], [0.468, 0.031, 0.0130, 0.0140]], 2.6));
  K.add(GMAT.steel, extr(shapeOf([[0.806, 0.057], [0.828, 0.057], [0.822, 0.075], [0.814, 0.075]]), 0.0022, 0.0003)); K.add(GMAT.blued, new THREE.CylinderGeometry(0.0030, 0.0040, 0.068, 10).translate(0.030, 0.074, 0)); K.add(GMAT.blued, new THREE.TorusGeometry(0.0085, 0.0026, 8, 20).rotateY(Math.PI / 2).translate(0.030, 0.112, 0)); K.add(cased(), new THREE.CylinderGeometry(0.0155, 0.0155, 0.005, 24).rotateX(Math.PI / 2).translate(0.088, 0.022, 0.0195)); K.build(G);
  const hammer = grp(0.083, 0.030); put(hammer, hammerGeo().scale(1.25, 1.35, 1.2).translate(0.002, 0.006, 0.0215), cased()); const trigger = grp(0.092, -0.006); put(trigger, triggerGeo(), GMAT.steel);
  const lever = grp(0.158, -0.008); put(lever, loopGeo([[0.004, 0.002], [-0.002, -0.018], [-0.026, -0.034], [-0.058, -0.032], [-0.080, -0.014], [-0.110, -0.012], [-0.150, -0.019], [-0.172, -0.030]], 0.0031, 2.4), cased()); const block = grp(0, 0); put(block, new THREE.BoxGeometry(0.022, 0.044, 0.022).translate(0.166, 0.047, 0), GMAT.steel);
  G.userData = { hammer, trigger, lever, block, muzzle: new V3(0.834, 0.046, 0), gate: new V3(0.150, 0.062, 0.010), port: new V3(0.15, 0.08, 0), fore: new V3(0.320, 0.002, 0), butt: new V3(-0.358, -0.035, 0), hang: [0.24, 0.05] }; return G;
}
const MAKE = { lever: makeLever, shot: makeShotgun, sharps: makeSharps };

/* ---------------- who carries what: the revolver rides in the holster, one long gun across the back ---------------- */
const LONG_Q = new THREE.Quaternion(), LONG_P = new V3(0.026, -0.072, -0.022), BACK = { q: new THREE.Quaternion(), p: new V3() }, RACK = { x: 2.12, z: -2.10, guns: {} };
function setupArms() { // called once the cowboy exists
  LONG_Q.copy(GUN_Q).multiply(new Q4().setFromAxisAngle(AZ, 0.80)); const x = new V3(0.02, 0.865, -0.50).normalize(), y = new V3(0, 0.5, 0.865), z = new V3().crossVectors(x, y).normalize(); y.crossVectors(z, x); BACK.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); const W = COW.worldPos.chest; BACK.p.set(-0.172 - W[0], 1.085 - W[1], 0.105 - W[2]);
  COW.guns = { colt: COW.gun }; COW.gun.userData.id = 'colt'; GUN.arms = { colt: { rounds: Array(6).fill(1) } }; GUN.kills = WILD.kills = PURSE.kills;
  useModel(VEST_M); const L = loopOnSurface([0, 1.235, 0.012], [1, 0, 0], vnorm([0, 0.865, -0.50]), 64, 0.0055); COW.sling = skinnedPart(dress(strapGeo(L.pts, L.nr, 0.034, 0.0036, true), { color: '#3a2111', rough: 0.55, bump: 2 }), VEST_M, COW.skel, COW.matD); COW.group.add(COW.sling); placeGuns();
}
function longGun(id) { if (!COW.guns[id]) { const g = MAKE[id](); g.userData.id = id; COW.guns[id] = g; GUN.arms[id] = GUN.arms[id] || { rounds: Array(ARMS[id].cap).fill(1) }; } return COW.guns[id]; }
function placeGuns() { // every gun where it belongs right now
  const cur = GUN.id; for (const id in COW.guns) { const g = COW.guns[id], hand = GUN.inHand && id === cur; if (id === 'colt') { stowColt(!hand); continue; } g.visible = PURSE.long === id; if (!g.visible) { g.removeFromParent(); continue; } if (hand) { COW.by.handR.add(g); g.quaternion.copy(LONG_Q); g.position.copy(LONG_P); } else { COW.by.chest.add(g); g.quaternion.copy(BACK.q); g.position.copy(BACK.p); } }
  if (COW.sling) COW.sling.visible = !!PURSE.long; for (const id in RACK.guns) RACK.guns[id].visible = !!PURSE.own[id] && PURSE.long !== id;
}
function selectGun(id) { // put one away, reach for the other
  if (!COW.guns || id === GUN.id || GUN.reload || id !== 'colt' && id !== PURSE.long) return false; if (GUN.draw > 0.02) { GUN.next = id; GUN.want = false; return true; } GUN.id = id; COW.gun = id === 'colt' ? COW.guns.colt : longGun(id); GUN.inHand = false; GUN.ch = GUN.ang = GUN.angT = 0; GUN.ham = 0; GUN.open = 0; GUN.cyc = 0; placeGuns(); return true;
}
function carryLong(id) { // take a gun off the rack, or hang the one on the back there
  if (GUN.id !== 'colt') { holsterNow(); GUN.reload = null; GUN.next = null; GUN.id = 'colt'; COW.gun = COW.guns.colt; } PURSE.long = id; if (id) { longGun(id); if (PURSE.spare[id] === undefined) PURSE.spare[id] = ARMS[id].pack; } savePurse(); placeGuns(); if (id) { selectGun(id); leatherSound(); }
}
const gunQ = (d, up, out) => { const z = new V3().crossVectors(d, up).normalize(), y = new V3().crossVectors(z, d); return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, y, z)); };
function gripFor(q, p, outQ, outP) { outQ.copy(q).multiply(_q1.copy(LONG_Q).invert()); return outP.copy(LONG_P).applyQuaternion(outQ).negate().add(p); } // where the wrist must be for the gun to be at p, q

/* ---------------- the rack on the wall, with a counter and a cash box ---------------- */
function buildRack(K, oak, oakY, oakZ, iron) {
  const cab = HOUSE.door.g.parent, x = RACK.x, z = -HOUSE.D / 2 + 0.155, tin = GMAT.steel; for (const s of [-1, 1]) { K.box(oakY, 0.075, 1.02, 0.03, x + s * 0.34, 1.50, z); for (let i = 0; i < 3; i++) { const y = 1.16 + i * 0.30; K.box(oakZ, 0.028, 0.034, 0.12, x + s * 0.34, y - 0.02, z + 0.06); K.box(oakY, 0.028, 0.055, 0.018, x + s * 0.34, y + 0.005, z + 0.115); } }
  ['sharps', 'lever', 'shot'].forEach((id, i) => { const g = MAKE[id](); g.position.set(x - 0.22, 1.16 + i * 0.30 + 0.012, z + 0.062); cab.add(g); RACK.guns[id] = g; g.visible = !!PURSE.own[id] && PURSE.long !== id; });
  const h = 0.82, d = 0.46, cz = z + 0.02 + d / 2; K.box(oak, 1.36, 0.035, d, x, h, cz); for (const s of [-1, 1]) K.box(oakY, 0.035, h - 0.02, d - 0.04, x + s * 0.65, h / 2, cz); K.box(oak, 1.28, h - 0.12, 0.022, x, h / 2 + 0.02, cz + d / 2 - 0.03); for (let i = 1; i < 4; i++) K.box(oakY, 0.05, h - 0.12, 0.012, x - 0.65 + i * 0.325, h / 2 + 0.02, cz + d / 2 - 0.013);
  solid(x - 0.68, x + 0.68, 0, h + 0.017, cz - d / 2, cz + d / 2); { const p = fromHouse(x, cz); TABLES.push({ x: p[0], z: p[1], hx: 0.67, hz: d / 2, yaw: CABIN.yaw, top: HOUSE.cy + h + 0.018 }); }
  const card = clothM('k = mix(vec3(0.46, 0.30, 0.12), vec3(0.13, 0.17, 0.12), step(abs(P.y - 0.868), 0.010));', 0.85); for (let i = 0; i < 7; i++) K.box(card, 0.105, 0.052, 0.068, x - 0.56 + (i % 4) * 0.118, h + 0.044 + (i > 3 ? 0.053 : 0), cz - 0.10 + (i % 3) * 0.006, 0, (i % 2 ? 0.07 : -0.05), 0);
  K.box(iron, 0.24, 0.10, 0.16, x + 0.42, h + 0.068, cz - 0.06, 0, -0.2, 0); K.add(GMAT.brass, new THREE.TorusGeometry(0.026, 0.004, 8, 18, Math.PI), x + 0.42, h + 0.118, cz - 0.06, 0, -0.2, 0); for (let i = 0; i < 9; i++) K.add(i % 3 ? tin : GMAT.brass, new THREE.CylinderGeometry(0.014, 0.014, 0.0026, 20), x + 0.20 + (i % 3) * 0.033, h + 0.0195 + Math.floor(i / 3) * 0.0027, cz + 0.05 + (i % 2) * 0.016);
  K.cyl(GMAT.brass, 0.045, 0.052, 0.014, x - 0.02, h + 0.025, cz + 0.02, 0, 0, 0, 24); K.cyl(GMAT.brass, 0.005, 0.006, 0.26, x - 0.02, h + 0.15, cz + 0.02, 0, 0, 0, 10); K.cyl(GMAT.brass, 0.004, 0.004, 0.27, x - 0.02, h + 0.265, cz + 0.02, 0, 0, Math.PI / 2 + 0.10, 8); for (const s of [-1, 1]) { const yy = h + 0.265 + s * 0.013; K.turn(GMAT.brass, [[0, 0], [0.028, 0.002], [0.043, 0.011], [0.044, 0.013], [0.027, 0.005], [0, 0.003]], x - 0.02 + s * 0.128, yy - 0.15, cz + 0.02, 24); for (const t of [-1, 1]) K.add(GMAT.brass, new THREE.CylinderGeometry(0.0008, 0.0008, 0.146, 4).rotateZ(t * 0.28), x - 0.02 + s * 0.128 + t * 0.021, yy - 0.07, cz + 0.02); } // a pair of scales
}
