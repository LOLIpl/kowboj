/* =====================================================================
   The language of the townspeople. They do not speak Polish aloud: every word of a line is turned into a made-up word (always the same one
   for the same word, so it feels like a language), and a small throat-and-mouth model says it with the lively tune of a real conversation.
   What it means is in the caption. Pure functions, no files and no system voices.
   ===================================================================== */
const GAB = { on: ['b', 'd', 'g', 'm', 'n', 'l', 'v', 'z', 'w', 'j', 'f', 's', 'h', 'p', 't', 'k', 'S', 'bl', 'gr', 'fl', 'dw', 'vr', 'm', 'n', 'l', 'b', 'd', 'j', 'w'], vo: ['a', 'a', 'o', 'e', 'i', 'u', 'a', 'o', 'e', 'aj', 'ow', 'ej'], end: ['', '', '', '', '', 'n', 'm', 'l', 'r', 'S', 'p', 'k'],
  // first three resonances of a man's mouth for each vowel, and how long it likes to be
  V: { a: [740, 1230, 2550, 0.125], o: [510, 860, 2450, 0.120], e: [540, 1820, 2560, 0.115], i: [300, 2240, 3000, 0.105], u: [330, 790, 2300, 0.110] },
  // consonants: [closing time, voice, hiss level, hiss centre, hiss width, breath, resonances]
  C: { m: [0.070, 0.42, 0, 0, 0, 0, [270, 1050, 2250]], n: [0.062, 0.42, 0, 0, 0, 0, [270, 1600, 2550]], l: [0.062, 0.62, 0, 0, 0, 0, [350, 1120, 2650]], r: [0.048, 0.45, 0, 0, 0, 0, [430, 1320, 1750]], w: [0.065, 0.60, 0, 0, 0, 0, [310, 660, 2250]], j: [0.065, 0.62, 0, 0, 0, 0, [290, 2180, 2950]],
    b: [0.058, 0.16, 0, 0, 0, 0, [230, 850, 2300], 900], d: [0.052, 0.16, 0, 0, 0, 0, [240, 1700, 2600], 3300], g: [0.058, 0.14, 0, 0, 0, 0, [240, 1950, 2400], 1900], p: [0.072, 0, 0, 0, 0, 1, [300, 850, 2300], 1000], t: [0.066, 0, 0, 0, 0, 1, [300, 1750, 2650], 3900], k: [0.072, 0, 0, 0, 0, 1, [300, 1950, 2400], 2000],
    s: [0.095, 0, 0.42, 5600, 2600, 0, [320, 1650, 2600]], S: [0.100, 0, 0.50, 2900, 1500, 0, [320, 1800, 2500]], f: [0.085, 0, 0.16, 4200, 5200, 0, [330, 1050, 2350]], v: [0.058, 0.40, 0.07, 4200, 5200, 0, [280, 1050, 2350]], z: [0.070, 0.36, 0.20, 5400, 2600, 0, [280, 1650, 2550]], h: [0.060, 0, 0, 0, 0, 0.9, null] } };
function gabRand(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gabHash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
function gabWord(w) { // a Polish word -> syllables [onset, vowel, coda]; the ending of the word does not matter
  const stem = w.toLowerCase().replace(/[^a-ząćęłńóśźż0-9]/g, '').slice(0, 5), R = gabRand(gabHash(stem)), pick = L => L[Math.floor(R() * L.length)], n = w.length < 4 ? 1 : w.length < 8 ? 2 : 3, S = [];
  for (let i = 0; i < n; i++) S.push([pick(GAB.on), pick(GAB.vo), i === n - 1 ? pick(GAB.end) : '']); return S;
}
function gabLine(text) { // -> phrases [{ mark, words }], short enough for a chat
  const P = []; let left = 7; for (const m of text.replace(/[„”"]/g, '').matchAll(/([^,.?!–—:;…]+)([,.?!–—:;…]*)/g)) { const W = m[1].trim().split(/\s+/).filter(w => /[\p{L}0-9]/u.test(w)).slice(0, left); if (!W.length) continue; P.push({ mark: m[2].includes('?') ? '?' : m[2].includes('!') ? '!' : /[.…]/.test(m[2]) ? '.' : ',', words: W.map(gabWord) }); if ((left -= W.length) <= 0) break; }
  return P;
}
/* voice: f0 = pitch of the voice in Hz, pace, tract = length of the throat (1 man, 0.86 woman), rough 0-1, breath 0-1, lively = how far the tune swings */
function gabble(text, { f0 = 115, pace = 1, tract = 1, rough = 0.15, breath = 0.2, lively = 1 } = {}, sr = 24000) {
  const R = gabRand(gabHash(text) ^ Math.round(f0 * 7)), K = []; let t = 0.03;                               // K: targets [time, F1, F2, F3, voice, breath, hiss, centre, width, smooth]
  const bursts = [], tune = [], key = (F, v = 0, b = 0, h = 0, c = 4000, w = 2000) => K.push([t, ...F, v, b, h, c, w]); let last = [500, 1400, 2450]; key(last);
  for (const ph of gabLine(text)) {
    const syl = ph.words.flatMap((w, wi) => w.map((s, i) => ({ s, acc: i === Math.max(0, w.length - 2), first: i === 0, wi }))), n = syl.length, top = Math.floor(R() * Math.min(n, 4)), hop = 1 + 0.18 * lively * (R() - 0.4);
    syl.forEach((o, i) => {
      const [on, vo, end] = o.s, big = i === top || o.acc && R() < 0.35, u = n > 1 ? i / (n - 1) : 1, fin = i === n - 1, V1 = GAB.V[vo[0]], V2 = vo.length > 1 ? vo[1] === 'j' ? [320, 2100, 2750] : [350, 780, 2300] : null, red = big || fin ? 1 : 0.82;
      const tgt = V1.slice(0, 3).map((x, q) => x * (0.97 + 0.06 * R()) * red + [500, 1450, 2500][q] * (1 - red)), len = (V1[3] + (V2 ? 0.05 : 0)) * (big ? 1.30 : o.acc ? 1.05 : 0.76) * (fin ? ph.mark === ',' ? 1.35 : 1.6 : 1) / pace;
      for (const c of on) { const C = GAB.C[c]; if (!C) continue; const d = C[0] / Math.sqrt(pace), F = (C[6] || tgt).map((x, q) => x * 0.78 + tgt[q] * 0.22); t += d * 0.5; key(F, C[1], C[5] && c === 'h' ? 0.6 : 0, C[2], C[3] || 4000, C[4] || 2000); t += d * 0.5; if (C[7]) { const g = c === 'g' || c === 'k' ? clamp(tgt[1] * 1.1, 900, 2500) : C[7]; bursts.push([t, g, C[5] ? 0.55 : 0.26]); if (C[5]) { key(F.map((x, q) => (x + tgt[q]) / 2), 0.05, 0.55); t += 0.026; } } }
      const loud = big ? 1 : 0.80 - 0.12 * u, ts = t; t += len * 0.28; key(tgt, loud, 0.06); t += len * 0.40; key(V2 ? V2.map((x, q) => x * 0.8 + tgt[q] * 0.2) : tgt, loud * 0.94, 0.06); t += len * 0.32; last = V2 || tgt;
      // the tune: it starts high, steps down from accent to accent, and ends by what is being said
      const base = (1.16 - 0.30 * u) * hop, acc = big ? 0.42 * lively : o.acc ? 0.16 * lively : -0.03, rise = fin ? ph.mark === '?' ? 0.62 : ph.mark === '!' ? 0.10 : ph.mark === ',' ? 0.14 : -0.26 : 0;
      tune.push([ts, base + acc * 0.45], [ts + len * 0.45, base + acc + (fin ? rise * 0.2 : 0)], [ts + len * 0.95, base + acc * 0.3 + rise]);
      if (end) { const C = GAB.C[end]; t += C[0] * 0.5; key(C[6].map((x, q) => x * 0.75 + tgt[q] * 0.25), C[1] * 0.8, 0, C[2] * 0.7, C[3] || 4000, C[4] || 2000); t += C[0] * 0.5; if (C[7]) bursts.push([t, C[7], 0.22]); }
    });
    t += 0.03; key(last, 0, 0.05); t += 0.05; key(last); t += { ',': 0.10, '.': 0.24, '?': 0.26, '!': 0.20 }[ph.mark] + R() * 0.05; key(last);
  }
  // targets -> smooth 5 ms frames
  const fr = 0.005, N = Math.ceil((t + 0.12) / fr), nF = 8, A = Array.from({ length: nF }, () => new Float32Array(N)), P = new Float32Array(N); let a = 0, b = 0;
  for (let i = 0; i < N; i++) { const x = i * fr; while (a < K.length - 2 && x > K[a + 1][0]) a++; const p = K[a], q = K[Math.min(a + 1, K.length - 1)], u = clamp((x - p[0]) / Math.max(1e-4, q[0] - p[0]), 0, 1), e = u * u * (3 - 2 * u); for (let c = 0; c < nF; c++) A[c][i] = p[c + 1] + (q[c + 1] - p[c + 1]) * e; while (b < tune.length - 2 && x > tune[b + 1][0]) b++; const m = tune[b], k = tune[Math.min(b + 1, tune.length - 1)]; P[i] = m[1] + (k[1] - m[1]) * clamp((x - m[0]) / Math.max(1e-4, k[0] - m[0]), 0, 1); }
  const blur = (X, r, w) => { for (let z = 0; z < w; z++) { const Y = X.slice(); for (let i = 0; i < N; i++) { let s = 0, n = 0; for (let j = -r; j <= r; j++) { const k = i + j; if (k >= 0 && k < N) { s += Y[k]; n++; } } X[i] = s / n; } } };
  for (let c = 0; c < 3; c++) blur(A[c], 2, 2); for (let c = 3; c < 6; c++) blur(A[c], 1, 1); blur(P, 4, 2);
  // the throat: a pulse of air per cycle with a little disorder, breath on the open part; the mouth: five resonances in a row
  const n = N * Math.round(fr * sr), step = Math.round(fr * sr), o = new Float32Array(n), BW = [78, 95, 150, 240, 320], Y = new Float64Array(10), q = new Float64Array(15), fz = new Float64Array(4), bz = new Float64Array(2), res = (f, w) => { const r = Math.exp(-Math.PI * w / sr), B = 2 * r * Math.cos(2 * Math.PI * f / sr), C = -r * r; return [1 - B - C, B, C]; };
  let ph = 0, per = 1, amp = 1, gp = 0, tilt = 0, dc = 0, z1 = 0, fc = [0, 0, 0], wob = 0, sway = 0; const rnd = () => R() * 2 - 1, Bp = bursts.map(x => [Math.round(x[0] * sr), x[1], x[2]]); let bi = 0, bl = 0, bg = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const f = Math.min(N - 2, Math.floor(i / step)), u = i / step - f, at = c => A[c][f] + (A[c][f + 1] - A[c][f]) * u;
    if (i % 60 === 0) { const F = [at(0), at(1), at(2), 3450, 4450]; for (let k = 0; k < 5; k++) { const [x, y, z] = res(Math.min(F[k] / tract, sr * 0.46), BW[k] / tract * (k === 0 && at(3) < 0.5 ? 1.5 : 1)); q[k * 3] = x; q[k * 3 + 1] = y; q[k * 3 + 2] = z; } fc = res(Math.min(at(6) / Math.sqrt(tract), sr * 0.42), at(7)); wob += (rnd() - wob) * 0.10; }
    sway += 1 / sr; const hz = f0 * (P[f] + (P[f + 1] - P[f]) * u) * (1 + 0.012 * Math.sin(sway * 34) + 0.03 * wob);
    ph += hz / sr * per; if (ph >= 1) { ph -= 1; per = 1 + rnd() * (0.006 + 0.035 * rough); amp = 1 + rnd() * (0.04 + 0.22 * rough); }
    const oq = 0.62, cq = 0.80, g = ph < oq ? 0.5 * (1 - Math.cos(Math.PI * ph / oq)) : ph < cq ? Math.cos(Math.PI / 2 * (ph - oq) / (cq - oq)) : 0, w = rnd(), V = at(3) * amp, H = at(4) + at(3) * breath * 0.22;
    let s = (g - gp) * V * 8 * (115 / hz); gp = g; tilt += (s - tilt) * 0.62; s = tilt + w * H * (0.35 + 0.65 * g) * 0.20;
    for (let k = 0; k < 5; k++) { const y = q[k * 3] * s + q[k * 3 + 1] * Y[k * 2] + q[k * 3 + 2] * Y[k * 2 + 1]; Y[k * 2 + 1] = Y[k * 2]; Y[k * 2] = y; s = y; }
    const h = at(5); if (h > 0.004) { const y = (1 - fc[2]) * 0.5 * w * h + fc[1] * fz[0] + fc[2] * fz[1]; fz[1] = fz[0]; fz[0] = y; s += (y - fz[2]) * 0.15; fz[2] = y; }
    while (bi < Bp.length && i >= Bp[bi][0]) { bl = 1; bg = [...res(Bp[bi][1] / Math.sqrt(tract), Bp[bi][1] * 0.5), Bp[bi][2]]; bi++; }
    if (bl > 0.01) { const y = (1 - bg[2]) * 0.5 * w * bl * bg[3] + bg[1] * bz[0] + bg[2] * bz[1]; bz[1] = bz[0]; bz[0] = y; s += y * 0.26; bl *= Math.exp(-1 / (0.006 * sr)); }
    dc += (s - dc) * 0.012; z1 = s - dc; o[i] = z1;
  }
  let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(o[i])); for (let i = 0; i < n; i++) { const x = o[i] / (m || 1) * 1.9; o[i] = Math.tanh(x) * 0.82 * Math.min(1, i / 200, (n - i) / 900); } return o;
}
