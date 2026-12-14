
/* =====================================================================
   Sound (WebAudio): hooves, boots and spurs, wind, the revolver with its echo
   off the hills, hits. Recordings from assets/sounds are used where there are
   any; everything also exists as synthesis, which takes over when they are missing.
   ===================================================================== */
const AU = { ctx: null, master: null, noise: null, wind: null, rev: null, muted: false, bird: 6, smp: {} };
const SOUND_FILES = /*%%SOUNDS%%*/{};                // { group: [base64, ...] }, filled in by tools/assemble.mjs
function measure(buf) { // level the takes and skip the silence in front, so a click is heard when the trigger moves
  const d = buf.getChannelData(0); let m = 0, i = 0; for (let k = 0; k < d.length; k++) m = Math.max(m, Math.abs(d[k])); while (i < d.length && Math.abs(d[i]) < m * 0.06) i++;
  buf.lev = Math.min(3, 0.9 / Math.max(m, 0.01)); buf.on = Math.max(0, i / buf.sampleRate - 0.004);
}
/* long field recordings are cut up here: raw file -> [group, from, length] in seconds */
const hoofs = (g, l) => l.map(t => [g, t - 0.010, 0.15]);
const CUTS = {
  rawGun: [['shot', 0.158, 0.40], ['shotBig', 4.554, 0.50]], rawWhinny: [['whinny', 0.02, 1.80]], rawBison: [['bison', 0.10, 2.25], ['bison', 2.82, 0.75]],
  rawGallop: [...hoofs('hoofGrass', [4.986, 5.774, 5.981, 6.448, 7.376, 8.925]), ...hoofs('hoofRoad', [6.862, 7.555, 7.648, 9.202, 9.296, 9.977])],
};
function cutTake(buf, from, len) { // one mono piece with soft ends
  const sr = buf.sampleRate, a = Math.max(0, Math.round(from * sr)), n = Math.min(Math.round(len * sr), buf.length - a), out = AU.ctx.createBuffer(1, n, sr), o = out.getChannelData(0), C = buf.numberOfChannels, up = sr * 0.002, dn = n * 0.35;
  for (let c = 0; c < C; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) o[i] += d[a + i] / C; } for (let i = 0; i < n; i++) o[i] *= Math.min(1, i / up) * smoothstep(0, 1, Math.min(1, (n - i) / dn)); return out;
}
function addTake(group, buf) { measure(buf); (AU.smp[group] || (AU.smp[group] = [])).push(buf); }
function loadSamples() {
  for (const [group, list] of Object.entries(SOUND_FILES)) list.forEach(async (b64, i) => {
    try { const raw = atob(b64), u = new Uint8Array(raw.length); for (let k = 0; k < u.length; k++) u[k] = raw.charCodeAt(k); const buf = await AU.ctx.decodeAudioData(u.buffer); if (CUTS[group]) for (const [g, from, len] of CUTS[group]) addTake(g, cutTake(buf, from, len)); else addTake(group, buf); }
    catch (e) { console.warn('sound', group, i, e.message); }
  });
}
/* play a random take of a recording, never the same one twice running; false when there is none and the caller should synthesise */
function sample(group, { vol, pan = 0, at = 0, rate = 1, rev = 0, lp = 0 }) {
  const L = AU.smp[group]; if (!L || !L.length) return false; const ctx = AU.ctx, t = ctx.currentTime + at; let i = Math.floor(Math.random() * L.length); if (i === L.last && L.length > 1) i = (i + 1) % L.length; L.last = i;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = L[i]; s.playbackRate.value = rate * (0.95 + Math.random() * 0.10); g.gain.value = vol * L[i].lev; let n = s; if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; n = s.connect(f); }
  n.connect(g).connect(panner(pan)); if (rev) toEcho(g, rev); s.start(t, L[i].on); AU.played = (AU.played || 0) + 1; (AU.log || (AU.log = {}))[group] = (AU.log[group] || 0) + 1; return true;
}
function initAudio() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const ctx = new AC(); AU.ctx = ctx;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.18; comp.connect(ctx.destination);
  AU.master = ctx.createGain(); AU.master.gain.value = AU.muted ? 0 : SET.vol; AU.master.connect(comp);
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
  let b0 = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b0 = 0.97 * b0 + 0.03 * w; d[i] = w * 0.6 + b0 * 3; }
  AU.noise = buf;
  { // open country: hardly any room, then a few late slaps and a long dull tail
    const n = ctx.sampleRate * 3.4 | 0, ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const q = ir.getChannelData(c), slaps = [[0.31 + c * 0.03, 0.9], [0.62 - c * 0.04, 0.55], [1.05 + c * 0.05, 0.4], [1.55, 0.2]]; let l = 0;
      for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate, k = lerp(0.55, 0.05, Math.min(1, t / 1.6)); l += (Math.random() * 2 - 1 - l) * k; let e = 0.35 * Math.exp(-t * 2.1) * smoothstep(0.03, 0.25, t); for (const [a, g] of slaps) if (t > a) e += g * Math.exp(-(t - a) * 14); q[i] = l * e; }
    }
    AU.rev = ctx.createConvolver(); AU.rev.buffer = ir; const g = ctx.createGain(); g.gain.value = 0.9; AU.rev.connect(g).connect(AU.master);
  }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
  const g = ctx.createGain(); g.gain.value = 0.0;
  src.connect(lp).connect(g).connect(AU.master); src.start();
  AU.wind = { g, lp }; loadSamples();
}
const silent = () => !AU.ctx || AU.muted;
function audioPan(pos) {
  const dx = pos.x - camera.position.x, dz = pos.z - camera.position.z, d = Math.hypot(dx, dz) || 1;
  return { pan: clamp((dx * Math.sin(CAM.yaw) + dz * Math.cos(CAM.yaw)) / d, -1, 1) * 0.7, att: 1 / (1 + d * 0.12), at: d / 340 };
}
function panner(pan) { const ctx = AU.ctx; if (!ctx.createStereoPanner) return AU.master; const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(AU.master); return p; }
function toEcho(g, k) { const r = AU.ctx.createGain(); r.gain.value = k; g.connect(r).connect(AU.rev); }
function burst({ vol, pan = 0, f, f2, q = 0.8, dec, type = 'bandpass', thud = 0, tf = 90, at = 0, rev = 0 }) {
  const ctx = AU.ctx, t = ctx.currentTime + at, out = panner(pan);
  const src = ctx.createBufferSource(); src.buffer = AU.noise;
  const bf = ctx.createBiquadFilter(); bf.type = type; bf.frequency.setValueAtTime(f, t); if (f2) bf.frequency.exponentialRampToValueAtTime(f2, t + dec); bf.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
  src.connect(bf).connect(g).connect(out); if (rev) toEcho(g, rev);
  src.start(t, Math.random() * 1.2, dec + 0.05);
  if (thud > 0) {
    const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.setValueAtTime(tf, t); o.frequency.exponentialRampToValueAtTime(tf * 0.5, t + 0.1);
    og.gain.setValueAtTime(thud, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(og).connect(out); o.start(t); o.stop(t + 0.15);
  }
}
function ring(list, { vol, pan = 0, at = 0, rev = 0 }) { // struck metal or glass: inharmonic partials [freq, level, decay]
  const ctx = AU.ctx, t = ctx.currentTime + at, out = panner(pan), k = 0.97 + Math.random() * 0.06;
  for (const [f, a, d] of list) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * k;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * a, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(out); if (rev) toEcho(g, rev); o.start(t); o.stop(t + d + 0.02);
  }
}
function hoofSound(pos, v, k = 1) {
  if (silent()) return; const { pan, att: a0 } = audioPan(pos), att = a0 * k, hard = trailDist(pos.x, pos.z) < 1.6;
  const gait = smoothstep(2, 10, v); if (sample(hard ? 'hoofRoad' : 'hoofGrass', { vol: (0.17 + 0.20 * gait) * att, pan, rate: 0.88 + 0.10 * gait, lp: hard ? 6500 : 3600 })) { burst({ vol: 0.05 * att, pan, f: 300, q: 1, dec: 0.08, thud: 0.22 * att, tf: 72 + Math.random() * 18 }); return; }
  sample('soft', { vol: (0.12 + 0.10 * gait) * att, pan, rate: hard ? 0.95 : 0.75, lp: hard ? 2600 : 1300 });
  burst({ vol: (0.18 + 0.12 * smoothstep(2, 10, v)) * att, pan, f: hard ? 520 + Math.random() * 120 : 330 + Math.random() * 90, q: 1.1, dec: 0.11, thud: 0.35 * att, tf: 80 + Math.random() * 20 });
}
function stepSound(pos, v) {
  if (silent()) return; const { pan, att } = audioPan(pos), k = v > 3 ? 1.5 : 1;
  const wood = groundAt(pos.x, pos.z, CW.y + 0.2) > heightAt(pos.x, pos.z) + 0.03, road = !wood && trailDist(pos.x, pos.z) < 1.6;
  if (!sample(wood ? 'stepWood' : road ? 'stepRoad' : 'stepGrass', { vol: (wood ? 0.22 : 0.27) * att * k, pan, lp: road ? 3800 : 0 })) {
    burst({ vol: 0.09 * att * k, pan, f: 1100, f2: 380, q: 0.7, dec: 0.10, type: 'lowpass', thud: 0.05 * k * att, tf: 105 });
    burst({ vol: 0.022 * att * k, pan, f: 3600, q: 0.6, dec: 0.13, at: 0.03 });
  }
  ring([[3150, 1, 0.28], [4720, 0.8, 0.36], [6230, 0.35, 0.2]], { vol: 0.010 * att, pan, at: 0.02 });   // spur
}
function snortSound(p, k = 1) { // k lowers the voice: a bison is a deeper animal
  if (silent() || !HORSE) return; const { pan, att } = audioPan(p || HORSE.group.position);
  burst({ vol: 0.25 * att, pan, f: 1400 * k, f2: 500 * k, q: 2, dec: 0.7 }); burst({ vol: 0.12 * att, pan, f: 900 * k, f2: 300 * k, q: 4, dec: 0.45, at: 0.16 });
}
function neighSound(p = HORSE.group.position) { // not more often than a real horse would
  if (silent() || AU.ctx.currentTime < (AU.neigh || 0)) return; const { pan, att, at } = audioPan(p); if (sample('whinny', { vol: 0.95 * att, pan, at, rev: 0.22 })) AU.neigh = AU.ctx.currentTime + 14;
}
function bisonSound(p, k = 1) { if (silent()) return; const { pan, att, at } = audioPan(p); if (!sample('bison', { vol: 0.5 * k * att, pan, at, rate: 0.94, rev: 0.12, lp: 2400 })) snortSound(p, 0.55); }
function howlSound(p) { // a long rising moan from far off
  if (silent()) return; const { pan, att, at } = audioPan(p), v = clamp(att, 0.10, 0.36) * 1.1; if (sample('howl', { vol: v, pan, at, rev: 0.8 })) return; sample('bison', { vol: v * 0.7, pan, at: at + 0.25, rate: 0.55, rev: 0.9, lp: 1500 });   // a bison slowed down growls under the voice
  const ctx = AU.ctx, out = panner(pan), t = ctx.currentTime + at, f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(1100, t + 1.2); f.frequency.linearRampToValueAtTime(380, t + 3.4);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.5); g.gain.setValueAtTime(v, t + 2.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.6); f.connect(g).connect(out); toEcho(g, 1);
  for (const [k, type] of [[1, 'sawtooth'], [1.006, 'sawtooth'], [0.5, 'triangle']]) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(130 * k, t); o.frequency.linearRampToValueAtTime(270 * k, t + 1.1); o.frequency.linearRampToValueAtTime(250 * k, t + 2.2); o.frequency.exponentialRampToValueAtTime(110 * k, t + 3.5); o.connect(f); o.start(t); o.stop(t + 3.7); }
}
function alarmSound(A) { if (silent()) return; if (A.kind === 'foot') return howlSound(A.pos); const { pan, att } = audioPan(A.pos); if (A.kind === 'bison') return bisonSound(A.pos); if (A.kind === 'coyote') { const ctx = AU.ctx, out = panner(pan); for (let i = 0; i < 3; i++) { const t = ctx.currentTime + i * 0.17, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(720, t); o.frequency.linearRampToValueAtTime(1150, t + 0.04); o.frequency.exponentialRampToValueAtTime(520, t + 0.12); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16 * att, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14); o.connect(g).connect(out); toEcho(g, 0.3); o.start(t); o.stop(t + 0.16); } return; } burst({ vol: 0.5 * att, pan, f: 2300, f2: 1500, q: 1.3, dec: 0.16 }); }
function flutterSound(p) { if (silent()) return; const { pan, att } = audioPan(p); for (let i = 0; i < 26; i++) burst({ vol: 0.16 * att * (1 - i / 30), pan, f: 900 + Math.random() * 500, q: 0.8, dec: 0.028, at: i * 0.034 + Math.random() * 0.012 }); }
function shotSound(k = 1) { // k: how big the charge is, 1 = revolver
  if (silent()) return; if (sample(k > 1.3 ? 'shotBig' : 'shot', { vol: 1.1, rate: 1.06 - 0.06 * k, rev: 0.7 })) { burst({ vol: 1.0 * k, f: 900, f2: 90, q: 0.5, dec: 0.22, type: 'lowpass', thud: 0.9 * k, tf: 130 / k, rev: 0.4 }); return; }
  burst({ vol: 1.5, f: 5200 / k, f2: 900, q: 0.4, dec: 0.055, type: 'highpass', rev: 0.35 });                      // crack
  burst({ vol: 2.2 * Math.sqrt(k), f: 1500 / k, f2: 130 / k, q: 0.5, dec: 0.26 * k, type: 'lowpass', thud: 1.3 * k, tf: 150 / k, rev: 1.0 });      // powder
  burst({ vol: 0.5 * k, f: 420 / k, f2: 70, q: 0.5, dec: 0.85 * k, type: 'lowpass', at: 0.02 });
}
function clickSound() { if (silent() || sample('click', { vol: 0.35, rate: 1.2 })) return; burst({ vol: 0.16, f: 2600, q: 2.5, dec: 0.03 }); ring([[2100, 1, 0.05], [3900, 0.6, 0.03]], { vol: 0.05 }); }
function cockSound(k) { if (silent()) return; if (sample('latch', { vol: 0.35 * k, rate: 1.15 })) return; for (const [at, f, v] of [[0, 1900, 0.5], [0.045, 2500, 0.7], [0.10, 3100, 1]]) burst({ vol: 0.13 * v * k, f, q: 3, dec: 0.022, at }); }
function leatherSound() { if (!silent() && !sample('leather', { vol: 0.22 })) burst({ vol: 0.07, f: 700, f2: 1500, q: 1.5, dec: 0.16 }); }
function tinkSound(p) { if (silent()) return; const { pan, att } = audioPan(p); ring([[4100, 1, 0.16], [6650, 0.6, 0.10], [9300, 0.3, 0.06]], { vol: 0.035 * att, pan }); }
function clankSound(p, k) { if (silent()) return; const { pan, att, at } = audioPan(p); if (sample('tin', { vol: 0.7 * k * att, pan, at })) return; burst({ vol: 0.22 * k * att, pan, f: 1700, q: 1.2, dec: 0.06, at }); ring([[870, 1, 0.16], [1390, 0.8, 0.22], [2230, 0.7, 0.14], [3710, 0.4, 0.09]], { vol: 0.13 * k * att, pan, at }); }
function glassSound(p) { if (silent()) return; const { pan, att, at } = audioPan(p); sample('glass', { vol: 1.0 * att, pan, at }); burst({ vol: 0.5 * att, pan, f: 5200, q: 0.7, dec: 0.13, type: 'highpass', at }); for (let i = 0; i < 9; i++) ring([[2600 + Math.random() * 5200, 1, 0.08 + Math.random() * 0.15]], { vol: 0.07 * att, pan, at: at + Math.random() * 0.28 }); }
function gongSound(p, r, v = 1) { if (silent()) return; const { pan, att: a0, at } = audioPan(p), k = 0.20 / r, att = a0 * v; sample('metal', { vol: 0.8 * att, pan, at, rate: clamp(k, 0.75, 1.3), rev: 0.2 }); ring([[610 * k, 1, 1.5], [1270 * k, 0.8, 1.1], [1985 * k, 0.6, 0.8], [3120 * k, 0.5, 0.45], [4890 * k, 0.3, 0.2]], { vol: 0.42 * att, pan, at, rev: 0.3 }); burst({ vol: 0.4 * att, pan, f: 2400, q: 0.8, dec: 0.04, at }); }
function thudSound(p, kind, v = 1) { if (silent()) return; const { pan, att: a0, at } = audioPan(p), att = a0 * v; if (sample(kind ? 'wood' : 'soft', { vol: 0.6 * att, pan, at })) return; burst({ vol: 0.55 * att, pan, f: kind ? 900 : 480, f2: kind ? 300 : 140, q: 0.9, dec: kind ? 0.07 : 0.14, thud: (kind ? 0.5 : 0.35) * att, tf: kind ? 210 : 95, at }); }
function splashSound(x, z, k) { if (silent()) return; const { pan, att } = audioPan({ x, z }); burst({ vol: 0.16 * k * att, pan, f: 1100, f2: 2600, q: 0.7, dec: 0.28 }); }
function ricochetSound(p) {
  if (silent()) return; const { pan, att, at } = audioPan(p), ctx = AU.ctx, t = ctx.currentTime + at, out = panner(pan);
  burst({ vol: 0.5 * att, pan, f: 3200, q: 0.8, dec: 0.05, at }); if (Math.random() < 0.35) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), m = ctx.createOscillator(), mg = ctx.createGain(), f = 2300 + Math.random() * 1600;
  o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.28, t + 0.65); m.frequency.value = 47; mg.gain.value = f * 0.03; m.connect(mg).connect(o.frequency);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.10 * att, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
  o.connect(g).connect(out); toEcho(g, 0.5); o.start(t); m.start(t); o.stop(t + 0.75); m.stop(t + 0.75);
}
function creakSound(p, k) { // dry hinges: a string of tiny clicks sliding in pitch
  if (silent()) return; const { pan, att } = audioPan(p); if (sample('creak', { vol: 0.16 * att * (0.5 + 0.5 * k), pan, rate: 0.85 + 0.3 * k })) return; const f0 = 380 + Math.random() * 160; for (let i = 0, n = 10 + k * 10; i < n; i++) burst({ vol: 0.035 * att * (0.5 + Math.random() * 0.5), pan, f: f0 * (1 + 0.5 * Math.sin(i / n * 3)), q: 14, dec: 0.035, at: i * (0.030 - 0.012 * k) + Math.random() * 0.006 });
}
function doorOpened(p) { if (silent()) return; const { pan, att } = audioPan(p); if (!sample('doorOpen', { vol: 0.5 * att, pan })) leatherSound(); }
function doorShut(p) { if (silent()) return; const { pan, att } = audioPan(p); if (!sample('door', { vol: 0.7 * att, pan })) thudSound(p, 1, 0.5); }
function crackleSound(p) { if (silent()) return; const { pan, att } = audioPan(p); burst({ vol: (0.03 + 0.10 * Math.random() ** 3) * att * att * 2, pan, f: 1600 + Math.random() * 3800, q: 1.5, dec: 0.012 + Math.random() * 0.025 }); }
function birdSound() { // a meadowlark somewhere off in the grass
  const ctx = AU.ctx, out = panner(Math.random() * 1.6 - 0.8), v = 0.008 + Math.random() * 0.016; let t = ctx.currentTime + 0.05;
  for (let i = 0, n = 4 + Math.floor(Math.random() * 5); i < n; i++) {
    const o = ctx.createOscillator(), g = ctx.createGain(), d = i < 3 ? 0.16 + Math.random() * 0.12 : 0.05 + Math.random() * 0.05, f = 2300 + Math.random() * 1700;
    o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (0.8 + Math.random() * 0.35), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + d * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(out); g.connect(AU.rev); o.start(t); o.stop(t + d + 0.01); t += d + 0.03 + Math.random() * 0.05;
  }
}
function updateAmbience(dt, t) {
  if (!AU.wind) return; const v = CW.mode === 'ride' ? Math.abs(HS.speed) : CW.speed, now = AU.ctx.currentTime;
  AU.wind.g.gain.setTargetAtTime(AU.muted ? 0 : 0.0175 + 0.01 * Math.sin(t * 0.3) + v * 0.006, now, 0.3); AU.wind.lp.frequency.setTargetAtTime((380 + v * 90) * lerp(1, 0.42, HOUSE.inside), now, 0.3);
  AU.bird -= dt; if (AU.bird < 0) { AU.bird = 5 + Math.random() * 14; if (!AU.muted && GUN.hold <= 0) birdSound(); }
}
/* ---------------- people talking: the made-up language of voice.js ---------------- */
const SPEECH = { src: null, who: null }, said = new Map();
function hush() { if (SPEECH.src) { try { SPEECH.src.stop(); } catch { /* already over */ } SPEECH.src = null; } SPEECH.who = null; }
function speak(F, text) { // F: one of the townspeople; voice = settings for gabble()
  if (silent()) return; hush(); SPEECH.who = F; const ctx = AU.ctx, { pan, att } = audioPan(F), s = SPEECH.src = ctx.createBufferSource(), g = ctx.createGain(), k = F.name + text;
  if (!said.has(k)) { if (said.size > 40) said.clear(); const o = gabble(text, F.voice), b = ctx.createBuffer(1, o.length, 24000); b.copyToChannel(o, 0); said.set(k, b); }
  s.buffer = said.get(k); s.playbackRate.value = 0.98 + 0.04 * Math.random(); g.gain.value = 0.36 * att; F.talk = s.buffer.duration + 0.4; s.connect(g).connect(panner(pan)); s.start(); s.onended = () => { if (SPEECH.src === s) SPEECH.src = SPEECH.who = null; };
}
function updateSpeech() { const F = SPEECH.who; if (F && Math.hypot(F.x - CW.pos.x, F.z - CW.pos.z) > 14) hush(); }
/* ---------------- the cart ----------------
   one soft rumble that rises with the speed, and now and then a dull knock of wood; nothing high or squeaky */
function cartSound(v, pos, on) {
  if (!AU.ctx) return; const ctx = AU.ctx; let R = AU.roll; if (!R) { if (!on) return; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); s.buffer = AU.noise; s.loop = true; s.playbackRate.value = 0.5; f.type = f2.type = 'lowpass'; f.frequency.value = f2.frequency.value = 160; g.gain.value = 0; s.connect(f).connect(f2).connect(g).connect(p).connect(AU.master); s.start(); R = AU.roll = { f, f2, g, p, d: 2 }; }
  const { pan, att } = audioPan(pos), k = clamp(Math.abs(v) / 6, 0, 1), now = ctx.currentTime, hz = 130 + 170 * k; R.g.gain.setTargetAtTime(on && !AU.muted && k > 0.02 ? (0.05 + 0.11 * k) * att : 0, now, 0.18); R.f.frequency.setTargetAtTime(hz, now, 0.25); R.f2.frequency.setTargetAtTime(hz * 1.2, now, 0.25); if (R.p.pan) R.p.pan.setTargetAtTime(pan, now, 0.1);
  return R;
}
function cartKnock(v, pos) { if (silent()) return; const { pan, att } = audioPan(pos), k = clamp(Math.abs(v) / 6, 0.2, 1); if (!sample('wood', { vol: 0.10 * k * att, pan, rate: 0.62, lp: 520 })) burst({ vol: 0.05 * k * att, pan, f: 170, q: 0.8, dec: 0.12, type: 'lowpass' }); }
