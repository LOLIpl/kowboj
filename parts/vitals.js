/* =====================================================================
   Life and wind: health and stamina of the cowboy and the horse, what hurts them,
   how they recover, passing out and waking up by the cabin.
   CW.hp, CW.stam, HS.hp, HS.stam all run from 0 to 1.
   ===================================================================== */
const VIT = { pep: 0, tipsy: 0, cow: 99, horse: 99, dry: 0, ko: 0, puff: 0, ring: {} };            // cow, horse: seconds since the last blow; ko: seconds since he passed out
CW.hp = CW.stam = HS.hp = 1; CW.tired = false; HS.lame = false;
function harm(who, v) {
  if (VIT.ko || v <= 0) return;
  if (who === 'horse') { HS.hp = Math.max(0, HS.hp - v); VIT.horse = 0; if (HS.hp < 0.12 && !HS.lame) { HS.lame = true; toast('Koń jest ranny. Może iść tylko stępem, dopóki nie odpocznie.'); } return; }
  CW.hp = Math.max(0, CW.hp - v); VIT.cow = 0; hurt();
  if (CW.hp <= 0 && PURSE.kit > 0) { PURSE.kit--; savePurse(); CW.hp = 0.45; toast('Opatrzyłeś ranę bandażem. Zostało: ' + PURSE.kit + '.'); return; }
  if (CW.hp <= 0) { VIT.ko = 1e-3; if (GAME.carry) putDown(); BAG.skin = null; CW.vault = null; INPUT.aim = INPUT.fire = false; GUN.want = false; GUN.reload = null; thudSound(CW.pos, 0, 1); }
}
function tire(v) { CW.stam = Math.max(0, CW.stam - v); VIT.dry = 0.9; if (CW.stam < 0.02) CW.tired = true; } // a single effort: a jump, a vault
const resting = p => indoorsAt(p.x, p.z) || Math.hypot(p.x - SITE.camp.x, p.z - SITE.camp.z) < 6;
function updateVitals(dt) {
  const run = CW.mode === 'foot' && CW.grounded && CW.speed > 3.1, heavy = GAME.carry && GAME.carry.style !== 'hand', haul = heavy && CW.mode === 'foot' && CW.speed > 1.9;
  VIT.cow += dt; VIT.horse += dt; VIT.dry = Math.max(0, VIT.dry - dt);
  if (run || haul) { CW.stam = Math.max(0, CW.stam - dt / (haul ? 16 : 24) * (VIT.pep > 0 ? 0.5 : 1)); VIT.dry = 0.9; if (CW.stam < 0.02) CW.tired = true; }
  else if (VIT.dry <= 0) CW.stam = Math.min(1, CW.stam + dt / (CW.mode === 'ride' ? 10 : CW.speed > 0.4 ? 14 : 8));
  if (CW.tired && CW.stam > 0.35) CW.tired = false;
  if (!VIT.ko && VIT.cow > 7) CW.hp = Math.min(1, CW.hp + dt / (resting(CW.pos) ? 18 : 75));
  if (VIT.horse > 7) HS.hp = Math.min(1, HS.hp + dt / (Math.abs(HS.speed) < 0.5 ? 60 : 120)); if (HS.lame && HS.hp > 0.35) HS.lame = false;
  VIT.puff -= dt; if (CW.mode === 'foot' && CW.stam < 0.4 && VIT.puff < 0 && !silent()) { VIT.puff = lerp(0.75, 1.3, CW.stam / 0.4); burst({ vol: 0.045 * (1.3 - CW.stam), f: 1500, f2: 700, q: 1.1, dec: 0.34 }); } // out of breath
  if (VIT.ko) {
    VIT.ko += dt; $('fade').style.opacity = smoothstep(1.1, 2.3, VIT.ko) * (1 - smoothstep(3.4, 4.6, VIT.ko));
    if (VIT.ko > 2.9 && !VIT.moved) { VIT.moved = true; wakeUp(); } if (VIT.ko > 4.6) { VIT.ko = 0; VIT.moved = false; $('fade').style.opacity = 0; }
  }
}
function wakeUp() { // somebody carried him home; the horse stands at the rail
  unhitch(); const lost = robbed(); VIT.tipsy = 0;
  const f = fromHouse(5.6, 0.4); CW.mode = 'foot'; teleport(f[0], f[1]); CW.yaw = CAM.yaw = CABIN.yaw; CW.hp = 0.6; CW.stam = 1; CW.tired = false; CW.crouchV = 1.5;
  HS.pos.set(-12.5, 0, -6.5); HS.yaw = 0.25; HS.y = null; HS.vel.set(0, 0, 0); HS.speed = HS.vy = HS.spook = 0; HS.grounded = true; HS.hp = Math.max(HS.hp, 0.5); HS.lame = false; updateHorseMotion(1 / 60, false); for (const L of LEGS) L.down = false;
  toast('Ktoś przyniósł cię pod chatę.' + (lost ? ' Z kieszeni zniknęło ' + dollars(lost) + '.' : '') + ' Dojdź do siebie, zanim znów ruszysz.');
}
const down = () => VIT.ko > 0 && !VIT.moved;
function poseCollapse() { // knees give way, then he goes over on his face
  const B = COW.by, a = smoothstep(0, 0.5, VIT.ko), b = smoothstep(0.35, 1.1, VIT.ko) ** 2, g = COW.group, f = fwd(CW.yaw);
  for (const [S, s] of SIDES) { B['thigh' + S].rotation.set(-0.06 * s, 0, 0.75 * a * (1 - 0.8 * b)); B['shin' + S].rotation.set(0, 0, -1.55 * a * (1 - 0.8 * b)); B['foot' + S].rotation.set(0, 0, -0.8 * b); B['uarm' + S].rotation.set(0.5 * s * b, 0, 0.3 * a * (1 - b) + 2.5 * b); B['farm' + S].rotation.set(0, 0, 0.5 * a * (1 - b) + 0.9 * b); }
  B.spine.rotation.z -= 0.35 * a * (1 - b); B.head.rotation.set(0.5 * b, 0.7 * b, -0.3 * a * (1 - b));
  g.quaternion.setFromAxisAngle(AY, CW.yaw).multiply(_q1.setFromAxisAngle(AZ, -1.56 * b)); g.position.set(CW.pos.x - f.x * 0.5 * b, CW.y - 0.36 * a * (1 - b) + 0.045 * b, CW.pos.z - f.z * 0.5 * b); g.updateMatrixWorld(true);
}
/* ---------------- gauges beside the map ---------------- */
function updateGauges() {
  const gc = (a, b, k) => `rgb(${Math.round(lerp(a[0], b[0], k))},${Math.round(lerp(a[1], b[1], k))},${Math.round(lerp(a[2], b[2], k))})`;
  const set = (id, v, low, hot) => {
    const hk = Math.round(clamp(hot || 0, 0, 1) * 40), k = Math.round(v * 100) + (low ? 'L' : '') + '|' + hk;
    if (VIT.ring[id] === k) return; VIT.ring[id] = k; const e = $(id), val = e.querySelector('.val'), ic = e.querySelector('.ic');
    val.style.strokeDashoffset = (100 - v * 100).toFixed(1); e.classList.toggle('low', !!low);
    val.style.stroke = low || hk <= 0 ? '' : gc([255, 243, 218], [255, 208, 40], hk / 40);
    ic.style.fill = low || hk <= 0 ? '' : gc([255, 243, 218], [255, 212, 70], hk / 40);
    e.setAttribute('aria-label', e.dataset.n + ' ' + Math.round(v * 100) + '%');
  };
  // the faster he goes, the yellower the ring: horse white at a trot, a little yellow at a gallop, full yellow at a full gallop
  const cowHot = CW.mode === 'foot' ? smoothstep(2.5, 4.7, CW.speed) : 0, horseHot = smoothstep(5.0, 10.5, Math.abs(HS.speed));
  set('gHp', CW.hp, CW.hp < 0.3); set('gSt', CW.stam, CW.tired, cowHot); set('gHHp', HS.hp, HS.lame || HS.hp < 0.3); set('gHSt', HS.stam, HS.tired, horseHot);
  const near = CW.mode !== 'foot' || Math.hypot(CW.pos.x - HS.pos.x, CW.pos.z - HS.pos.z) < 12; if (VIT.ring.near !== near) { VIT.ring.near = near; $('horseRow').classList.toggle('off', !near); }
  const red = VIT.ko ? 0 : (1 - smoothstep(0.12, 0.42, CW.hp)) * (0.55 + 0.12 * Math.sin(GAME.t * 5)); if (Math.abs(red - (VIT.ring.red ?? -1)) > 0.01) { VIT.ring.red = red; $('weak').style.opacity = red.toFixed(2); }
}
