// Składa kowboj.html z sekcji index.html (silnik SDF konia) i plików w parts/.
// Użycie (z folderu projektu):  node tools/assemble.mjs
import fs from 'fs';
const src = fs.readFileSync('index.html', 'utf8');
const H = '/* =====================================================================\n   ';
const sec = (a, b) => { const i = src.indexOf(a); const j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error('Brak sekcji: ' + a); return src.slice(i, j); };
const rep = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`Oczekiwano 1 wystąpienia (${n}): ${a.slice(0, 60)}`); return s.replace(a, b); };
let s1 = sec(H + 'Small math helpers', H + 'GLSL generation');
const s4 = sec(H + 'Surface nets meshing', H + 'Skin weights, coat colour');
let sk = sec('const tOut = { t: 0 };', 'const C = (hex)');
const hair = sec('function buildHair(', H + 'Sky, light, ground and grass');
s1 = rep(s1, 'const prims = [];', 'let prims = [];');
s1 = rep(s1, 'const lofts = [];', 'let lofts = [];');
s1 = rep(s1, 'const BONE_DEFS = [', 'let BONE_DEFS = [');
s1 = rep(s1, 'const BI = {}; // name -> index (filled later)', 'let BI = {};');
s1 = rep(s1, '  prims.push(P); return P;', '  P.mat = CUR_MAT;\n  prims.push(P); return P;');
s1 = rep(s1, 'function marchToSurface(', 'function marchSDF(');   // parts/mesher.js dodaje poprawkę na siatkę z Blendera
sk = rep(sk, 'const tOut = { t: 0 };', 'const tOut = { t: 0 };\nlet NEAR_PRIM = null, SKIN_FALL = 0.014;');
sk = rep(sk, '  D.fill(1e3);\n', '  D.fill(1e3); let nearE = 1e9; NEAR_PRIM = null;\n');
sk = rep(sk, '    const e = P.js(x, y, z, tOut);\n', '    const e = P.js(x, y, z, tOut);\n    if (e < nearE) { nearE = e; NEAR_PRIM = P; }\n');
sk = rep(sk, 'Math.exp(-dd / 0.014)', 'Math.exp(-dd / SKIN_FALL)');
const P = f => fs.readFileSync('parts/' + f, 'utf8').replace(/\r\n/g, '\n');
// kolejność ma znaczenie: stałe z wcześniejszych plików są używane w późniejszych
const PARTS1 = ['mesher.js', 'render.js', 'cowboy.js', 'gunmodel.js', 'cowbuild.js', 'outfit.js', 'horse.js'], PARTS2 = ['land.js', 'ground.js', 'scatter.js', 'world.js', 'house.js', 'places.js', 'town.js', 'folk.js', 'cart.js', 'motion.js', 'mount.js', 'gun.js', 'arms.js', 'shops.js', 'quests.js', 'touch.js', 'animals.js', 'hunt.js', 'bigfoot.js', 'vitals.js', 'map.js', 'save.js', 'voice.js', 'sound.js', 'post.js', 'game.js'];
// zdjęcie z gry jako tło menu, osadzone w pliku, żeby gra działała po dwukliku
const bg = fs.existsSync('assets/menu.jpg') ? 'data:image/jpeg;base64,' + fs.readFileSync('assets/menu.jpg').toString('base64') : '';
// nagrania z assets/sounds (CC0, patrz CREDITS.md): grupa -> początki nazw plików; brak plików = gra używa syntezy
const SOUNDS = { stepGrass: ['footstep_grass'], stepWood: ['footstep_wood'], stepRoad: ['footstep_concrete'], soft: ['impactSoft_heavy', 'impactSoft_medium'], wood: ['impactWood_medium', 'impactPlank_medium'], tin: ['impactTin_medium'], glass: ['impactGlass_heavy', 'impactGlass_medium'], metal: ['impactMetal_heavy', 'impactPlate_heavy'],
  click: ['metalClick'], latch: ['metalLatch'], leather: ['dropLeather', 'beltHandle', 'handleSmallLeather'], creak: ['creak'], door: ['doorClose'], doorOpen: ['doorOpen'],
  rawGun: ['wiki_gunshots'], rawWhinny: ['wiki_whinny'], rawBison: ['wiki_bison'], rawGallop: ['wiki_gallop'] };   // raw*: cięte na kawałki według CUTS w parts/sound.js
const SDIR = process.env.SOUNDS_DIR || 'assets/sounds', sfiles = fs.existsSync(SDIR) ? fs.readdirSync(SDIR).filter(f => /\.(ogg|mp3|wav)$/i.test(f)).sort() : [], snd = {}; let sbytes = 0;
for (const [g, pre] of Object.entries(SOUNDS)) { const l = sfiles.filter(f => pre.some(p => f.startsWith(p))).map(f => { const b = fs.readFileSync(SDIR + '/' + f); sbytes += b.length; return b.toString('base64'); }); if (l.length) snd[g] = l; }
if (sbytes > 3e6) throw new Error('Dźwięki zajmują ' + (sbytes / 1e6).toFixed(1) + ' MB, limit to 3 MB');
// modele z Blendera (blender/*.py -> assets/models/*.bin)
const mdl = {}; if (fs.existsSync('assets/models')) for (const f of fs.readdirSync('assets/models')) if (f.endsWith('.bin')) mdl[f.slice(0, -4)] = fs.readFileSync('assets/models/' + f).toString('base64');
const out = P('head.html').replace('%%MENU_BG%%', () => bg) + '\n' + s1 + s4 + H + 'Skin weights\n   ===================================================================== */\n' + sk + '\n' +
  PARTS1.map(P).join('\n').replace('/*%%MODELS%%*/{}', () => JSON.stringify(mdl)) + '\n' + hair + PARTS2.map(P).join('\n').replace('/*%%SOUNDS%%*/{}', () => JSON.stringify(snd));
fs.writeFileSync('kowboj.html', out);
console.log('kowboj.html:', out.length, 'bajtów, modele:', Object.keys(mdl).join(', ') || 'brak', 'nagrania:', Object.values(snd).flat().length, '(' + (sbytes / 1024).toFixed(0) + ' KB)');
