/* =====================================================================
   Trade in Suchy Potok: the gunsmith, the bank, the bar and the merchant share one panel (#shop).
   The cabin keeps only a rack for the guns he already owns.
   PURSE.bank = money in the bank, PURSE.kit = bandages; both are saved with the rest of the purse.
   ===================================================================== */
const SHOP = { kind: 'rack', tick: 0, trade: 'kupca w Suchym Potoku' };
const MARKET_R = 36, atMarket = p => { const B = lotOf('trade'); return !!B && Math.hypot(p.x - B.x, p.z - B.z) < MARKET_R; };
const SHOP_TEXT = {
  rack: ['Stojak z bronią', 'Broń długą nosisz na plecach, jedną naraz. Nową kupisz u rusznikarza w Suchym Potoku.'],
  guns: ['Broń i amunicja', 'Broń długą nosisz na plecach, jedną naraz. Pozostałe czekają na stojaku w chacie.'],
  bank: ['Bank', 'Pieniądze w banku są bezpieczne: gdy zemdlejesz, tracisz 20% gotówki z kieszeni (najwyżej $40). Co 10 minut gry bank dopisuje 2% odsetek, najwyżej $5.'],
  bar: ['Saloon', 'Kto stawia, ten wie więcej. Plotka zaznacza na mapie miejsce, gdzie widziano zwierzynę.'],
  trade: ['Kupiec', 'Kupuję zwierzynę i skóry, które masz przy sobie, na koniu i na wozie, jeśli stoją przed sklepem.'],
  clothes: ['Sklep z ubraniami', 'Koszule, kamizelki, spodnie, chusty i kapelusze na każdą okazję. Kup nowy, a potem załóż ten, który ci się podoba.'],
};
const horseHere = () => Math.hypot(HS.pos.x - CW.pos.x, HS.pos.z - CW.pos.z) < 45;
const pay = v => { if (PURSE.money < v) return false; earn(-v); tinkSound(CW.pos); return true; };
/* every row: name, note, then up to two buttons [label, enabled, what it does] */
const SHOP_ROWS = {
  rack() {
    const own = Object.keys(ARMS).filter(id => id !== 'colt' && PURSE.own[id]); if (!own.length) return [['Stojak jest pusty', 'Nie masz jeszcze żadnej broni długiej.']];
    return own.map(id => [ARMS[id].name, ARMS[id].note, [PURSE.long === id ? 'Odwieś na stojak' : 'Weź ze stojaka', true, () => carryLong(PURSE.long === id ? '' : id)], ['Naboje: ' + (PURSE.spare[id] || 0), false]]);
  },
  guns: () => Object.entries(ARMS).map(([id, W]) => {
    const own = PURSE.own[id], have = PURSE.spare[id] || 0;
    return [W.name, W.note, [id === 'colt' ? 'zawsze przy pasie' : own ? PURSE.long === id ? 'masz na plecach' : 'czeka w chacie' : 'Kup za ' + dollars(W.price), !own && PURSE.money >= W.price, () => buy(id, 'gun')], [have >= W.max ? `Naboje: ${have}, komplet` : `${W.pack} naboi za ${dollars(W.cost)} (masz ${have})`, !!own && have < W.max && PURSE.money >= W.cost, () => buy(id, 'ammo')]];
  }),
  bank() {
    const move = v => { PURSE.bank = Math.round((PURSE.bank + v) * 100) / 100; earn(-v); tinkSound(CW.pos); }, M = PURSE.money, B = PURSE.bank;
    return [['Wpłata', 'W kieszeni: ' + dollars(M), ['Wpłać $10', M >= 10, () => move(10)], ['Wpłać wszystko', M > 0, () => move(M)]], ['Wypłata', 'Na koncie: ' + dollars(B), ['Wypłać $10', B >= 10, () => move(-10)], ['Wypłać wszystko', B > 0, () => move(-B)]]];
  },
  bar: () => [
    ['Gulasz z fasolą', 'Przywraca całe życie.', ['Zjedz za $1', PURSE.money >= 1 && CW.hp < 0.99, () => { if (pay(1)) CW.hp = 1; }]],
    ['Mocna kawa', 'Pełna stamina, a przez 3 minuty męczysz się dwa razy wolniej.', [VIT.pep > 0 ? 'Jeszcze działa' : 'Wypij za $0,50', PURSE.money >= 0.5 && VIT.pep <= 0, () => { if (pay(0.5)) { CW.stam = 1; CW.tired = false; VIT.pep = 180; } }]],
    ['Whisky', 'Trochę życia, ale przez pół minuty świat się kołysze.', ['Wypij za $0,25', PURSE.money >= 0.25 && VIT.tipsy < 20, () => { if (pay(0.25)) { CW.hp = Math.min(1, CW.hp + 0.25); VIT.tipsy = 32; } }]],
    ['Plotki przy barze', 'Barman wie, gdzie ostatnio widziano zwierzynę.', ['Posłuchaj za $0,25', PURSE.money >= 0.25, gossip]],
  ],
  trade() {
    const L = allGame(), v = gameWorth(), near = horseHere();
    return [
      ['Twoja zwierzyna', L.length ? count(L) : 'Nic nie masz na sprzedaż.', [L.length ? 'Sprzedaj za ' + dollars(v) : 'Sprzedaj', L.length > 0, sellGame]],
      ['Bandaże', 'Zamiast zemdleć, opatrzysz się sam. Najwyżej 3.', [PURSE.kit >= 3 ? 'Masz 3, komplet' : `Kup za $2 (masz ${PURSE.kit})`, PURSE.kit < 3 && PURSE.money >= 2, () => { if (pay(2)) { PURSE.kit++; savePurse(); } }]],
      ['Owies i maść dla konia', near ? 'Przywraca koniowi życie i staminę.' : 'Koń jest za daleko.', ['Kup za $1', near && PURSE.money >= 1 && (HS.hp < 0.99 || HS.stam < 0.95), () => { if (pay(1)) { HS.hp = HS.stam = 1; HS.lame = HS.tired = false; } }]],
    ];
  },
  clothes() {
    const rows = [];
    for (const part of CLOTH_PARTS) {
      const cur = clothWorn(part);
      for (const [id, V] of Object.entries(OUTFIT[part])) {
        const on = cur === id, own = clothOwned(part, id), price = V.price || 0;
        if (on) rows.push([V.name, V.note + ' Masz to teraz na sobie.', ['Założone', false]]);
        else if (own) rows.push([V.name, V.note, ['Załóż', true, () => { if (setCloth(part, id)) { leatherSound(); toast('Ubranie: ' + V.name.toLowerCase() + '.'); } }]]);
        else rows.push([V.name, V.note + ' Cena: ' + dollars(price) + '.', ['Kup za ' + dollars(price), PURSE.money >= price, () => buyCloth(part, id)]]);
      }
    }
    for (const [id, H] of Object.entries(HATS)) {
      const own = hatOwned(id), on = COW.hatId === id, price = H.price || 0, note = H.note || '';
      if (on) rows.push([H.name, note + ' Masz go teraz na głowie.', ['Na głowie', false]]);
      else if (own) rows.push([H.name, note, [id === 'brak' ? 'Zdejmij kapelusz' : 'Załóż', true, () => { if (setHat(id)) { leatherSound(); toast('Kapelusz: ' + H.name.toLowerCase() + '.'); } }]]);
      else rows.push([H.name, note + ' Cena: ' + dollars(price) + '.', ['Kup za ' + dollars(price), PURSE.money >= price, () => buyHat(id)]]);
    }
    return rows;
  },
};
function buyCloth(part, id) {
  const V = OUTFIT[part] && OUTFIT[part][id]; if (!V || clothOwned(part, id) || !pay(V.price || 0)) return;
  ((PURSE.cloth = PURSE.cloth || {})[part] = PURSE.cloth[part] || {})[id] = 1; savePurse(); setCloth(part, id); leatherSound();
  toast('Kupiono ubranie: ' + V.name.toLowerCase() + '.');
}
function buyHat(id) {
  const H = HATS[id]; if (!H || hatOwned(id) || !pay(H.price || 0)) return;
  PURSE.hats = PURSE.hats || { kowbojski: 1 }; PURSE.hats[id] = 1; savePurse(); setHat(id); leatherSound();
  toast('Kupiono kapelusz: ' + H.name.toLowerCase() + '.');
}
function gossip() { // the barman has seen a herd: it goes on the map
  const L = HERDS.filter(h => !h.rare && (h.kind === 'deer' || h.kind === 'bison') && h.m.some(A => A.state !== 'dead')); if (!L.length) { toast('Barman wzrusza ramionami: ostatnio pusto na prerii.'); return; }
  if (!pay(0.25)) return; const h = L[Math.floor(Math.random() * L.length)], A = h.m.find(a => a.state !== 'dead'); MAP.wp = { x: A.pos.x, z: A.pos.z }; SHOP.told = h;
  toast((h.kind === 'deer' ? 'Barman: widziano tam stado jeleni.' : 'Barman: pasą się tam bizony.') + ' Miejsce jest na mapie.'); closeShop();
}
const GREET = { guns: 'Witam. Czego szukasz?', bank: 'Dzień dobry. Wpłata czy wypłata?', bar: 'Siadaj. Co podać?', trade: 'Dzień dobry! Co tam masz?', clothes: 'Witam! Kapelusz, koszula czy coś na chłodne wieczory?' };
function openShop(kind = 'rack') { const who = FOLK.list.find(F => F.clerk === kind); if (who && !who.dead && SHOP.met !== kind + (GAME.t / 60 | 0)) { SHOP.met = kind + (GAME.t / 60 | 0); speak(who, GREET[kind]); } document.body.classList.add('overlayopen'); touchCancel(); SHOP.kind = kind; drawShop(); $('shop').hidden = false; GAME.started = false; GAME.shop = true; KEYS.clear(); INPUT.aim = INPUT.fire = false; if (locked()) document.exitPointerLock(); }
function closeShop() { if (!GAME.shop) return; $('shop').hidden = true; GAME.shop = false; GAME.started = true; document.body.classList.remove('overlayopen'); grabMouse(); }
function buy(id, what) {
  const W = ARMS[id]; if (what === 'gun') { if (PURSE.own[id] || !pay(W.price)) return; PURSE.own[id] = 1; PURSE.spare[id] = W.pack; carryLong(id); clankSound(CW.pos, 0.4); }
  else { const have = PURSE.spare[id] || 0; if (!PURSE.own[id] || have >= W.max || !pay(W.cost)) return; PURSE.spare[id] = Math.min(W.max, have + W.pack); savePurse(); }
}
function drawShop() {
  const el = (t, txt, cls) => { const e = document.createElement(t); if (txt) e.textContent = txt; if (cls) e.className = cls; return e; }, T = SHOP_TEXT[SHOP.kind]; $('shopTitle').textContent = T[0]; $('shopNote').textContent = T[1]; $('shopMoney').textContent = dollars(PURSE.money);
  $('shopList').replaceChildren(...SHOP_ROWS[SHOP.kind]().map(([name, note, ...btn]) => { const row = el('div', '', 'arm'), txt = el('div'); txt.append(el('b', name), el('small', note)); row.append(txt); for (const [label, on, fn] of btn) { const b = el('button', label); b.disabled = !on; if (fn) b.addEventListener('click', () => { fn(); if (GAME.shop) drawShop(); }); row.append(b); } return row; }));
}
const SHOP_ASK = { guns: 'obejrzyj broń i amunicję', bank: 'podejdź do okienka', bar: 'zamów coś przy barze', trade: 'pohandluj z kupcem', clothes: 'obejrzyj ubrania i kapelusze' };
function townUse(act) { // E at a counter, or at the merchant's game rack outside
  if (!TOWN.near || CW.mode !== 'foot') return '';
  for (const B of TOWN.rooms) {
    if (!SHOP_TEXT[B.kind]) continue; const l = toLot(B, CW.pos.x, CW.pos.z), S = B.meta.spots;
    if (Math.hypot(l.x - S.use[0], l.z - S.use[1]) < 1.35 && Math.abs(CW.y - B.cy) < 0.6) { const v = B.kind === 'trade' ? gameWorth() : 0; if (act) openShop(B.kind); return v ? 'sprzedaj zwierzynę (' + dollars(v) + ')' : SHOP_ASK[B.kind] || 'pohandluj z kupcem'; }
    if (S.rack && Math.hypot(l.x - S.rack[0], l.z - S.rack[1]) < 1.7) { const v = gameWorth(); if (v) { if (act) sellGame(); return 'sprzedaj zwierzynę (' + dollars(v) + ')'; } }
  }
  return '';
}
function updateShops(dt) {
  VIT.pep = Math.max(0, VIT.pep - dt); VIT.tipsy = Math.max(0, VIT.tipsy - dt); SHOP.tick += dt;
  if (SHOP.tick > 600) { SHOP.tick = 0; const v = Math.min(5, Math.floor(PURSE.bank * 2) / 100); if (v >= 0.01) { PURSE.bank = Math.round((PURSE.bank + v) * 100) / 100; savePurse(); toast('Bank dopisał odsetki: ' + dollars(v) + '.'); } }
}
function robbed() { const v = Math.min(40, Math.floor(PURSE.money * 0.2 * 4) / 4); if (v > 0) earn(-v); return v; } // what is missing from his pocket when he comes round
