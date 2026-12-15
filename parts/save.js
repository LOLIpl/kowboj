/* =====================================================================
   New game, saving and loading. A save is one JSON text in localStorage, 'kowboj-zapis-' + slot;
   slot 'auto' is written by the game itself, 1-3 by the player. The lists in the menu are in head.html (window.SAVES).
   ===================================================================== */
const SAVE = { t: 0, auto: 60, at: 0 };
const r2 = v => Math.round(v * 100) / 100;
function whereAmI() { let n = '', b = 1e9; for (const [name, x, z] of PLACE_NAMES) { const d = Math.hypot(x - CW.pos.x, z - CW.pos.z); if (d < b) { b = d; n = name; } } return b < 25 ? n : b < 160 ? 'koło: ' + n : desertAt(CW.pos.x, CW.pos.z) > 0.5 ? 'pustynia' : woodAt(CW.pos.x, CW.pos.z) > 0.5 ? 'las' : 'preria'; }
const packGame = g => g && { kind: g.kind, name: g.name, price: g.price, style: g.style, roll: !!g.mesh, buck: !!g.A?.buck, scale: g.A?.scale };
function snapGame() {
  const ride = CW.mode === 'ride' || CW.mode === 'mount' && !CW.mv?.go; PURSE.kills = GUN.kills;
  return {
    v: 1, when: Date.now(), where: whereAmI(), t: Math.round(SAVE.t), score: GUN.score, purse: JSON.parse(JSON.stringify(PURSE)), hat: COW.hatId, cloth: Object.fromEntries(CLOTH_PARTS.map(p => [p, clothWorn(p)])), rounds: Object.fromEntries(Object.entries(GUN.arms).map(([k, a]) => [k, [...a.rounds]])),
    cow: { x: r2(CW.pos.x), z: r2(CW.pos.z), y: r2(CW.y), yaw: r2(CW.yaw), hp: CW.hp, stam: CW.stam, ride }, horse: { x: r2(HS.pos.x), z: r2(HS.pos.z), yaw: r2(HS.yaw), hp: HS.hp, stam: HS.stam, lame: HS.lame }, cam: [r2(CAM.yaw), r2(CAM.pitch), r2(CAM.zoom)],
    cart: { x: r2(CART.x), z: r2(CART.z), yaw: r2(CART.yaw), on: CART.hitched && !CART.roll }, wp: MAP.wp && { x: MAP.wp.x, z: MAP.wp.z }, pep: VIT.pep,
    carry: packGame(GAME.carry), bag: BAG.list.map(packGame), cargo: BAG.cargo.map(packGame), load: CART.cargo.map(packGame), rolls: BAG.rolls.map(g => ({ ...packGame(g), x: r2(g.mesh.position.x), z: r2(g.mesh.position.z), yaw: g.mesh.rotation.y })), quests: questSave(),
  };
}
function saveGame(slot) { if (!GAME.ready || VIT.ko) return false; try { localStorage.setItem('kowboj-zapis-' + slot, JSON.stringify(snapGame())); SAVE.auto = 60; return true; } catch { return false; } }
function freshGame() { return { v: 1, t: 0, score: 0, purse: null, rounds: {}, cow: null, horse: { x: -12.5, z: -6.5, yaw: 0.25, hp: 1, stam: 1 }, cart: null, bag: [], cargo: [], load: [], rolls: [] }; }

/* ---------------- putting the world back ---------------- */
const num = (v, d, a = -1e9, b = 1e9) => Number.isFinite(v) ? clamp(v, a, b) : d;
function unpackGame(g, how) { // an animal of the same kind is taken off the range to be the one he had shot
  if (!g || !Object.hasOwn(GAME_PRICE, g.kind)) return null; const o = { kind: g.kind, name: String(g.name || GAME_PRICE[g.kind][0]), price: num(g.price, 1, 0, 2000), style: g.style };
  if (how === 'bag') return o; const free = ANIMALS.filter(A => A.kind === g.kind && !A.carried && !g.roll); free.sort((a, b) => (a.buck !== !!g.buck) - (b.buck !== !!g.buck) || Math.abs(a.scale - (g.scale || 1)) - Math.abs(b.scale - (g.scale || 1))); const A = free[0];
  if (!A) { o.mesh = rollMesh(HIDES[g.kind] ? g.kind : 'bison'); o.style = 'roll'; scene.add(o.mesh); return o; }
  revive(A, CW.pos.x, CW.pos.z); A.state = 'dead'; A.hp = 0; A.roll = 1.45; A.die = 5; A.side = 1; A.hits = 1; A.pool = { done: true }; A.carried = how; o.A = A; return o;
}
function applyGame(s) {
  if (!s || s.v !== 1) return false; if (MAP.on) closeMap(); if (QBOARD.on) closeQuestBoard(); hush(); const fresh = !s.cow, C = s.cow || {}, H = s.horse || {};
  // everything he holds is let go of
  for (const g of [GAME.carry, ...BAG.cargo, ...CART.cargo, ...BAG.rolls]) if (g) { if (g.A) { g.A.carried = null; g.A.gone = true; g.A.group.visible = false; } g.mesh?.removeFromParent(); }
  GAME.carry = null; BAG.list = []; BAG.cargo = []; BAG.rolls = []; CART.cargo = []; BAG.skin = null; CW.vault = null; CW.mv = null; CW.hand.on = 0; INPUT.aim = INPUT.fire = INPUT.use = INPUT.jump = false; GUN.reload = null; holsterNow(); GUN.id = 'colt'; COW.gun = COW.guns.colt;
  VIT.ko = VIT.tipsy = 0; VIT.moved = false; VIT.cow = VIT.horse = 99; VIT.pep = num(s.pep, 0, 0, 180); $('fade').style.opacity = 0; folkReviveAll();
  // money, guns, hat, clothes
  for (const k in PURSE) delete PURSE[k]; Object.assign(PURSE, cleanPurse(s.purse)); GUN.kills = WILD.kills = PURSE.kills = num(PURSE.kills, 0, 0); GUN.score = num(s.score, 0, 0); for (const id in ARMS) { const r = s.rounds?.[id]; if (GUN.arms[id] || r) GUN.arms[id] = { rounds: Array.isArray(r) && r.length === ARMS[id].cap ? r.map(v => +v || 0) : Array(ARMS[id].cap).fill(1) }; } if (PURSE.long) longGun(PURSE.long); placeGuns(); savePurse();
  if (s.hat && Object.hasOwn(HATS, s.hat) && hatOwned(s.hat)) { SET.hat = s.hat; saveSet(); wearHat(s.hat); } else { SET.hat = 'kowbojski'; saveSet(); wearHat('kowbojski'); }
  SET.cloth = {}; if (s.cloth && typeof s.cloth === 'object') for (const p of CLOTH_PARTS) { const id = s.cloth[p]; if (Object.hasOwn(OUTFIT[p], id) && clothOwned(p, id)) SET.cloth[p] = id; } saveSet(); applyCloth();
  // the horse, the cart behind it, the man
  HS.pos.set(num(H.x, -12.5, -900, 900), 0, num(H.z, -6.5, -900, 900)); HS.yaw = num(H.yaw, 0.25); HS.y = null; HS.vel.set(0, 0, 0); HS.speed = HS.vy = HS.spook = HS.gear = HS.hold = HS.rev = HS.refuse = 0; HS.grounded = true; HS.hp = num(H.hp, 1, 0.05, 1); HS.stam = num(H.stam, 1, 0, 1); HS.lame = !!H.lame; HS.tired = false;
  if (CART.on) { CART.hitched = false; CART.roll = null; CART.v = 0; const c = s.cart; if (c) { CART.x = num(c.x, CART.home.x, -900, 900); CART.z = num(c.z, CART.home.z, -900, 900); CART.yaw = num(c.yaw, 0); CART.hitched = !!c.on; } else { CART.x = CART.home.x; CART.z = CART.home.z; CART.yaw = CART.home.yaw; } CART.tack.visible = CART.hitched; }
  updateHorseMotion(1 / 60, false); for (const L of LEGS) L.down = false; if (CART.on) placeCart(1, 0);
  const st = horsePointWorld([0.4, 0, -3.2], new V3()); CW.mode = C.ride ? 'ride' : 'foot'; teleport(num(C.x, st.x, -900, 900), num(C.z, st.z, -900, 900)); if (Number.isFinite(C.y)) CW.y = groundAt(CW.pos.x, CW.pos.z, C.y + 0.3); CW.yaw = num(C.yaw, HS.yaw - Math.PI / 2 + 0.35); CW.yawV = CW.speed = CW.vy = CW.crouch = CW.crouchV = 0; CW.hp = num(C.hp, 1, 0.05, 1); CW.stam = num(C.stam, 1, 0, 1); CW.tired = false;
  CAM.yaw = num(s.cam?.[0], CW.yaw + 0.25); CAM.pitch = num(s.cam?.[1], 0.16, -0.55, 1.2); CAM.zoom = num(s.cam?.[2], 1, 0.45, 2.6); CAM.kick = CAM.kickY = CAM.aim = 0; CAM.init = false; MAP.wp = s.wp && Number.isFinite(s.wp.x) && Number.isFinite(s.wp.z) ? { x: s.wp.x, z: s.wp.z } : null; SUNF.at.x = SUNF.near.x = 1e9; SAVE.t = num(s.t, 0, 0); SAVE.auto = 60;
  // the game, and a fresh range around him
  for (const g of HERDS) if (!g.rare) placeHerd(g, 60, 190, false) || placeHerd(g, 60, 320, false); const list = (L, how, max) => (Array.isArray(L) ? L : []).slice(0, max).map(g => unpackGame(g, how)).filter(Boolean);
  BAG.list = list(s.bag, 'bag', 99); BAG.cargo = list(s.cargo, 'horse', 2); if (CART.on) CART.cargo = list(s.load, 'cart', CART.max); GAME.carry = C.ride ? null : unpackGame(s.carry, 'cow');
  for (const r of (Array.isArray(s.rolls) ? s.rolls : []).slice(0, 20)) if (Number.isFinite(r.x) && Number.isFinite(r.z) && HIDES[r.kind]) { const g = unpackGame({ ...r, roll: true }, 'cow'); g.mesh.position.set(r.x, groundAt(r.x, r.z) + 0.13, r.z); g.mesh.rotation.set(0, num(r.yaw, 0), 0); BAG.rolls.push(g); }
  questLoad(s.quests);
  void fresh; return true;
}
function loadGame(slot) { const ok = applyGame(slot === 'new' ? freshGame() : window.SAVES.read(slot)); if (ok && GAME.ready) { for (let i = 0; i < 3; i++) step(1 / 60); if (slot === 'new') { PURSE.kills = 0; saveGame('auto'); } } return ok; }
function updateSave(dt) { SAVE.t += dt; SAVE.auto -= dt; if (SAVE.auto <= 0) { SAVE.auto = 60; saveGame('auto'); } }
for (const n of ['pagehide', 'visibilitychange']) addEventListener(n, () => { if (GAME.ready && GAME.entered && !window.__noSave && document.visibilityState === 'hidden') saveGame('auto'); });
