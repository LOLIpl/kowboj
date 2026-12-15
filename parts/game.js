
/* =====================================================================
   Input and third-person camera
   ===================================================================== */
const $ = id => document.getElementById(id), $prompt = $('prompt'), $gait = $('gait'), $gaitName = $('gaitName'), $gaitSpeed = $('gaitSpeed');
const $cross = $('cross'), $ammo = $('ammo'), $cyl = $('cyl'), $spare = $('spare'), $score = $('score'), $hit = $('hit'), $help = $('help');
const KEYS = new Set();
const INPUT = { use: false, jump: false, aim: false, fire: false, reload: false, gun: false, gait: false, mouseActive: 0 };
const key = (...k) => !VIT.ko && k.some(c => KEYS.has(c));
addEventListener('keydown', e => {
  const code = keyMap(e.code);
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (GAME.shop && !e.repeat && (code === 'KeyE' || e.code === 'Escape' || e.code === 'Tab')) { e.preventDefault(); closeShop(); return; }
  if (!GAME.started) return; // the menu is open
  if (MAP.on) { if (!e.repeat && (code === 'KeyN' || code === 'KeyE' || e.code === 'Escape' || e.code === 'Tab')) { e.preventDefault(); closeMap(); } else if (code) KEYS.add(code); return; }
  if (!e.repeat) {
    if (code === 'KeyE') INPUT.use = true;
    if (code === 'Space') INPUT.jump = true;
    if (code === 'ShiftLeft' || code === 'ShiftRight') INPUT.gait = true;
    if (e.code === 'Escape' || e.code === 'Tab') { e.preventDefault(); openMenu(); }
    if (code === 'KeyN' && !VIT.ko) { openMap(); return; }
    if (code === 'KeyG') INPUT.take = true;
    if (code === 'KeyR') INPUT.reload = true;
    if (code === 'KeyQ') INPUT.gun = true;
    if (code === 'KeyF') INPUT.fire = true;
    if (code === 'Digit1') INPUT.pick = 1; if (code === 'Digit2') INPUT.pick = 2;
    if (code === 'KeyM') { AU.muted = !AU.muted; if (AU.master) AU.master.gain.value = AU.muted ? 0 : SET.vol; }
    if (code === 'KeyK' && !VIT.ko) nextHat();
    if (code === 'KeyH') $help.style.display = $help.style.display === 'none' ? '' : 'none';
  }
  if (code) KEYS.add(code); initAudio();
});
addEventListener('keyup', e => { const c = keyMap(e.code); if (c) KEYS.delete(c); });
addEventListener('blur', () => { KEYS.clear(); INPUT.aim = INPUT.fire = false; dragging = false; });
const CAM = { yaw: 0, pitch: 0.28, zoom: 1, target: new V3(), init: false, kick: 0, kickY: 0, aim: 0, ride: 0, d: 3.3 };
let dragging = false;
const cv = renderer.domElement, locked = () => document.pointerLockElement === cv;
function grabMouse() { try { cv.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed here; dragging still works */ } }
cv.addEventListener('mousedown', e => {
  dragging = true; if (!GAME.started) return; if (MAP.on) { if (e.button === 0) markMap(); return; }
  if (!locked()) { grabMouse(); if (e.button === 0) return; }
  if (e.button === 0) INPUT.fire = true; if (e.button === 2) INPUT.aim = true;
});
addEventListener('mouseup', e => { dragging = false; if (e.button === 2) INPUT.aim = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => {
  if (!locked() && !dragging) return; if (MAP.on) { panMap(-clamp(e.movementX, -160, 160), -clamp(e.movementY, -160, 160)); return; }
  const k = lerp(1, 0.42, CAM.aim) * SET.sens, mx = clamp(e.movementX, -160, 160), my = clamp(e.movementY, -160, 160);
  CAM.yaw -= mx * 0.0024 * k; CAM.pitch = clamp(CAM.pitch + my * 0.0022 * k * (SET.invY ? -1 : 1), -0.55, 1.2); INPUT.mouseActive = 1.5;
});
cv.addEventListener('wheel', e => { if (MAP.on) { MAP.k = clamp(MAP.k * Math.exp(-e.deltaY * 0.001), 0.45, 5); e.preventDefault(); return; } CAM.zoom = clamp(CAM.zoom * Math.exp(e.deltaY * 0.001), 0.45, 2.6); e.preventDefault(); }, { passive: false });
function camRoom(o, d, max) { // how far the camera can go before a wall, trunk or bank gets in the way
  let t = max; const r = 0.22;
  COL.ray(o, d, max, c => {
    if (c.r < 0.25) return;
    const ox = o.x - c.x, oz = o.z - c.z, R = c.r + r, a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, k = ox * ox + oz * oz - R * R, q = b * b - a * k; if (q < 0 || a < 1e-9 || k < 0) return;
    const u = (-b - Math.sqrt(q)) / a; if (u > 0 && u < t && o.y + d.y * u < c.top + r) t = u;
  }, s => {
    if (s.rails) return; const ex = s.bx - s.ax, ez = s.bz - s.az, den = d.x * ez - d.z * ex; if (Math.abs(den) < 1e-9) return;
    const wx = s.ax - o.x, wz = s.az - o.z, u = (wx * ez - wz * ex) / den, v = (wx * d.z - wz * d.x) / den;
    if (u > 0 && v > -0.05 && v < 1.05 && u - r < t && o.y + d.y * u < s.top + r) t = Math.max(0.3, u - r);
  });
  for (const h of [houseRay(o, d, t + 0.25, false, inHouse(CW.pos.x, CW.pos.z, 0.35)), townRay(o, d, t + 0.25, false)]) if (h) t = Math.max(0.12, Math.min(t, h.t - 0.16));
  for (let u = 0.5; u < t; u += 0.5) if (o.y + d.y * u < heightAt(o.x + d.x * u, o.z + d.z * u) + 0.22) return Math.max(0.5, u - 0.3);
  return t;
}
function updateCamera(dt) {
  const riding = CW.mode !== 'foot', aimT = INPUT.aim && GUN.want && !GUN.reload ? 1 : 0;
  CAM.aim += (aimT - CAM.aim) * damp(9, dt); CAM.ride += ((riding ? 1 : 0) - CAM.ride) * damp(4, dt); INPUT.mouseActive = Math.max(0, INPUT.mouseActive - dt);
  if (riding && Math.abs(HS.speed) > 2 && INPUT.mouseActive <= 0 && GUN.aimW < 0.1) CAM.yaw += angDiff(HS.yaw, CAM.yaw) * damp(1.2, dt);
  CAM.kick *= Math.exp(-dt * 6.5); CAM.kickY *= Math.exp(-dt * 7);
  const yaw = CAM.yaw + CAM.kickY, pitch = clamp(CAM.pitch - CAM.kick, -0.9, 1.3), A = smoothstep(0, 1, CAM.aim);
  const want = riding ? COW.by.hips.getWorldPosition(_v3).add(_v1.set(0, 0.68, 0)) : _v3.set(CW.pos.x, COW.group.position.y + 1.58 - CW.crouch * 0.6, CW.pos.z);
  if (!CAM.init) { CAM.target.copy(want); CAM.init = true; }
  else { const kx = damp(riding ? 24 : 14, dt); CAM.target.x += (want.x - CAM.target.x) * kx; CAM.target.z += (want.z - CAM.target.z) * kx; CAM.target.y += (want.y - CAM.target.y) * damp(riding ? 16 : 12, dt); }
  const gal = smoothstep(6, 13, Math.abs(HS.speed)) * CAM.ride, f = fwd(yaw), rx = Math.sin(yaw), rz = Math.cos(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const ind = !riding && indoorsAt(CW.pos.x, CW.pos.z) ? 1 : 0; CAM.ind = (CAM.ind || 0) + (ind - (CAM.ind || 0)) * damp(3, dt);
  const dist = lerp(lerp(lerp(3.6, 2.5, CAM.ind), CART.hitched ? 6.4 : 5.2, CAM.ride) * CAM.zoom, lerp(1.45, 2.3, CAM.ride), A), sh = lerp(lerp(0.38, 0.0, CAM.ride) * Math.min(1, CAM.zoom), lerp(0.52, 0.62, CAM.ride), A);
  const o = new V3(CAM.target.x, CAM.target.y + 0.10 * A, CAM.target.z), side = new V3(rx, 0, rz); o.addScaledVector(side, Math.min(sh, camRoom(o, side, sh + 0.1)));
  const back = new V3(-f.x * cp, sp, -f.z * cp), room = camRoom(o, back, dist); CAM.d += (room - CAM.d) * damp(room < CAM.d ? 26 : 7, dt);
  camera.position.copy(o).addScaledVector(back, Math.min(CAM.d, room + 0.15));
  camera.position.y = Math.max(camera.position.y, groundAt(camera.position.x, camera.position.z, camera.position.y + 0.3) + 0.25, waterDepth(camera.position.x, camera.position.z) > 0 ? WATER.y + 0.2 : -1e9);
  const t = GAME.t, n = gal * 0.0045, c = camera.position; camera.lookAt(c.x - back.x + wob(t * 19, 1) * n, c.y - back.y + wob(t * 23, 2) * n, c.z - back.z + wob(t * 17, 3) * n);
  if (VIT.tipsy > 0) { const k = Math.min(1, VIT.tipsy / 6); camera.rotateZ(Math.sin(t * 1.15) * 0.055 * k); camera.rotateY(Math.sin(t * 0.8) * 0.03 * k); }
  const fov = lerp(55 + gal * 7, ARMS[GUN.id].fov, A); if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
}
const SUNF = { at: new V3(1e9, 0, 0), near: new V3(1e9, 0, 0), t: 0, n: 0 };
LIVE_FROM.push(a => { // everything that moves and so needs a live shadow
  a.push(COW.group, HORSE.group, ...REINS, CART.g, HOUSE.door.g, FX.shards, PLACES.wheel, PLACES.vane); for (const A of ANIMALS) a.push(A.group); for (const b of BIRDS) a.push(b.g); for (const F of FOLK.list) a.push(F.g); for (const b of BODIES) a.push(b.m); for (const s of SHELLS) a.push(s.m);
  for (const M of MOVERS) a.push(M.g); for (const P of PLATES) a.push(P.g); for (const w of WEEDS) a.push(w.m); for (const w of TOWN.wings) a.push(w.g); if (FIT.tails) a.push(FIT.tails.mesh); for (const g of [GAME.carry, ...BAG.cargo, ...BAG.rolls, ...CART.cargo]) if (g?.mesh) a.push(g.mesh);
});
function updateSun(dt) { // the live maps follow the player every frame; a baked one is drawn again when he nears its edge
  const lz = sunDir, lx = new V3().crossVectors(AY, lz).normalize(), ly = new V3().crossVectors(lz, lx), cf = fwd(CAM.yaw);
  const put = (l, ext, ahead, back) => {
    const c = new V3(CW.pos.x + cf.x * ahead, 0, CW.pos.z + cf.z * ahead); c.y = heightAt(c.x, c.z); const tx = 2 * ext / l.shadow.mapSize.x, px = c.dot(lx), py = c.dot(ly);
    c.addScaledVector(lx, Math.round(px / tx) * tx - px).addScaledVector(ly, Math.round(py / tx) * tx - py); l.target.position.copy(c); l.position.copy(c).addScaledVector(sunDir, back); l.updateMatrixWorld(); l.target.updateMatrixWorld();
  };
  put(sun, SH_EXT, 2.5, 60); put(sunWide, SH_WIDE, 30, 200); SUNF.t -= dt; _v1.set(CW.pos.x, 0, CW.pos.z);
  if (SUNF.near.distanceTo(_v1) > 7) { SUNF.near.copy(_v1); put(sunNear, SH_NEAR, 0, 150); sunNear.shadow.needsUpdate = true; SUNF.t = Math.max(SUNF.t, 0.02); SUNF.n++; return; } // never both in one frame
  _v1.y = CAM.yaw * 18; if (SUNF.t <= 0 && SUNF.at.distanceTo(_v1) > 8) { SUNF.at.copy(_v1); SUNF.t = 0.25; put(sunFar, SH_FAR, 55, 330); sunFar.shadow.needsUpdate = true; SUNF.n++; }
}

/* =====================================================================
   HUD, loop, start-up
   ===================================================================== */
let $ch = []; function drawRounds(n) { // the cylinder, or however many rounds the long gun takes
  const R = n === 1 ? 0 : n === 2 ? 9 : n > 6 ? 16.5 : 15, r = n === 1 ? 10 : n === 2 ? 7.5 : n > 6 ? 3.9 : 5.4; $cyl.innerHTML = Array.from({ length: n }, (_, i) => { const a = (n === 2 ? 0 : -Math.PI / 2) + i * TAU / n; return `<circle cx="${(Math.cos(a) * R).toFixed(2)}" cy="${(Math.sin(a) * R).toFixed(2)}" r="${r}"/>`; }).join(''); $ch = [...$cyl.children]; $('pin').style.display = n === 6 ? '' : 'none'; $('armName').textContent = ARMS[GUN.id].name;
}
let hudCache = '', gunCache = '', cylA = 0, drawnMoney = null;
function hitMark() { $hit.classList.remove('on'); void $hit.getBoundingClientRect(); $hit.classList.add('on'); }
function updateHud(dt) {
  let p = '';
  if (CW.mode === 'foot' && !GAME.carry && nearHorse()) p = Math.abs(HS.speed) < 0.6 ? `<b>${keyName('KeyE')}</b> — wsiądź na konia` + (unloadGame(false) ? ` &nbsp; <b>${keyName('KeyG')}</b> — ${unloadGame(false)}` : '') : '';
  else if (CW.mode === 'ride' && Math.abs(HS.speed) < 1.5) p = `<b>${keyName('KeyE')}</b> — zsiądź`;
  if (GUN.reload) p = 'Ładuję… ' + loaded() + '/' + ARMS[GUN.id].cap; else if (GUN.want && loaded() === 0) p = GUN.spare > 0 ? `<b>${keyName('KeyR')}</b> — przeładuj` : GUN.id === 'colt' ? 'Brak naboi. Uzupełnisz je w chacie.' : 'Brak naboi. Kupisz je u rusznikarza w Suchym Potoku.';
  const hu = CW.mode === 'foot' && !GUN.reload ? footUse(false) : ''; if (hu && hu !== ' ') { const g = CART.cargo.length && !(nearHorse() && !GAME.carry) ? cartUnload(false) : ''; p = `<b>${keyName('KeyE')}</b> — ${hu}` + (g ? ` &nbsp; <b>${keyName('KeyG')}</b> — ${g}` : ''); } if (VIT.ko) p = '';
  const g = CW.mode === 'ride' ? gaitName(HS.speed) + '|' + Math.round(Math.abs(HS.speed) * 3.6) + ' km/h' + (HS.tired ? ' · koń zmęczony' : '') + (HS.lame ? ' · koń ranny' : '') : '', s = p + '#' + g;
  if (s !== hudCache) {
    hudCache = s; $prompt.innerHTML = p; $prompt.style.display = p ? 'block' : 'none'; $gait.style.display = g ? 'block' : 'none';
    if (g) { const [n, v] = g.split('|'); $gaitName.textContent = n; $gaitSpeed.textContent = v; }
  }
  const on = GUN.want || GUN.draw > 0, k = [GUN.rounds.join(''), GUN.spare, on, GUN.score, GUN.kills, !!GUN.over, GUN.id].join();
  if (PURSE.money !== drawnMoney) { drawnMoney = PURSE.money; $('money').textContent = dollars(PURSE.money); }
  if (k !== gunCache) {
    gunCache = k; if ($ch.length !== GUN.rounds.length) drawRounds(GUN.rounds.length); $('armName').textContent = ARMS[GUN.id].name; $ammo.style.display = on ? 'flex' : 'none'; GUN.rounds.forEach((r, i) => $ch[i].setAttribute('class', r === 1 ? 'full' : ''));
    $spare.textContent = GUN.spare; $score.textContent = [GUN.score ? 'Trafienia: ' + GUN.score : '', GUN.kills ? 'Upolowane: ' + GUN.kills : ''].filter(Boolean).join(' · '); $cross.classList.toggle('over', !!GUN.over);
  }
  cylA += (-GUN.angT - cylA) * damp(16, dt); $cyl.setAttribute('transform', `rotate(${GUN.id === 'colt' ? (cylA * 57.2958).toFixed(1) : 0})`);
  $cross.style.opacity = on ? lerp(0.35, 1, GUN.aimW) : 0;
  $cross.style.setProperty('--s', (lerp(16, CW.mode === 'ride' ? 8 + Math.abs(HS.speed) * 0.6 : 5 + CW.speed * 3, GUN.aimW) + Math.abs(GUN.recoil) * 60).toFixed(1) + 'px');
}
const GAME = { carry: null, shop: false, ready: false, started: false, paused: false, t: 0, fps: 0 };
function step(dt) {
  dt = Math.max(dt, 1e-3);
  GAME.t += dt; const t = GAME.t; if (VIT.ko) { INPUT.use = INPUT.jump = INPUT.take = INPUT.fire = INPUT.aim = INPUT.reload = INPUT.gun = false; INPUT.pick = 0; }
  // a frame that would move anybody too far is taken in two or more smaller steps
  const far = Math.max(Math.abs(HS.speed), CW.speed) * dt, n = clamp(Math.ceil(Math.max(dt / 0.021, far / 0.16)), 1, 4), h = dt / n;
  updateGun(dt, t);
  for (let i = 0; i < n; i++) { updateHorseMotion(h, CW.mode === 'ride'); updateCart(h); animateHorse(t, h, CW.mode === 'ride'); HORSE.group.updateMatrixWorld(true); updateTouch(h); updateCowboy(h, t); }
  updateOutfit(dt, t); updateVitals(dt); updateReins(dt); updateWeeds(dt, t); updatePlaces(dt, t); updateHouse(dt, t); updateTown(dt, t); updateFolk(dt, t); updateShops(dt); updateQuests(dt); updateAnimals(dt, t); updateHunt(dt, t);
  updateCamera(dt); updateSun(dt); updateGrass(CW.pos.x, CW.pos.z); FXU.uTime.value = t; updateHud(dt); updateGauges(); drawMini(dt); updateAmbience(dt, t); updateSave(dt); cartSound(CART.v || 0, CART.g ? CART.g.position : CW.pos, CART.hitched && !CART.roll); updateSpeech();
}
const FPS = { n: 0, t: 0 }, $fps = $('fps'), clock = new THREE.Clock(); let perfT = -3, perfN = 0;
function frame() {
  requestAnimationFrame(frame); if (GAME.paused) return;
  const raw = clock.getDelta(), dt = Math.min(raw, 0.05);
  if (raw < 0.25) { perfT += raw; if (perfT > 0) perfN++; }
  if (SET.fps) { FPS.n++; FPS.t += raw; if (FPS.t > 0.5) { $fps.style.display = 'block'; $fps.textContent = Math.round(FPS.n / FPS.t) + ' FPS'; FPS.n = FPS.t = 0; } } else if ($fps.style.display) $fps.style.display = '';
  if (perfT > 3) { // trade resolution, then effects, for a steady frame rate
    const avg = perfT / perfN, pr = renderer.getPixelRatio(); GAME.fps = 1 / avg;
    if (avg > 1 / 40) { if (pr > 0.8) { renderer.setPixelRatio(Math.max(0.75, pr - 0.25)); resize(); } else if (POST.on && avg > 1 / 26) POST.on = false; }
    perfT = 0; perfN = 0;
  }
  if (!GAME.started && GAME.entered) { render(); return; } // paused
  if (MAP.on) { drawMap(); return; }
  GAME.entered = GAME.started; step(dt); render();
}
function teleport(x, z) { CW.pos.set(x, 0, z); CW.y = groundAt(x, z); CW.vel.set(0, 0, 0); CW.grounded = true; CAM.init = false; CW.stepped = false; for (const F of CW.feet) F.init = false; updateGrass(x, z, true); }
window.__game = { CART, SHOP, VIT_: VIT, QUEST, questUse, questTalk, acceptQuest, hitch, unhitch, cartUse, cartLoad, cartUnload, townUse, folkUse, placeCart, cartFree, heightAt, collide, TOWN, LOTS, street, townRay, roomAt, fromLot, toLot, FOLK, TRAILS, GRASS, CLUMP, TUFT, groundInfo, sodAt, LAND, GROUND, LANDTEX, VIEW, SCAT, SCOPE, desertAt, woodAt, VIT, MAP, harm, unloadGame, openMap, closeMap, drawMap, drawMini, neighSound, bisonSound, howlSound, hoofSound, shotSound, SITE, PLACES, BAG, STAINS, KIND, gameUse, footUse, showFoot, woundAt, putDown, PURSE, ARMS, RACK, selectGun, carryLong, openShop, closeShop, buy, gameWorth, sellGame, underCross, hitPlate, AU, sample, ANIMALS, HERDS, BIRDS, WILD, fell, flee, placeHerd, hitAnimal, HOUSE, MOVERS, FLOORS, fromHouse, toHouse, houseUse, groundAt, TREES, GAME, SUNF, SAVE, SET, snapGame, applyGame, saveGame, loadGame, nextHat, PURSE, BAG, CART, FIT, HATS, wearHat, updateOutfit, SPEECH, speak, gabble, gabLine, HS, CW, CAM, KEYS, INPUT, GUN, FX, BODIES, PLATES, TABLES, RANGE, WATER, COL, WEEDS, TRAIL, SUNF, POST, THREE, scene, camera, renderer, tNum, SADDLE, LEGS, step, render, teleport, heightAt, trace, horsePointWorld,
  get HORSE() { return HORSE; }, get COW() { return COW; } };

$('shopClose').addEventListener('click', closeShop);
/* pause menu: the same panel as the main menu, over the game */
function openMenu() { hush(); saveGame('auto'); window.SAVES.draw(); cartSound(0, CW.pos, false); $('start').classList.add('open'); $('play').textContent = 'Wróć do gry'; const sub = $('sub'); sub.hidden = false; sub.textContent = 'Pauza'; GAME.started = false; KEYS.clear(); INPUT.aim = INPUT.fire = false; if (locked()) document.exitPointerLock(); }
function backToGame() { if (!GAME.ready) return; $('start').classList.remove('open'); GAME.started = true; grabMouse(); }
$('play').addEventListener('click', backToGame);
// the menu (head.html) asks for these once the game runs
window.GAMEAPI = { ready: () => GAME.ready, save: saveGame, load: slot => { const ok = loadGame(slot); if (ok) { backToGame(); toast(slot === 'new' ? 'Nowa gra. Powodzenia!' : 'Gra wczytana.'); } return ok; } };
function nextHat() { const k = Object.keys(HATS), i = (k.indexOf(COW.hatId) + 1) % k.length; SET.hat = k[i]; saveSet(); wearHat(k[i]); leatherSound(); toast('Kapelusz: ' + HATS[k[i]].name.toLowerCase() + '.'); }
document.addEventListener('pointerlockchange', () => { if (locked() || !GAME.started || !GAME.ready) return; if (MAP.on) closeMap(); else if (performance.now() - (MAP.shut || -1e4) > 400) openMenu(); });
$('optVol').addEventListener('input', () => { if (AU.master && !AU.muted) AU.master.gain.value = SET.vol; });
function enterGame() { // the click that ends the loading screen also captures the mouse and unlocks the sound
  if (GAME.started || !$('loader').classList.contains('ready')) return; $('loader').classList.remove('ready'); $('loader').classList.add('done'); GAME.started = true; initAudio(); grabMouse();
}
$('loader').addEventListener('click', enterGame);
addEventListener('keydown', e => { if (e.code === 'Enter' || e.code === 'Space') enterGame(); });
async function warmUp() { // let the driver build all shaders in parallel instead of one by one on the first frame
  const inv = []; scene.traverse(o => { if (!o.visible) { inv.push(o); o.visible = true; } });
  if (POST.rt) renderer.setRenderTarget(POST.rt); try { await renderer.compileAsync(scene, camera); } catch (e) { console.warn('compile', e); }
  renderer.setRenderTarget(null); for (const o of inv) o.visible = false;
}
async function main() {
  const T0 = performance.now(), lap = n => console.log(`[game] ${n}: ${((performance.now() - T0) / 1000).toFixed(2)}s`);
  await unpackTown(); patchIndoorLight(); setupSky(); startPainter(); lap('sky'); await buildHorse(); lap('horse'); await buildCowboy(0.42, 0.72); lap('cowboy'); await buildWorld(0.72, 0.95); lap('world');
  setupLegs(); REINS.push(makeRope(18, 0.0055, 1.2), makeRope(18, 0.0055, 1.2)); setupFX(); setupPost();
  // start: horse by the hitching rail, cowboy a few steps away; a saved game moves them later
  HS.pos.set(-12.5, 0, -6.5); HS.yaw = 0.25; updateHorseMotion(0.016, false);
  const st = horsePointWorld([0.4, 0, -3.2], new V3()); CW.pos.set(st.x, 0, st.z); CW.yaw = HS.yaw - Math.PI / 2 + 0.35; CAM.yaw = CW.yaw + 0.25; CAM.pitch = 0.16;
  updateGrass(CW.pos.x, CW.pos.z, true); paintMap(); lap('map'); await buildWild(0.95, 0.985); lap('animals'); buildHaulCart(); await buildFolk(); lap('folk'); initQuests(); setupArms(); if (window.START) loadGame(window.START); for (let i = 0; i < 3; i++) step(1 / 60);
  progress(0.99, 'Dociągam popręg…'); await nextFrame();
  await warmUp(); render(); lap('ready'); progress(1, 'Gotowe');
  GAME.ready = true; if (window.START === 'new') saveGame('auto'); document.body.classList.add('ingame'); $('loader').classList.add('ready'); $('msg').textContent = 'Kliknij, aby rozpocząć';
  clock.getDelta(); frame();
}
main().catch(err => { console.error(err); fail('Nie udało się zbudować sceny: ' + (err && err.message ? err.message : err)); });
</script>
</body>
</html>
