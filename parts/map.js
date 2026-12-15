/* =====================================================================
   Map: a sheet painted once from the real land (relief, contours, trail, pond, trees),
   the round one in the corner and the big one under its own key.
   On paper +x points right and +z points down, so north is −z.
   ===================================================================== */
const MAP = { S: 2048, R: 760, sheet: null, on: false, x: 0, z: 0, k: 1.2, wp: null, t: 0, r: 70 };
const PLACE_NAMES = [ // name, x, z, icon, side of the label: 1 right, -1 left, none = below
  ['Suchy Potok', TOWN.x, TOWN.z, 'town'], ['Chata', CABIN.x, CABIN.z, 'house', -1], ['Zagroda', CORRAL.cx, CORRAL.cz, 'pen', -1], ['Strzelnica', RANGE.x, RANGE.z, 'target', 1], ['Staw', WATER.x, WATER.z, ''],
  ['Wiatrak', SITE.mill.x, SITE.mill.z, 'mill', -1], ['Rozbity wóz', SITE.wagon.x, SITE.wagon.z, 'wagon', 1], ['Groby', SITE.graves.x, SITE.graves.z, 'cross', 1], ['Obóz', SITE.camp.x, SITE.camp.z, 'tent'],
  ['Stara kopalnia', SITE.mine.x, SITE.mine.z, 'mine'], ['Pogorzelisko', SITE.ruin.x, SITE.ruin.z, 'ruin'], ['Łuk skalny', SITE.arch.x, SITE.arch.z, 'arch'],
  ['Iglice', SITE.hoodA.x, SITE.hoodA.z, 'rock'], ['Iglice', SITE.hoodB.x, SITE.hoodB.z, 'rock'], ['Iglice', SITE.hoodC.x, SITE.hoodC.z, 'rock'], ['Czerwona Pustynia', 390, 300, ''], ['Las pod Górami', -330, -390, ''],
];
const MAP_ICON = { // drawn in a box from −1 to 1
  town: 'M-.95.8V-.2L-.6-.55-.25-.2V.8M-.25.8V-.7H.4V.8M.4.8V0L.68-.28.95 0V.8M-1 .8H1M0 .8V.35H.2V.8', house: 'M-.9 0 0-.8.9 0M-.65-.1V.75H.65V-.1M-.15.75V.2H.2V.75', pen: 'M-.8-.5V.6M0-.5V.6M.8-.5V.6M-.95-.2H.95M-.95.25H.95', target: 'M.8 0A.8.8 0 1 1-.8 0 .8.8 0 1 1 .8 0M.35 0A.35.35 0 1 1-.35 0 .35.35 0 1 1 .35 0',
  mill: 'M0-.2-.45.9M0-.2.45.9M-.28.5H.28M0-.2-.6-.75M0-.2.6-.75M0-.2-.7.2M0-.2.7.2M0-.2V-.95', wagon: 'M-.8.35H.8M-.7.35C-.7-.8.7-.8.7.35M-.2.6A.25.25 0 1 1-.7.6.25.25 0 1 1-.2.6M.7.6A.25.25 0 1 1 .2.6.25.25 0 1 1 .7.6', cross: 'M0-.9V.85M-.5-.35H.5',
  tent: 'M-.9.75 0-.75.9.75ZM0-.1-.25.75M0-.1.25.75', mine: 'M-.8.8V-.5H.8V.8M-.4.8V-.1H.4V.8', ruin: 'M-.8.8V-.2L-.5-.5-.3 0-.1-.3V.8M.2.8V-.8H.6V.8', arch: 'M-.9.8C-.9-1.1.9-1.1.9.8H.45C.45-.4-.45-.4-.45.8Z', rock: 'M-.8.8-.55-.5-.2.8M-.1.8.15-.9.45.8M.45.8.65 0 .9.8',
  horse: 'M-.55.85C-.5.2-.75 0-.35-.55L-.25-.95-.02-.62C.4-.5.55-.1.8.2L.6.5C.3.4.15.25 0 .25 0 .5.2.6.2.85Z',
};
const toSheet = v => (v / MAP.R + 1) / 2 * MAP.S;
function paintMap() {
  const S = MAP.S, N = 400, H = new Float32Array((N + 2) * (N + 2)), step = 2 * MAP.R / N, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'), im = c.createImageData(S, S), D = im.data;
  const G = new Float32Array((N + 2) * (N + 2)), DS = new Float32Array((N + 2) * (N + 2)), WD = new Float32Array((N + 2) * (N + 2)), cc = new THREE.Color();
  for (let j = 0; j < N + 2; j++) for (let i = 0; i < N + 2; i++) { const x = -MAP.R + i * step, z = -MAP.R + j * step; H[j * (N + 2) + i] = heightAt(x, z); groundInfo(x, z, 1, cc); G[j * (N + 2) + i] = gi.g * (1 - gi.tr); DS[j * (N + 2) + i] = gi.des; WD[j * (N + 2) + i] = gi.wood; }
  const at = (A, u, v) => { const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * (N + 2) + i; return (A[k] * (1 - a) + A[k + 1] * a) * (1 - b) + (A[k + N + 2] * (1 - a) + A[k + N + 3] * a) * b; }, q = N / S; let row = new Float32Array(S + 1);
  for (let x = 0; x <= S; x++) row[x] = at(H, x * q, 0);
  for (let y = 0; y < S; y++) { // light from the north-west, a brown line every three metres of height
    const next = new Float32Array(S + 1); for (let x = 0; x <= S; x++) next[x] = at(H, x * q, (y + 1) * q);
    for (let x = 0; x < S; x++) {
      const h = row[x], dx = row[x + 1] - h, dy = next[x] - h, sh = clamp((dx + dy) * -2.6, -1, 1), g = at(G, x * q, y * q), b = Math.floor(h / 3), line = b !== Math.floor(row[x + 1] / 3) || b !== Math.floor(next[x] / 3), grain = (Math.random() - 0.5) * 9, k = 1 + 0.17 * sh - (line ? 0.17 : 0), o = (y * S + x) * 4;
      const de = at(DS, x * q, y * q), wo = at(WD, x * q, y * q); D[o] = (216 - 26 * g * (1 - de) + 2 * de - 40 * wo) * k + grain; D[o + 1] = (190 - 25 * g * (1 - de) - 32 * de - 17 * wo) * k + grain; D[o + 2] = (147 - 27 * g * (1 - de) - 32 * de - 34 * wo) * k + grain; D[o + 3] = 255; // sand red, forest green
    } row = next;
  }
  c.putImageData(im, 0, 0);
  c.fillStyle = '#7e97a0'; c.strokeStyle = '#4c5a5c'; c.lineWidth = 1.6; c.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU, R = WATER.R * (1 + 0.14 * Math.sin(a * 2 + 1) + 0.07 * Math.sin(a * 5)); c.lineTo(toSheet(WATER.x + Math.cos(a) * R), toSheet(WATER.z + Math.sin(a) * R)); } c.closePath(); c.fill(); c.stroke();
  const path = () => { c.beginPath(); for (const T of TRAILS) T.p.forEach(([x, z], i) => i ? c.lineTo(toSheet(x), toSheet(z)) : c.moveTo(toSheet(x), toSheet(z))); }; c.lineJoin = c.lineCap = 'round'; path(); c.strokeStyle = '#6b4f31'; c.lineWidth = 6.5; c.stroke(); path(); c.strokeStyle = '#dcc390'; c.lineWidth = 4; c.stroke();
  for (const K of TREES.kinds) { c.fillStyle = K.leafy ? 'rgba(92,96,52,.55)' : 'rgba(58,72,48,.6)'; c.beginPath(); for (const t of K.list) { const x = toSheet(t.x), z = toSheet(t.z), r = 1.3 + t.s * 1.1; c.moveTo(x + r, z); c.arc(x, z, r, 0, TAU); } c.fill(); }
  MAP.sheet = cv;
}
function mapIcon(c, name, x, y, s, col = '#2c1c10', fill) { if (!name) return; const p = MAP_ICON[name]; c.save(); c.translate(x, y); c.scale(s, s); c.lineWidth = 2.1 / s; c.lineCap = c.lineJoin = 'round'; const P = new Path2D(p); if (fill) { c.fillStyle = fill; c.fill(P); } c.strokeStyle = col; c.stroke(P); c.restore(); }
function mapArrow(c, x, y, a, s) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(s, 0); c.lineTo(-s * 0.75, s * 0.68); c.lineTo(-s * 0.35, 0); c.lineTo(-s * 0.75, -s * 0.68); c.closePath(); c.fillStyle = '#fff3da'; c.strokeStyle = '#2c1c10'; c.lineWidth = 1.8; c.fill(); c.stroke(); c.restore(); }
function mapPin(c, x, y, s) { c.save(); c.translate(x, y); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-s * 1.2, -s * 1.3, -s * 0.8, -s * 2.3, 0, -s * 2.3); c.bezierCurveTo(s * 0.8, -s * 2.3, s * 1.2, -s * 1.3, 0, 0); c.fillStyle = '#b3261e'; c.strokeStyle = '#fff3da'; c.lineWidth = 1.6; c.fill(); c.stroke(); c.restore(); }
/* ---------------- the round one: turns with the view ---------------- */
function drawMini(dt) {
  if (!MAP.sheet) return; MAP.t -= dt; if (MAP.t > 0) return; MAP.t = 1 / 30;
  const e = $('mini'), d = Math.min(2, window.devicePixelRatio || 1), W = e.clientWidth; if (!W) return; if (e.width !== Math.round(W * d)) e.width = e.height = Math.round(W * d);
  MAP.r += ((CW.mode === 'ride' ? 85 + Math.abs(HS.speed) * 5 : 62) - MAP.r) * 0.06;
  const c = e.getContext('2d'), h = W / 2, k = h / MAP.r, P = CW.pos, a = CAM.yaw - Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), px = MAP.S / (2 * MAP.R);
  c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, W); c.save(); c.beginPath(); c.arc(h, h, h - 2, 0, TAU); c.clip(); c.fillStyle = '#cdb88d'; c.fillRect(0, 0, W, W);
  c.save(); c.translate(h, h); c.rotate(a); c.scale(k / px, k / px); c.drawImage(MAP.sheet, -toSheet(P.x), -toSheet(P.z)); c.restore();
  const put = (x, z, rim) => { const dx = (x - P.x) * k, dz = (z - P.z) * k; let u = dx * ca - dz * sa, v = dx * sa + dz * ca; const l = Math.hypot(u, v), m = h - 12; if (l > m) { if (!rim) return null; u *= m / l; v *= m / l; } return [h + u, h + v]; };
  for (const [, x, z, ic] of PLACE_NAMES) { const q = put(x, z, ic === 'house'); if (q) mapIcon(c, ic, q[0], q[1], 7); }
  if (CW.mode === 'foot') { const q = put(HS.pos.x, HS.pos.z, true); mapIcon(c, 'horse', q[0], q[1], 8, '#fff3da', '#4a2a14'); }
  if (MAP.wp) { const q = put(MAP.wp.x, MAP.wp.z, true); mapPin(c, q[0], q[1] + 4, 6); }
  const sh = c.createRadialGradient(h, h, h * 0.62, h, h, h); sh.addColorStop(0, 'rgba(30,18,8,0)'); sh.addColorStop(1, 'rgba(30,18,8,.6)'); c.fillStyle = sh; c.fillRect(0, 0, W, W); c.restore();
  mapArrow(c, h, h, -CW.yaw + a, 8.5); const nx = h + Math.sin(a) * (h - 9), ny = h - Math.cos(a) * (h - 9); c.font = '700 12px Rockwell, Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = 'rgba(30,18,8,.85)'; c.strokeText('N', nx, ny); c.fillStyle = '#fff3da'; c.fillText('N', nx, ny);
  if (MAP.wp) { const l = Math.hypot(MAP.wp.x - P.x, MAP.wp.z - P.z); if (l < 8) { MAP.wp = null; toast('Jesteś u celu.'); } $('wpDist').textContent = l < 8 ? '' : 'Cel: ' + (l < 1000 ? Math.round(l / 5) * 5 + ' m' : (l / 1000).toFixed(1).replace('.', ',') + ' km'); } else if ($('wpDist').textContent) $('wpDist').textContent = '';
}
/* ---------------- the big one: the game waits while it is open ---------------- */
function openMap() { MAP.on = true; document.body.classList.add('overlayopen'); touchCancel(); MAP.x = CW.pos.x; MAP.z = CW.pos.z; KEYS.clear(); INPUT.aim = INPUT.fire = false; $('map').hidden = false; drawMap(); }
function closeMap() { MAP.on = false; document.body.classList.remove('overlayopen'); MAP.shut = performance.now(); $('map').hidden = true; KEYS.clear(); }
function panMap(dx, dy) { const l = MAP.R * 0.97; MAP.x = clamp(MAP.x - dx / MAP.k, -l, l); MAP.z = clamp(MAP.z - dy / MAP.k, -l, l); }
function markMap() { const w = MAP.wp; MAP.wp = w && Math.hypot(w.x - MAP.x, w.z - MAP.z) < 14 / MAP.k ? null : { x: MAP.x, z: MAP.z }; }
function markMapAt(clientX, clientY) { // touch: the waypoint goes where the finger tapped
  const r = $('mapCv').getBoundingClientRect(); if (!r.width || !r.height) return;
  const x = clamp(MAP.x + (clientX - r.left - r.width / 2) / MAP.k, -MAP.R * 0.97, MAP.R * 0.97), z = clamp(MAP.z + (clientY - r.top - r.height / 2) / MAP.k, -MAP.R * 0.97, MAP.R * 0.97), w = MAP.wp;
  MAP.wp = w && Math.hypot(w.x - x, w.z - z) < 14 / MAP.k ? null : { x, z };
}
function drawMap() {
  if (!MAP.sheet) return; const e = $('mapCv'), d = Math.min(2, window.devicePixelRatio || 1), W = e.clientWidth, H = e.clientHeight; if (!W) return; if (e.width !== Math.round(W * d) || e.height !== Math.round(H * d)) { e.width = Math.round(W * d); e.height = Math.round(H * d); }
  { const r = 520 / 60 / MAP.k, u = (key('KeyD', 'ArrowRight') ? 1 : 0) - (key('KeyA', 'ArrowLeft') ? 1 : 0), v = (key('KeyS', 'ArrowDown') ? 1 : 0) - (key('KeyW', 'ArrowUp') ? 1 : 0); if (u || v) panMap(-u * r * MAP.k, -v * r * MAP.k); }
  const c = e.getContext('2d'), k = MAP.k, px = MAP.S / (2 * MAP.R), X = x => W / 2 + (x - MAP.x) * k, Y = z => H / 2 + (z - MAP.z) * k; c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = '#b59d70'; c.fillRect(0, 0, W, H); c.imageSmoothingQuality = 'high'; c.drawImage(MAP.sheet, X(-MAP.R), Y(-MAP.R), MAP.S / px * k, MAP.S / px * k);
  const s = clamp(9 + k * 2, 10, 15); c.textAlign = 'center'; c.textBaseline = 'top'; c.font = `700 ${Math.round(s + 3)}px Rockwell, "Bookman Old Style", Georgia, serif`;
  for (const [n, x, z, ic, side] of PLACE_NAMES) { mapIcon(c, ic, X(x), Y(z), s); c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = 'rgba(226,206,164,.85)'; c.textAlign = side ? side > 0 ? 'left' : 'right' : 'center'; const y = Y(z) + (side ? -s * 0.6 : ic ? s + 3 : -s * 0.6), u = X(x) + (side || 0) * (s + 6); c.strokeText(n, u, y); c.fillStyle = '#2c1c10'; c.fillText(n, u, y); } c.textAlign = 'center';
  if (CW.mode === 'foot') mapIcon(c, 'horse', X(HS.pos.x), Y(HS.pos.z), 12, '#fff3da', '#4a2a14'); if (MAP.wp) mapPin(c, X(MAP.wp.x), Y(MAP.wp.z), 9); mapArrow(c, X(CW.pos.x), Y(CW.pos.z), -CW.yaw, 13);
  c.strokeStyle = '#2c1c10'; c.lineWidth = 1.6; c.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(W / 2 + a * 5, H / 2 + b * 5); c.lineTo(W / 2 + a * 16, H / 2 + b * 16); } c.stroke();
  const m = [25, 50, 100, 200, 500].find(v => v * k > 90) || 500, bx = W - 40 - m * k, by = H - 34; c.lineWidth = 2; c.beginPath(); c.moveTo(bx, by - 6); c.lineTo(bx, by); c.lineTo(bx + m * k, by); c.lineTo(bx + m * k, by - 6); c.stroke(); c.font = '700 14px Rockwell, Georgia, serif'; c.textBaseline = 'bottom'; c.fillStyle = '#2c1c10'; c.fillText(m + ' m', bx + m * k / 2, by - 6);
  mapArrow(c, W - 44, 58, -Math.PI / 2, 14); c.fillStyle = '#2c1c10'; c.font = '700 18px Rockwell, Georgia, serif'; c.fillText('N', W - 44, 38);
}
