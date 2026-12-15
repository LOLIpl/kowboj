/* =====================================================================
   Work for the people of Suchy Potok: a notice board by the saloon, word of
   mouth quests from the folk, and a small list in the top of the screen.
   Progress comes from the same events the rest of the game already raises:
   a kill, or game sold to Ruth at the trading post.
   ===================================================================== */
const QUEST = { offers: [], active: [], done: [], seq: 0, npcUsed: {}, boardAt: 0, ready: false, hud: '' };
const QSPEC = { deer: 'jeleń', coyote: 'kojot', hare: 'zając', bison: 'bizon', pronghorn: 'widłoróg', armadillo: 'pancernik', quail: 'przepiórka' };
const QSPEC_M = { deer: 'jelenie', coyote: 'kojoty', hare: 'zające', bison: 'bizony', pronghorn: 'widłorogi', armadillo: 'pancerniki', quail: 'przepiórki' };
const QSPEC_ACC = { deer: 'jelenia', coyote: 'kojota', hare: 'zająca', bison: 'bizona', pronghorn: 'widłoroga', armadillo: 'pancernika', quail: 'przepiórkę' };
const QSPEC_GEN = { deer: 'jeleni', coyote: 'kojotów', hare: 'zająców', bison: 'bizonów', pronghorn: 'widłorogów', armadillo: 'pancerników', quail: 'przepiórek' };
const Q_WHERE_DELIVER = 'Kupcowa Ruth, sklep w Suchym Potoku (sprzedaj przy ladzie).';
const BOARD = { x: 0, z: 0, y: 0, yaw: 0, g: null };
const QBOARD = { on: false, shut: 0 };
const qid = () => 'z' + (++QUEST.seq);
function questMake(type, kind, want, reward, title, desc, giver = 'Tablica', story = '', where = '') {
  return { id: qid(), type, kind, want, have: 0, reward, title, desc, giver, story, where, when: Math.round(GAME.t) };
}
/* what the board may put up: honest work, mostly paid by the head; [type, kind, want, reward, title, short desc, long story, where to hand in] */
const QOFFERS = [
  ['kill', 'deer', 3, 11, 'Jelenie w dolinie', 'Zima idzie, a spiżarnia pusta. Ubij trzy jelenie i przynieś skóry do miasteczka.',
    'Pierwsze chłody zajrzały do Suchego Potoku, a spiżarnie świecą pustkami. Miejscowi myśliwi wyjechali na wschód i nikt nie ma czasu łazić po dolinie. Trzy dorodne jelenie wystarczą, żeby rodziny z okolicy przetrwały do wiosny. Skóry odbierze kupiec, gdy tylko upolujesz ostatnie sztuki.', ''],
  ['kill', 'coyote', 2, 9, 'Kojoty pod zagrodą', 'Kojoty podchodzą nocą do kurczaków. Dwa mniej i znów będzie spokój.',
    'Od tygodnia kojoty krążą nocą wokół zagrody na skraju miasteczka i płoszą kury oraz cielęta. Mieszkańcy nocują na zmianę z latarnią, ale sami nie chcą się z nimi mierzyć. Dwie sztuki mniej i stado poszuka sobie spokojniejszego miejsca.', ''],
  ['kill', 'pronghorn', 2, 13, 'Widłorogi na prerii', 'Widłorogi wyjadają trawę przy szlaku. Ubij dwa, zanim spłoszą bydło.',
    'Widłorogi zeszły z pagórków i wyjadają trawę przy głównym szlaku, a bydło z zagrody nie ma gdzie się paść. Pasterze próbowali je przepędzać, ale wracają co rano. Ubij dwa, zanim spłoszą stado na dobre.', ''],
  ['kill', 'armadillo', 2, 7, 'Pancerniki w sadzie', 'Pancerniki rozryły grządki pani Clary. Dwa wystarczą, żeby oduczyć resztę.',
    'Pancerniki rozryły cały sad pani Clary, a grządki wyglądają, jakby przeszedł przez nie taran. Sąsiedzi śmieją się, że to zemsta pustyni, ale ogrodzenie nic nie daje. Dwa wystarczą, żeby oduczyć resztę podchodzenia pod płot.', ''],
  ['kill', 'bison', 1, 20, 'Bizon na zapas', 'Rzeźnik z Suchy Potok kupi jednego bizona. Uważaj, bydlę jest duże i mściwe.',
    'Rzeźnik z Suchego Potoku obiecał dostawę mięsa na jesienny jarmark, ale jego dostawca zachorował. Jeden bizon to sporo mięsa i porządna skóra. Uważaj, bydlę jest duże, chodzi w stadzie i potrafi przejść do szarży.', ''],
  ['kill', 'quail', 5, 6, 'Przepiórki na stół', 'Hank potrzebuje pięciu przepiórek na niedzielny stół. Strzelaj czysto.',
    'Hank z saloonu szykuje niedzielną ucztę i potrzebuje pięciu tłuściutkich przepiórek. Ptaki trzymają się niskich zarośli przy drodze i zrywają się do lotu w stadkach. Strzelaj czysto, nie ma czasu na poprawki.', ''],
  ['deliver', 'deer', 2, 18, 'Dostawa dla Ruth', 'Kupcowa Ruth czeka na dwa jelenie. Przywieź je do sklepu i sprzedaj przy ladzie.',
    'Kupcowa Ruth przyjęła zamówienie od robotników z obozu przy trakcie, ale sama nie chodzi na polowanie. Potrzebuje dwóch jeleni, najlepiej świeżych i czysto trafionych. Zawieź je do sklepu i sprzedaj przy ladzie, Ruth policzy się z tobą od razu.', Q_WHERE_DELIVER],
  ['deliver', 'pronghorn', 2, 21, 'Mięso dla obozu', 'Robotnicy z obozu przy trakcie zapłacą za dwa widłorogi. Zostaw je u Ruth.',
    'Robotnicy z obozu przy trakcie pracują od świtu do nocy i narzekają, że w kotle od tygodnia same ziemniaki. Obiecali zapłacić za dwa widłorogi. Zostaw je u Ruth w sklepie, ona przekaże mięso dalej i rozliczy się z tobą.', Q_WHERE_DELIVER],
  ['deliver', 'hare', 3, 9, 'Zające na gulasz', 'Trzy zające i Hank uwarzy gulasz dla całej saloonowej braci.',
    'Hank od rana krząta się przy kuchni w saloonie i ogłosił, że wieczorem będzie gulasz. Brakuje mu trzech zajęcy, a jak sam mówi, nie wyjdzie z kuchni w kurtce myśliwskiej. Upoluj trzy i sprzedaj je przy ladzie kupieckiej.', Q_WHERE_DELIVER],
  ['deliver', 'coyote', 2, 14, 'Skóry dla garbarza', 'Garbarz płaci za dwie czyste skóry kojota. Sprzedaj je kupcowej Ruth.',
    'Garbarz z Suchego Potoku dostał zamówienie na ciepłe kożuchy i potrzebuje dwóch czystych skór kojota. Liczy się każda dziura, więc celuj w tułów. Sprzedaj skóry kupcowej Ruth przy ladzie.', Q_WHERE_DELIVER],
];
const npcOffer = {
  'Szeryf Dawson': [{ type: 'kill', kind: 'coyote', want: 3, reward: 15, title: 'Kojoty szeryfa', desc: 'Trzy kojoty buszują przy zagrodzie. Szeryf zapłaci od sztuki.',
    story: 'Szeryf Dawson od tygodnia nie może dopilnować zagrody pod miastem, bo kojoty podchodzą nocą, a on ma ręce pełne roboty przy saloonie. Poprosił cię o przysługę: trzy kojoty mniej i spokój wróci na dobre. Zapłaci od sztuki, bez zbędnych pytań.', where: '',
    line: 'Dobrze, że cię widzę. Trzy kojoty buszują przy zagrodzie. Ubij je i wróć po nagrodę.' }],
  'Kupcowa Ruth': [{ type: 'deliver', kind: 'deer', want: 2, reward: 19, title: 'Jelenie dla Ruth', desc: 'Dwa jelenie przy ladzie kupieckiej. Ruth płaci od razu przy sprzedaży.',
    story: 'Ruth od rana czeka na świeże mięso dla stałych klientów. Dwa jelenie wystarczą jej do wieczora, a płaci od razu przy sprzedaży. Przywieź je przed zmrokiem, potem zostaje już tylko czysty zysk.', where: Q_WHERE_DELIVER,
    line: 'Przywieź mi dwa jelenie przed zmrokiem. Zapłacę jak za dobre mięso.' }],
  'Barman Hank': [{ type: 'deliver', kind: 'hare', want: 3, reward: 10, title: 'Gulasz Hanka', desc: 'Trzy zające sprzedane przy ladzie kupieckiej trafią do kotła Hanka.',
    story: 'Hank obiecał całej saloonowej braci gulasz na kolację, ale w spiżarni zostały mu tylko cebula i marchew. Trzy zające prosto z prerii uratują wieczór. Sprzedaj je przy ladzie kupieckiej, a Hank od razu doliczy swoją nagrodę.', where: Q_WHERE_DELIVER,
    line: 'Trzy zające i mam gulasz dla całego miasteczka. Tylko nie przynieś mi chudych.' }],
};
function pickOffer(pool = QOFFERS) {
  const used = new Set([...QUEST.offers, ...QUEST.active].map(o => o.type + ':' + o.kind)), free = pool.filter(t => !used.has(t[0] + ':' + t[1]));
  const t = (free.length ? free : pool)[Math.floor(Math.random() * (free.length || pool.length))];
  return questMake(t[0], t[1], t[2], t[3], t[4], t[5], 'Tablica', t[6], t[7]);
}
function boardOffers(n = 3) { const l = []; for (let tries = 0; l.length < n && tries < 80; tries++) { const q = pickOffer(); if (!l.some(o => o.type === q.type && o.kind === q.kind)) l.push(q); } return l; }
function acceptQuest(q) {
  const i = QUEST.offers.indexOf(q); if (i >= 0) QUEST.offers.splice(i, 1);
  if (QUEST.active.some(o => o.id === q.id)) return;
  QUEST.active.push(q); toast('Przyjęto zadanie: ' + q.title + '.');
  if (QUEST.offers.length < 3) QUEST.boardAt = Math.max(QUEST.boardAt, GAME.t + 90);
  drawQuests(); if (GAME.shop && SHOP.kind === 'quests') drawShop();
}
function abandonQuest(q) {
  const i = QUEST.active.indexOf(q); if (i < 0) return; QUEST.active.splice(i, 1);
  toast('Zadanie porzucone: ' + q.title + '.'); drawQuests(); if (GAME.shop && SHOP.kind === 'quests') drawShop();
}
function finishQuest(q) {
  const i = QUEST.active.indexOf(q); if (i < 0) return; QUEST.active.splice(i, 1);
  QUEST.done.push({ id: q.id, title: q.title, when: Math.round(GAME.t) });
  earn(q.reward); tinkSound(CW.pos);
  toast('Zadanie ukończone: ' + q.title + ' (+' + dollars(q.reward) + ').');
  drawQuests(); if (GAME.shop && SHOP.kind === 'quests') drawShop();
}
function questKill(kind) {
  if (!QUEST.ready) return;
  let hit = false;
  for (const q of [...QUEST.active]) if (q.type === 'kill' && q.kind === kind) {
    hit = true; q.have = Math.min(q.want, q.have + 1); if (q.have >= q.want) finishQuest(q);
  }
  if (hit) drawQuests();
}
function questSold(list) {
  if (!QUEST.ready) return; const n = {};
  for (const g of list) if (g && g.kind) n[g.kind] = (n[g.kind] || 0) + 1;
  let hit = false;
  for (const q of [...QUEST.active]) if (q.type === 'deliver' && n[q.kind]) {
    hit = true; q.have = Math.min(q.want, q.have + n[q.kind]); if (q.have >= q.want) finishQuest(q);
  }
  if (hit) drawQuests();
}
function questTalk(F) { // a giver can add one job while he has nothing from them
  if (!QUEST.ready || !F || !npcOffer[F.name]) return null;
  if (QUEST.active.some(q => q.giver === F.name) || (QUEST.npcUsed[F.name] || 0) > GAME.t) return null;
  const pool = npcOffer[F.name], t = pool[(F.npcN || 0) % pool.length]; F.npcN = (F.npcN || 0) + 1;
  const q = questMake(t.type, t.kind, t.want, t.reward, t.title, t.desc, F.name, t.story, t.where); q.line = t.line;
  QUEST.npcUsed[F.name] = GAME.t + 600; acceptQuest(q); return q;
}
function drawQuests() {
  const key = QUEST.active.map(q => q.id + ':' + q.have + ':' + q.want).join('|');
  if (key === QUEST.hud) return; QUEST.hud = key;
  const box = $('quests'), list = $('questList'); if (!box || !list) return;
  box.style.display = QUEST.active.length ? 'block' : 'none';
  list.replaceChildren(...QUEST.active.slice(0, 5).map(q => {
    const row = document.createElement('div'); row.className = 'q' + (q.have >= q.want ? ' done' : '');
    const b = document.createElement('b'), s = document.createElement('span');
    b.textContent = q.title;
    s.textContent = (q.type === 'kill' ? 'Ubij: ' : 'Dostarcz: ') + q.have + '/' + q.want + ' · ' + dollars(q.reward);
    row.append(b, s); return row;
  }));
}
/* ---------------- the board under N: a row of paper cards, left to right ---------------- */
function qWhat(q) { // what the job asks for, in one short line
  const n = q.want, noun = n === 1 ? QSPEC_ACC[q.kind] : n < 5 ? QSPEC_M[q.kind] : QSPEC_GEN[q.kind];
  return (q.type === 'kill' ? 'Ubij ' : 'Dostarcz ') + (n === 1 ? '' : n + ' ') + noun;
}
const qWhere = q => q.type === 'deliver' ? (q.where || Q_WHERE_DELIVER) : '';
function drawQuestBoard() { // only the quests he has taken on, laid out left to right
  const wrap = $('qboardCards'); if (!wrap) return;
  const card = q => {
    const c = document.createElement('article'); c.className = 'qcard active';
    const tag = document.createElement('span'), h = document.createElement('h3'), rw = document.createElement('div'), what = document.createElement('p'), story = document.createElement('p');
    tag.className = 'qtag'; tag.textContent = 'PRZYJĘTE · ' + q.have + '/' + q.want;
    h.textContent = q.title;
    rw.className = 'qreward'; rw.textContent = dollars(q.reward); rw.title = 'Nagroda';
    what.className = 'qwhat'; what.textContent = qWhat(q);
    const wh = qWhere(q);
    if (wh) { const where = document.createElement('p'), wb = document.createElement('b'); where.className = 'qwhere'; wb.textContent = 'Gdzie oddać: '; where.append(wb, wh); c.append(tag, h, rw, what, where); }
    else c.append(tag, h, rw, what);
    story.className = 'qstory'; story.textContent = q.story || q.desc || ''; c.append(story); return c;
  };
  const cards = QUEST.active.map(card);
  if (!cards.length) { const p = document.createElement('p'); p.className = 'qempty'; p.textContent = 'Nie masz teraz żadnych zadań.'; cards.push(p); }
  wrap.replaceChildren(...cards); wrap.scrollLeft = 0;
}
function openQuestBoard() { QBOARD.on = true; document.body.classList.add('overlayopen'); touchCancel(); KEYS.clear(); INPUT.aim = INPUT.fire = false; drawQuestBoard(); $('qboard').hidden = false; }
function closeQuestBoard() { QBOARD.on = false; QBOARD.shut = performance.now(); document.body.classList.remove('overlayopen'); $('qboard').hidden = true; KEYS.clear(); }
/* the board itself: two posts, a plank roof and a few sheets of paper */
function buildQuestBoard() {
  if (!TOWN.list.length) return; const q = street(-7.4, -7.1), y = heightAt(q.x, q.z), g = new THREE.Group();
  BOARD.x = q.x; BOARD.z = q.z; BOARD.y = y; BOARD.yaw = q.a;
  g.position.set(q.x, y, q.z); g.rotation.y = q.a; scene.add(g); BOARD.g = g;
  const wood = woodM('#674a2f', 'P.yxz', 1, 0.8), paper = new THREE.MeshStandardMaterial({ color: 0xd9ccb0, roughness: 0.95 }), ink = new THREE.MeshStandardMaterial({ color: 0x20140b, roughness: 0.9 }), iron = new THREE.MeshStandardMaterial({ color: 0x302a24, roughness: 0.55, metalness: 0.6 });
  const box = (w, h, d, x, yy, z, m, rx = 0, rz = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, yy, z); o.rotation.x = rx; o.rotation.z = rz; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  for (const s of [-1, 1]) { box(0.10, 1.85, 0.10, s * 0.78, 0.92, 0, wood); box(0.20, 0.06, 0.28, s * 0.78, 1.86, 0, wood); }
  box(1.85, 0.92, 0.065, 0, 1.29, 0, wood);
  box(2.08, 0.075, 0.42, 0, 1.84, 0.06, wood, -0.18);
  for (const [x, w, h, rz] of [[-0.53, 0.40, 0.48, -0.035], [0.02, 0.43, 0.51, 0.025], [0.57, 0.37, 0.45, -0.02]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), paper); p.position.set(x, 1.30, 0.038); p.rotation.z = rz; p.castShadow = false; p.receiveShadow = true; g.add(p);
    for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(w * (0.55 + 0.25 * ((i * 7) % 3) / 2), 0.012), ink); l.position.set(x + (i % 2 ? 0.02 : -0.01), 1.43 - i * 0.065, 0.040); l.rotation.z = rz; g.add(l); }
  }
  const head = signText('OGŁOSZENIA', 1.10, 0.145, '#2a190d'); head.position.set(0, 1.69, 0.055); g.add(head);
  for (const s of [-1, 1]) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), iron); n.position.set(s * 0.78, 1.70, 0.052); g.add(n); }
  const a = q.a, ax = Math.cos(a), az = -Math.sin(a); COL.seg(q.x - ax * 0.9, q.z - az * 0.9, q.x + ax * 0.9, q.z + az * 0.9, 0.24, y + 1.85, 'wood');
}
function questUse(act) {
  if (CW.mode !== 'foot' || !BOARD.g) return '';
  if (Math.hypot(CW.pos.x - BOARD.x, CW.pos.z - BOARD.z) < 2.05 && Math.abs(CW.y - BOARD.y) < 1.3) {
    if (act) openShop('quests');
    return 'przeczytaj tablicę ogłoszeń';
  }
  return '';
}
function initQuests() {
  buildQuestBoard();
  if (!QUEST.offers.length) QUEST.offers = boardOffers(3);
  QUEST.ready = true; drawQuests();
}
function updateQuests(dt) {
  if (!QUEST.ready) return;
  drawQuests();
  if (QUEST.offers.length < 3 && GAME.t > QUEST.boardAt) { QUEST.offers.push(pickOffer()); }
}
function questSave() { return JSON.parse(JSON.stringify({ offers: QUEST.offers, active: QUEST.active, done: QUEST.done.slice(-60), seq: QUEST.seq, npcUsed: QUEST.npcUsed, boardAt: QUEST.boardAt })); }
function questLoad(s) {
  QUEST.offers = []; QUEST.active = []; QUEST.done = []; QUEST.seq = 0; QUEST.npcUsed = {}; QUEST.boardAt = 0;
  if (s && typeof s === 'object') {
    const known = [...QOFFERS.map(t => ({ title: t[4], story: t[6], where: t[7] })), ...Object.values(npcOffer).flat().map(t => ({ title: t.title, story: t.story, where: t.where }))];
    const fix = q => { if (!q || typeof q !== 'object' || !Object.hasOwn(QSPEC, q.kind) || (q.type !== 'kill' && q.type !== 'deliver')) return null; const title = String(q.title || QSPEC_M[q.kind]), ref = known.find(t => t.title === title); return {
      id: String(q.id || qid()), type: q.type, kind: q.kind, want: Math.max(1, Math.min(20, +q.want || 1)), have: Math.max(0, Math.min(20, +q.have || 0)),
      reward: Math.max(0, +q.reward || 0), title, desc: String(q.desc || ''), giver: String(q.giver || 'Tablica'), story: String(q.story || ref?.story || ''), where: q.type === 'deliver' ? String(q.where || ref?.where || Q_WHERE_DELIVER) : '', when: +q.when || 0
    }; };
    QUEST.offers = (Array.isArray(s.offers) ? s.offers : []).map(fix).filter(Boolean).slice(0, 6);
    QUEST.active = (Array.isArray(s.active) ? s.active : []).map(fix).filter(Boolean).slice(0, 8);
    QUEST.done = (Array.isArray(s.done) ? s.done : []).slice(-60);
    QUEST.seq = Math.max(0, +s.seq || 0); QUEST.npcUsed = s.npcUsed && typeof s.npcUsed === 'object' ? s.npcUsed : {}; QUEST.boardAt = +s.boardAt || 0;
  }
  if (!QUEST.offers.length && !QUEST.active.length) QUEST.offers = boardOffers(3);
  QUEST.ready = true; QUEST.hud = ''; drawQuests();
}
/* the board uses the shop panel that is already there */
SHOP_TEXT.quests = ['Tablica ogłoszeń', 'Zlecenia od mieszkańców Suchego Potoku. Roboty płatne od sztuki: przyjmij i wykonaj, a zapłata przyjdzie od razu.'];
SHOP_ROWS.quests = () => {
  const rows = [];
  if (QUEST.active.length) rows.push(['Przyjęte zadania', QUEST.active.map(q => q.title + ': ' + q.have + '/' + q.want).join(' · '), ['W trakcie', false, null]]);
  for (const q of QUEST.offers) rows.push([q.title, q.desc + ' Nagroda: ' + dollars(q.reward) + '.', ['Przyjmij', true, () => acceptQuest(q)]]);
  if (!QUEST.offers.length) rows.push(['Brak nowych ogłoszeń', 'Zajrzyj tu później, ludzie przynoszą nowe roboty.', ['Zamknij', true, null]]);
  return rows;
};
