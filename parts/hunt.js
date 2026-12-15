/* =====================================================================
   After the shot: wounds that bleed on the animal and on the ground, picking
   the game up, tying it behind the saddle and selling it in the cabin.
   ===================================================================== */
const STAINS = { N: 140, i: 0, list: [], mesh: null };
function setupStains() {
  const P = [], r = mulberry32(77), disc = (cx, cz, R, n, w) => { for (let i = 0; i < n; i++) { const q = k => { const a = k / n * TAU, rr = R * (1 + w * (Math.sin(a * 3 + cx * 9) * 0.5 + Math.sin(a * 7 + 1) * 0.35 + Math.sin(a * 13 + 4) * 0.2)); return [cx + Math.cos(a) * rr, 0, cz + Math.sin(a) * rr]; }; P.push(cx, 0, cz, ...q((i + 1) % n), ...q(i)); } };
  disc(0, 0, 0.62, 34, 0.30); for (let i = 0; i < 9; i++) { const a = r() * TAU, d = 0.72 + r() * 0.5; disc(Math.cos(a) * d, Math.sin(a) * d, 0.03 + r() * 0.08, 9, 0.2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x4d0a03, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), STAINS.N); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; scene.add(m); STAINS.mesh = m;
}
function stain(x, z, s, grow = 0) { // s: radius now, grow: radius it spreads to
  if (waterDepth(x, z) > 0.02 || !STAINS.mesh) return null; const i = STAINS.i; STAINS.i = (i + 1) % STAINS.N; const y = groundAt(x, z, heightAt(x, z) + 1), n = normalAt(x, z, 0.5), S = STAINS.list[i] = { i, p: new V3(x, y + 0.012, z), q: new Q4().setFromUnitVectors(AY, _v1.set(n.x, n.y, n.z).normalize()).multiply(_q1.setFromAxisAngle(AY, Math.random() * TAU)), s, T: grow || s };
  STAINS.mesh.count = Math.max(STAINS.mesh.count, i + 1); drawStain(S); return S;
}
function drawStain(S) { STAINS.mesh.setMatrixAt(S.i, _mx.compose(S.p, S.q, _v2.set(S.s, 1, S.s))); STAINS.mesh.instanceMatrix.needsUpdate = true; }
const bloodUniforms = () => ({ uBreath: { value: 0.004 }, uBlood: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uRun: { value: new Float32Array(6) }, uBloodN: { value: 0 } });
function clearBlood(A) { A.blood.uBloodN.value = 0; A.runT = [0, 0, 0, 0, 0, 0]; A.slot = 0; A.pool = null; A.drip = 0; A.hits = 0; }
function woundAt(A, p, d, zone, k, through) { // find the spot on the hide, in the animal's rest pose, so the stain moves with the skin
  const B = A.B, names = zone === 'head' ? ['head'] : zone === 'neck' ? ['neck1', 'neck2', 'chest'] : zone === 'leg' ? A.legs.flatMap(L => [L.up, L.b1, L.b2]) : ['chest', 'spine', 'hips']; let bone = null, bd = 1e9;
  for (const n of names) if (B[n]) { const q = B[n].getWorldPosition(_a1).distanceToSquared(p); if (q < bd) { bd = q; bone = n; } }
  const W = A.W[bone], o = B[bone].worldToLocal(p.clone()), e = B[bone].worldToLocal(p.clone().add(d)).sub(o).normalize(); o.x += W[0]; o.y += W[1]; o.z += W[2]; useModel(WILD.kinds[A.kind].M);
  const L = A.S.chest[1], at = t => sdfJS(o.x + e.x * t, o.y + e.y * t, o.z + e.z * t), base = L * 0.062 * k;
  const put = (t, r) => {
    const U = A.blood, i = A.slot; A.slot = (i + 1) % 6; U.uBloodN.value = Math.max(U.uBloodN.value, i + 1); U.uBlood.value[i].set(o.x + e.x * t, o.y + e.y * t, o.z + e.z * t, r); U.uRun.value[i] = 0; A.runT[i] = L * (0.14 + 0.20 * Math.random()) * Math.min(1.3, k);
  };
  let t = -0.45 * L, inT = null; for (let i = 0; i < 160 && t < 0.9 * L; i++) { const s = at(t); if (s < 0.003 * L) { inT = t; break; } t += Math.max(0.006 * L, s * 0.6); } put(inT ?? 0, base);
  if (through && inT !== null) { t = inT + 0.05 * L; for (let i = 0; i < 160 && t < inT + 1.2 * L; i++) { const s = at(t); if (s > 0) { put(t, base * 1.35); break; } t += Math.max(0.006 * L, -s * 0.6); } }
}
function bleed(A, dt) { // runs down the coat, drips along the trail, pools under the body
  const U = A.blood; for (let i = 0; i < U.uBloodN.value; i++) U.uRun.value[i] += (A.runT[i] - U.uRun.value[i]) * damp(A.state === 'dead' ? 0.25 : 0.7, dt); if (!U.uBloodN.value || A.carried) return; const L = A.S.chest[1] * A.scale;
  if (A.state !== 'dead') { A.drip = (A.drip || 0) - dt; if (A.drip < 0 && A.dist < 130) { A.drip = (0.10 + 0.35 * Math.random()) / clamp(A.wound / A.K.hp + 0.4, 0.4, 1.6); stain(A.pos.x + rnd(0.16 * L), A.pos.z + rnd(0.16 * L), L * (0.035 + 0.06 * Math.random())); } }
  else if (A.die > 1.3) { if (!A.pool) { const w = A.B.chest.getWorldPosition(_a1); A.pool = stain(w.x + rnd(0.1 * L), w.z + rnd(0.1 * L), 0.05 * L, L * (0.36 + 0.12 * Math.random())) || { done: true }; } const S = A.pool; if (S.p && STAINS.list[S.i] === S && S.s < S.T * 0.99) { S.s += (S.T - S.s) * damp(0.16, dt); drawStain(S); } }
}
function bloodSpray(p, d, k) {
  for (let i = 0; i < 7 * k; i++) puff(p.x, p.y, p.z, -d.x * Math.random() * 1.6 + rnd(0.8), Math.random() * 0.9, -d.z * Math.random() * 1.6 + rnd(0.8), { T: 0.45 + Math.random() * 0.3, s0: 0.03, s1: 0.20, c: [0.30, 0.020, 0.012], a: 0.42, drag: 4 });
  for (let i = 0; i < 12 * k; i++) puff(p.x, p.y, p.z, d.x * (Math.random() * 3 - 1) + rnd(1.1), 0.4 + Math.random() * 1.8, d.z * (Math.random() * 3 - 1) + rnd(1.1), { T: 0.5 + Math.random() * 0.3, s0: 0.020, s1: 0.012, c: [0.22, 0.010, 0.006], a: 0.95, g: 9.8, drag: 0.4 });
}

/* ---------------- what it is worth, and who carries it ---------------- */
const GAME_PRICE = { deer: ['jeleń', 9], coyote: ['kojot', 5], hare: ['zając', 1.5], quail: ['przepiórka', 0.75], bison: ['skóra bizona', 18], pronghorn: ['widłoróg', 7], armadillo: ['pancernik', 3], foot: ['skóra Wielkiej Stopy', 750] };
const BAG = { list: [], cargo: [], rolls: [], skin: null }, HIDES = { bison: 1, foot: 1 };
const worthOf = A => Math.max(0.5, Math.round(GAME_PRICE[A.kind][1] * (A.buck ? 1.4 : 1) * (A.kind === 'foot' ? 1 : lerp(0.6, 1, clamp((A.scale - 0.6) / 0.35, 0, 1))) * Math.max(0.55, 1.12 - 0.12 * (A.hits || 1)) * 4) / 4);
const allGame = () => [GAME.carry, ...BAG.list, ...(atMarket(HS.pos) ? BAG.cargo : []), ...(atMarket(CART) ? CART.cargo : [])].filter(Boolean); // what the merchant can see from his door
function gameWorth() { return allGame().reduce((s, g) => s + g.price, 0); }
function count(list) { const m = new Map(); for (const g of list) m.set(g.name, (m.get(g.name) || 0) + 1); return [...m].map(([n, k]) => k > 1 ? k + '× ' + n : n).join(', '); }
function loadText() { return [GAME.carry && 'Niesiesz: ' + GAME.carry.name, BAG.cargo.length && 'Przy siodle: ' + count(BAG.cargo), CART.cargo.length && `Na wozie (${CART.cargo.length}/${CART.max}): ` + count(CART.cargo), BAG.list.length && 'W torbie: ' + count(BAG.list)].filter(Boolean).join(' · '); }
function sellGame() {
  const L = allGame(), v = gameWorth(); if (!L.length) return;
  for (const g of L) { if (g.A) { g.A.carried = null; g.A.gone = true; g.A.group.visible = false; } if (g.mesh) g.mesh.removeFromParent(); if (g.kind === 'foot') PURSE.finds.foot = (PURSE.finds.foot || 0) + 1; }
  if (atMarket(HS.pos)) BAG.cargo = []; if (atMarket(CART)) CART.cargo = []; BAG.list = []; GAME.carry = null; earn(v); questSold(L); tinkSound(CW.pos); clankSound(CW.pos, 0.35); toast('Sprzedane: ' + count(L) + '. Dostajesz ' + dollars(v) + '.');
}
function rollMesh(kind) { // a hide rolled up hair side out and tied with cord
  const g = new THREE.Group(), L = 1.0, pts = [], N = 130, turns = 2.6, hair = kind === 'foot' ? 'vec3(0.085, 0.045, 0.025)' : 'vec3(0.115, 0.062, 0.030)'; for (let i = 0; i <= N; i++) { const a = i / N * turns * TAU; pts.push([a, 0.045 + 0.105 * i / N]); }
  const sh = new THREE.Shape(); pts.forEach(([a, r], i) => { const q = r + 0.004 * Math.sin(a * 5); i ? sh.lineTo(Math.cos(a) * q, Math.sin(a) * q) : sh.moveTo(Math.cos(a) * q, Math.sin(a) * q); }); for (const [a, r] of pts.slice().reverse()) sh.lineTo(Math.cos(a) * (r - 0.026), Math.sin(a) * (r - 0.026)); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false, steps: 12 }).translate(0, 0, -L / 2), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = 1 - 0.13 * (Math.exp(-(((Math.abs(z) - 0.27) / 0.03) ** 2))) + 0.06 * Math.sin(z * 9 + 1); p.setXYZ(i, p.getX(i) * k * 1.04, p.getY(i) * k * 0.92, z); } geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, noisy(new THREE.MeshStandardMaterial({ roughness: 0.95 }), `float r = length(P.xy), e = smoothstep(${(L / 2 - 0.012).toFixed(3)}, ${(L / 2).toFixed(3)}, abs(P.z)), a = nz(vec3(P.xy, P.z * 0.25), 190.0), b = fbm3(P, 22.0); vec3 k = ${hair} * mix(0.45, 1.7, a) * mix(0.7, 1.2, b); diffuseColor.rgb = mix(k, vec3(0.46, 0.33, 0.22) * mix(0.7, 1.1, b), e * step(0.5, fract(r * 34.0))); gH = a * 0.0035;`)); m.castShadow = m.receiveShadow = true; g.add(m);
  for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.139, 0.0075, 8, 40), rollMesh.cord || (rollMesh.cord = clothM('k = mix(vec3(0.34, 0.25, 0.13), vec3(0.55, 0.45, 0.28), step(0.5, fract((P.x + P.y) * 60.0)));'))); t.position.z = 0.27 * s; t.scale.set(1.04, 0.92, 1); t.castShadow = true; g.add(t); } return g;
}
const bodyOf = A => A.B.hips.getWorldPosition(new V3()).lerp(A.B.chest.getWorldPosition(new V3()), 0.5);
function gameNear(r = 1.55) { // the nearest thing on the ground worth picking up
  let best = null, bd = r; for (const A of ANIMALS) { if (A.state !== 'dead' || A.gone || A.carried || !A.group.visible || A.die < 1.2) continue; const q = bodyOf(A), d = Math.hypot(q.x - CW.pos.x, q.z - CW.pos.z) - A.S.chest[1] * 0.25; if (d < bd) { bd = d; best = { A }; } }
  for (const b of BIRDS) if (b.st === 'dead' && b.g.visible) { const d = Math.hypot(b.p.x - CW.pos.x, b.p.z - CW.pos.z); if (d < bd) { bd = d; best = { bird: b }; } }
  for (const g of BAG.rolls) { const d = Math.hypot(g.mesh.position.x - CW.pos.x, g.mesh.position.z - CW.pos.z); if (d < bd) { bd = d; best = { roll: g }; } } return best;
}
const cantle = () => horsePointWorld([-0.45, 0, 0], new V3());
function gameUse(act) { // what E does with game: returns the prompt
  if (CW.mode !== 'foot' || BAG.skin) return ''; const c = GAME.carry;
  if (c) {
    if (c.style === 'hand' && nearHorse()) { if (act) { if (c.A) { c.A.carried = null; c.A.gone = true; c.A.group.visible = false; } BAG.list.push({ kind: c.kind, name: c.name, price: c.price }); GAME.carry = null; leatherSound(); } return 'schowaj do sakwy: ' + c.name; }
    const q = cantle(); if (c.style !== 'hand' && Math.hypot(q.x - CW.pos.x, q.z - CW.pos.z) < 1.6 && Math.abs(HS.speed) < 0.5 && BAG.cargo.length < 2) { if (act) { if (c.A) c.A.carried = 'horse'; BAG.cargo.push(c); GAME.carry = null; leatherSound(); } return 'przytrocz do siodła: ' + c.name; }
    if (act) putDown(); return 'połóż: ' + c.name;
  }
  const n = gameNear(); if (!n) return '';
  if (n.bird) { if (act) { n.bird.g.visible = false; BAG.list.push({ kind: 'quail', name: GAME_PRICE.quail[0], price: GAME_PRICE.quail[1] }); leatherSound(); } return 'weź przepiórkę'; }
  if (n.roll) { if (act) { BAG.rolls.splice(BAG.rolls.indexOf(n.roll), 1); GAME.carry = n.roll; handsFree(); leatherSound(); } return 'podnieś: ' + n.roll.name; }
  const A = n.A, nm = GAME_PRICE[A.kind][0]; if (HIDES[A.kind]) { if (act) { handsFree(); BAG.skin = { A, t: 0 }; leatherSound(); } return A.kind === 'foot' ? 'zdejmij skórę Wielkiej Stopy' : 'zdejmij skórę z bizona'; }
  if (act) { handsFree(); A.carried = 'cow'; GAME.carry = { kind: A.kind, name: nm, price: worthOf(A), A, style: A.kind === 'hare' ? 'hand' : 'back' }; leatherSound(); CW.crouchV = 2.2; } return 'weź: ' + nm + ' (' + dollars(worthOf(A)) + ')';
}
function unloadGame(act) { // its own key: the last thing tied on comes off the horse (or the cart) and onto his shoulders
  const w = cartUnload(act); if (w) return w;
  const c = BAG.cargo[BAG.cargo.length - 1]; if (!c || CW.mode !== 'foot' || GAME.carry || BAG.skin || CW.vault || GUN.reload || !nearHorse() || Math.abs(HS.speed) > 0.5) return '';
  if (act) { BAG.cargo.pop(); handsFree(); if (c.A) c.A.carried = 'cow'; GAME.carry = c; CW.crouchV = 1.6; leatherSound(); } return 'zdejmij z konia: ' + c.name;
}
function handsFree() { GUN.want = false; GUN.reload = null; INPUT.aim = INPUT.fire = false; if (GUN.draw > 0) holsterNow(); }
function putDown() {
  const c = GAME.carry, f = fwd(CW.yaw), x = CW.pos.x + f.x * 0.95, z = CW.pos.z + f.z * 0.95; GAME.carry = null; CW.crouchV = 2.2; leatherSound();
  if (c.style === 'roll') { c.mesh.position.set(x, groundAt(x, z, CW.y + 0.3) + 0.13, z); c.mesh.rotation.set(0, CW.yaw, 0); BAG.rolls.push(c); return; }
  const A = c.A; A.carried = null; A.pos.set(x, 0, z); A.yaw = CW.yaw + Math.PI / 2; A.vx = A.vz = 0; A.roll = 1.45; A.die = 1; A.side = 1; A.pool = { done: true }; thudSound(A.pos, 0, 0.5);
}
function updateHunt(dt, t) {
  const S = BAG.skin; if (S) { // on one knee beside the carcass
    S.t += dt; CW.vel.set(0, 0, 0); const q = bodyOf(S.A); CW.yaw += clamp(angDiff(Math.atan2(-(q.z - CW.pos.z), q.x - CW.pos.x), CW.yaw), -5 * dt, 5 * dt); S.n = (S.n || 0) - dt; if (S.n < 0) { S.n = 0.45; leatherSound(); }
    if (S.t > 2.8) { const A = S.A, kind = A.kind; BAG.skin = null; GAME.carry = { kind, name: GAME_PRICE[kind][0], price: worthOf(A), mesh: rollMesh(kind), style: 'roll' }; scene.add(GAME.carry.mesh); A.gone = true; A.group.visible = false; if (kind === 'foot') toast('Nikt ci nie uwierzy, dopóki nie pokażesz tej skóry kupcowi w Suchym Potoku.'); }
  }
  const c = GAME.carry; if (c && c.style === 'roll') { const ch = COW.by.chest, q = ch.getWorldQuaternion(new Q4()); c.mesh.position.copy(ch.localToWorld(_v1.set(0.05, 0.245, 0.185))); c.mesh.quaternion.copy(q).multiply(_q1.setFromAxisAngle(AY, Math.PI / 2 + 0.10)).multiply(_q2.setFromAxisAngle(AX, 0.10)); }
  BAG.cargo.forEach((g, i) => { if (g.mesh) { g.mesh.position.copy(spineToWorld([-0.47 - i * 0.27, 1.735 - i * 0.02, 0], _v1)); HORSE.by.spine.getWorldQuaternion(g.mesh.quaternion); } });
  if (CART.on) poseCartRolls(); const s = loadText(); if (s !== BAG.txt) { BAG.txt = s; $('load').textContent = s; }
}
function poseCarry(dt, t) { // the cowboy under his load; called after the walking pose
  const B = COW.by, c = GAME.carry, f = fwd(CW.yaw), R = new V3(-f.z, 0, f.x), F = new V3(f.x, 0, f.z);
  if (BAG.skin) { // kneeling, both hands at work
    const w = smoothstep(0, 0.35, BAG.skin.t) * smoothstep(2.8, 2.45, BAG.skin.t); B.hips.position.y -= 0.42 * w; B.spine.rotation.z -= 0.45 * w; B.chest.rotation.z -= 0.25 * w; B.head.rotation.z += 0.1 * w; COW.group.updateMatrixWorld(true);
    for (const [S, s] of LR) {
      const x = s < 0 ? 0.26 : -0.28, a = B['foot' + S].getWorldPosition(new V3()), T = CW.pos.clone().addScaledVector(F, x).addScaledVector(R, 0.12 * s); T.y = CW.y + (s < 0 ? 0.09 : 0.13); ik2(B['thigh' + S], B['shin' + S], B['foot' + S], a.lerp(T, w), CW.pos.clone().addScaledVector(F, 1.2).setY(CW.y + (s < 0 ? 0.8 : -0.2))); B['foot' + S].rotation.z += (s < 0 ? 0 : -0.7) * w;
      const h = B['hand' + S].getWorldPosition(new V3()), k = Math.sin(t * 7 + s * 1.4), H = CW.pos.clone().addScaledVector(F, 0.56 + 0.07 * k).addScaledVector(R, 0.13 * s); H.y = CW.y + 0.40 + 0.04 * Math.cos(t * 7 + s); ik2(B['uarm' + S], B['farm' + S], B['hand' + S], h.lerp(H, w), B['uarm' + S].getWorldPosition(new V3()).addScaledVector(R, 0.5 * s).setY(CW.y + 0.3)); fingers(S, 0.7, 0.6, 0.6);
    }
    return;
  }
  if (!c) return;
  if (c.style === 'hand') { B.uarmL.rotation.set(-0.16, 0, 0.12); B.farmL.rotation.set(0, 0, 0.35); fingers('L', 0.88, undefined, 0.8); COW.group.updateMatrixWorld(true); return; }
  const roll = c.style === 'roll'; B.spine.rotation.z -= roll ? 0.05 : 0.15; B.chest.rotation.z -= roll ? 0.02 : 0.10; B.neck.rotation.z += roll ? 0 : 0.10; B.head.rotation.z += roll ? 0 : 0.10; if (roll) { B.spine.rotation.x -= 0.06; B.neck.rotation.x -= 0.12; } COW.group.updateMatrixWorld(true);
  if (roll) { const p = B.chest.localToWorld(new V3(0.30, 0.13, 0.20)), q = COW.group.localToWorld(new V3(0.3, 1.0, 0.6)); ik2(B.uarmR, B.farmR, B.handR, p, q); fingers('R', 0.45, undefined, 0.4); }
  else for (const [S, s] of LR) { const p = B.chest.localToWorld(new V3(0.23, -0.02, 0.17 * s)), q = COW.group.localToWorld(new V3(0.25, 0.9, 0.75 * s)); ik2(B['uarm' + S], B['farm' + S], B['hand' + S], p, q); B['hand' + S].rotation.x += 0.5 * s; fingers(S, 0.85, undefined, 0.8); }
}
const _mb = new THREE.Matrix4();
function poseCarried(A, dt, t) { // the limp animal: over the shoulders, by the hind legs, or across the horse
  if (A.carried === 'cart') { const B = A.B; for (const b in B) if (B[b].userData.rest) B[b].position.copy(B[b].userData.rest); B.root.position.set(0, 0, 0); B.root.rotation.set(0, 0, 0); for (const X of ['L', 'R']) B['ear' + X].rotation.set(0, 0, -0.25); for (let i = 1; B['tail' + i]; i++) B['tail' + i].rotation.set(0, 0, 0.2); return poseOnCart(A, t); }
  const B = A.B, S = A.S, s = A.scale, g = A.group, set = (b, x, y, z) => B[b].rotation.set(x, y, z), horse = A.carried === 'horse', yc = S.chest[1] - A.K.rc * 0.75, step = Math.sin(CW.phase * TAU * 2) * smoothstep(0.2, 2, CW.speed);
  for (const b in B) if (B[b].userData.rest) B[b].position.copy(B[b].userData.rest); B.root.position.set(0, 0, 0); B.root.rotation.set(0, 0, 0);
  for (const X of ['L', 'R']) set('ear' + X, 0, 0, -0.25); for (let i = 1; B['tail' + i]; i++) set('tail' + i, 0, 0, 0.2);
  if (horse) { // belly down behind the cantle, head and rump hanging on either side
    const i = BAG.cargo.findIndex(c => c.A === A), q = HORSE.by.spine.getWorldQuaternion(new Q4()), big = clamp(S.chest[1] * s / 0.8, 0.55, 1), sw = Math.sin(HS.phase * TAU * 2 + 1) * 0.06 * smoothstep(1, 6, Math.abs(HS.speed)), th = 0.75 * big;
    g.quaternion.copy(q).multiply(_q1.setFromAxisAngle(AY, i % 2 ? Math.PI / 2 : -Math.PI / 2)); set('hips', 0, 0, th + sw); set('spine', 0, 0, -th); set('chest', 0, 0, -th * 0.95 - sw); set('neck1', 0, 0, -0.55 + sw); set('neck2', 0, 0, -0.35); set('head', 0, 0, 0.1);
    A.legs.forEach(L => { set(L.up, 0.04 * Math.sign(L.z), 0, L.front ? 0.55 * big + sw * 2 : -0.45 * big - sw * 2); set(L.b1, 0, 0, L.front ? 0.15 : -0.1); set(L.b2, 0, 0, L.front ? -0.1 : 0.15); set(L.b3, 0, 0, -0.4); });
    anchor(spineToWorld([-0.47 - i * 0.30, 1.50 + (S.spine[1] - S.chest[1] + A.K.rc * 1.45) * s, 0], new V3()));
  } else if (A.kind === 'hare') {
    const h = COW.by.handL, f = fwd(CW.yaw), y = new V3(f.x, 0, f.z), x = new V3(f.x * 0.10 * (1 + step), -1, f.z * 0.10 * (1 + step)).normalize(), z = new V3().crossVectors(x, y).normalize(); y.crossVectors(z, x); g.quaternion.setFromRotationMatrix(_mb.makeBasis(x, y, z));
    for (const b of ['hips', 'spine', 'chest', 'neck1', 'neck2']) set(b, 0, 0, 0.06); set('head', 0, 0, 0.3); A.legs.forEach(L => { set(L.up, 0, 0, L.front ? 1.1 : -1.35); set(L.b1, 0, 0, L.front ? 0.2 : 0.65); set(L.b2, 0, 0, L.front ? -0.3 : -1.05); set(L.b3, 0, 0, 0); });
    g.position.set(0, 0, 0); g.updateMatrixWorld(true); const a = B[A.legs[0].b3].getWorldPosition(new V3()).lerp(B[A.legs[2].b3].getWorldPosition(_v2), 0.5); g.position.copy(h.localToWorld(_v1.set(0.01, -0.095, 0.02))).sub(a);
  } else { // across the back of the neck: its spine along his shoulders, legs brought forward over them
    const ch = COW.by.chest, q = ch.getWorldQuaternion(new Q4()), j = step * 0.03; g.quaternion.copy(q).multiply(_q1.setFromRotationMatrix(_mb.makeBasis(new V3(0, 0, -1), new V3(-1, 0, 0), new V3(0, 1, 0))));
    set('hips', 0, -0.34 + j, 0.10); set('spine', 0, 0.34, 0); set('chest', 0, 0.36 - j, -0.10); set('neck1', 0, 0.45 - j, -0.35); set('neck2', 0, 0.40, -0.2); set('head', 0, 0.25, 0.2);
    A.legs.forEach(L => { const a = L.z > 0 ? 0.12 : -0.06; set(L.up, a, 0, L.front ? -0.50 : 0.34); set(L.b1, 0.30, 0, L.front ? 0.25 : 0.10); set(L.b2, 1.05 + j * 3, 0, L.front ? -0.1 : 0.1); set(L.b3, 0.1, 0, -0.3); });
    anchor(ch.localToWorld(new V3(-0.10 - (S.spine[1] - yc + A.K.rc * 0.55) * s, 0.175 + A.K.rc * 0.62 * s, 0)));
  }
  function anchor(p) { g.position.set(0, 0, 0); g.updateMatrixWorld(true); const w = B.spine.getWorldPosition(new V3()); g.position.copy(p).sub(w); }
  const at = horse ? HS.pos : CW.pos; A.pos.set(at.x, 0, at.z); A.y = heightAt(at.x, at.z); g.updateMatrixWorld(true); bleed(A, dt);
}
