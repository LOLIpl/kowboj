# Kowboj — gra w przeglądarce (Three.js r170)

Gra TPP: kowboj chodzi po prerii, wsiada na konia i jeździ (stęp/kłus/galop/cwał). Wszystko jest
proceduralne, tylko kod, bez tekstur (wyjątki: nagrania w `assets/sounds/` oraz ciało konia i kowboja z Blendera w `assets/models/`). Three.js ładuje się z CDN
(jsdelivr, import map), więc pliki HTML działają po dwukliku i wymagają internetu.

## Pliki

| Plik | Rola |
|---|---|
| `index.html` | Samodzielna scena z koniem (pokaz). **Jest też źródłem silnika** — `tools/assemble.mjs` wycina z niego sekcje. Nie zmieniaj nagłówków sekcji (`/* ===...\n   Small math helpers` itd.), bo assembler ich szuka. |
| `parts/head.html` | HTML, CSS, HUD (po polsku: celownik, bębenek, trafienia), import map, presety jakości `Q`, globalne `CUR_MAT`, `BONE_COUNT`. |
| `parts/mesher.js` | Wspólne skróty (`V3`, `Q4`, `damp`, `fwd`…), próbkowanie SDF na CPU, AO, tekstura szumu `N3` + `NOISE_GLSL`, materiał „creature”, `meshModel()`, paski (`strapGeo`). |
| `parts/render.js` | Renderer, scena, kamera, niebo (`SKY_GLSL`), mgła, cienie: dwie mapy żywe i dwie zapamiętane (łatki `ShaderChunk`, `splitShadows`). |
| `parts/cowboy.js` | Kości kowboja i modele SDF części ubioru i głowy oraz ich kolory i fałdy. |
| `parts/gunmodel.js` | `noisy()` (szum na zwykłych materiałach), `GMAT`, model rewolweru `makeRevolver()`. |
| `parts/cowbuild.js` | Składanie kowboja: siatki, kapelusz, oczy, włosy, pas, ostrogi, `stowGun()`. |
| `parts/outfit.js` | Fizyka stroju (dół kamizelki, rękawy, nogawki, chusta, rondo, kabura) i kapelusze: `HATS`, `wearHat(id)`. |
| `parts/horse.js` | Maść i rzeźba konia, siodło, derka, ogłowie, `buildHorse()`. |
| `parts/land.js` | Rzeźba terenu: pasma, erozja wodna (`erode`), wygładzone drogi, krainy `desertAt`/`woodAt`/`flowAt` (0–1), `bakeLandTextures()` → `LANDTEX`. |
| `parts/ground.js` | Osiem tekstur podłoża malowanych na karcie przy starcie (`PAINT_GLSL`, `paintGround`) i materiał ziemi `terrainMaterial`. |
| `parts/scatter.js` | Co widać: `VIEW`, `scatter()` (rysuje tylko widoczne egzemplarze), `wrapField()` (drobiazgi powtarzane wokół gracza), `shadowRule()`, `updateView()`. |
| `parts/world.js` | Dalekie kafle i góry, gatunki traw i drzew, staw, kolizje `COL`, trawa, drzewa, krzewy, skały, góry, zagroda, strzelnica, biegacze; `FLOORS` i `groundAt()`. |
| `parts/house.js` | Chata z wnętrzem: `buildCabin()`, `furnish()`, bryły kolizji `solid()`, drzwi, szyby, ogień, światło wewnątrz; dalekie proxy `HOUSE.proxy` (`Q.houseLod`). |
| `parts/places.js` | Miejsca na mapie: wiatrak, wóz, obóz, kopalnia, pogorzelisko, groby, telegraf, drogowskazy, łuk skalny, iglice, saguaro, kości. `SITE` (położenie i promień), `updatePlaces()`. |
| `parts/town.js` | Wioska Suchy Potok: `LOTS` (działki), `street(s, d)`, `buildTown()`, wnętrza, kolizje, pociski, szyby, światło lamp, drzwi wahadłowe; dalekie proxy budynków (`Q.townLod`). |
| `parts/folk.js` | Mieszkańcy: `FOLK_LIST` (kto, gdzie, co mówi), ubrania, chodzenie, reakcja na broń, `folkUse()`, trafienia `hitFolk()` i ragdoll po śmierci. |
| `parts/cart.js` | Wóz do konia: `CART`, zaprzęganie, fizyczne połączenie z koniem (naciąg, reakcja), ładunek (8 sztuk), uprząż `HARNESS` z kolizją z koniem. |
| `parts/shops.js` | Cały handel: `SHOP_ROWS` (rusznikarz, bank, bar, kupiec, stojak w chacie), `openShop(rodzaj)`, `townUse()`. |
| `parts/quests.js` | Zlecenia: tablica ogłoszeń przy saloonie, zadania od mieszkańców, HUD u góry (`#quests`), wiersz `SHOP_ROWS.quests`, zapis `questSave()`/`questLoad()`. |
| `parts/motion.js` | IK, chody i fizyka konia, ruch kowboja, jazda, wodze (Verlet). |
| `parts/mount.js` | Wsiadanie i zsiadanie: klatki kluczowe `MOUNT`/`DISMOUNT`, chwyty `GRIP`, `updateMount()`. |
| `parts/gun.js` | Cząsteczki, puszki/butelki/tarcze, `trace()`, strzał, trafienia, przeładowanie, poza ręki z bronią. |
| `parts/arms.js` | Broń: tabela `ARMS`, modele karabinów i dubeltówki, zmiana i noszenie na plecach, stojak w chacie (`buildRack`, tylko własna broń), portfel `PURSE` (też `bank`, `kit`). |
| `parts/touch.js` | Fizyka kontaktu: tarcze (`hitPlate`, `bodyPlate`), meble (`MOVERS`), kopanie puszek, ręka na przeszkodzie. |
| `parts/animals.js` | Zwierzęta: modele SDF (jeleń, zając, kojot, bizon, widłoróg, pancernik), szkielety, AI, chody, trafienia, upadek, ptaki; LOD `near`/`far` i futro wg `Q.animFar`/`Q.furFar`. |
| `parts/hunt.js` | Po strzale: rany i krew na zwierzęciu, ślady i kałuże na ziemi, noszenie zdobyczy, troczenie do siodła, ceny i sprzedaż. |
| `parts/bigfoot.js` | Wielka Stopa (`KIND.foot`): model, futro, chód, upadek, ślady stóp, rzadkie pojawianie się. |
| `parts/vitals.js` | Życie i stamina kowboja i konia: `harm()`, `tire()`, odpoczynek, omdlenie i pobudka pod chatą, wskaźniki. |
| `parts/map.js` | Mapa malowana raz z terenu (`paintMap`), okrągła w rogu (`drawMini`) i duża pod N (`openMap`/`drawMap`), znacznik celu `MAP.wp`. |
| `parts/save.js` | Nowa gra, zapis i wczytanie: `snapGame()`, `applyGame(s)`, `saveGame(miejsce)`, `loadGame(miejsce)`, autozapis. |
| `parts/voice.js` | Język i głos mieszkańców: `gabLine()`, `gabble()` (synteza mowy, czyste funkcje). |
| `parts/sound.js` | Dźwięk (WebAudio): nagrania przez `sample(grupa, …)`, a gdy ich brak, synteza; mowa mieszkańców `speak()`. |
| `parts/post.js` | Post-process: AO w dwóch skalach, głębia ostrości, mgła wolumetryczna, bloom, korekcja obrazu, `render()`. |
| `parts/game.js` | Sterowanie, kamera, słońce, HUD, pętla, `main()`, `window.__game`. |
| `kowboj.html` | **Plik wynikowy — nie edytuj ręcznie.** Budowany przez `npm run build`. |
| `assets/menu.jpg` | Zdjęcie z gry — tło menu i ekranu ładowania; assembler osadza je w `kowboj.html` jako base64. |
| `assets/sounds/` | Nagrania CC0 (autorzy w `CREDITS.md`). Grupy i początki nazw plików: `SOUNDS` w `tools/assemble.mjs`; osadzane jako base64, limit 3 MB. Długie nagrania (`wiki_*`, grupy `raw*`) gra tnie na fragmenty po wczytaniu według `CUTS` w `parts/sound.js` (strzały, rżenie, bizon, kopyta na trawie i drodze). |
| `assets/models/*.bin` | Modele z Blendera (koń, głowa, koszula, dżinsy, kamizelka, buty, rękawice, chusta): pozycje, trójkąty, wagi kości, AO, numer części. Osadzane jako base64 w `BAKED`. Autorzy w `assets/models/CREDITS.md`. `w_*.bin` = budynki, przedmioty i wóz (wypalone światło w wierzchołkach), `ludzie.bin` = ciało mieszkańca. |
| `blender/` | `kowboj.blend`, `kon.blend` (siatki + szkielet o nazwach kości z gry), `eksport.py` (Blender → `assets/models`), `wioska.blend` (podgląd budynków), `skrypty/` (jak modele powstały; stare ścieżki wskazują na folder tymczasowy, ale `wioska.py`, `wioska_lib.py` i `ludzie.py` działają). |
| `tools/assemble.mjs` | Składa `kowboj.html` = head + sekcje z `index.html` + parts. |
| `tools/gtest.mjs`, `tools/scenario.json` | Test bez interakcji przez `window.__game` + zrzuty ekranu. |
| `tools/itest.mjs` | Test prawdziwego sterowania (klik, mysz, klawisze) na działającej pętli. |

## Praca

```
npm install          # tylko playwright do testów
npm run build        # po każdej zmianie w parts/ lub index.html
npm run serve        # w osobnym terminalu
npm run test         # zrzuty do shots/ (utwórz folder shots/ wcześniej)
```
Repozytorium git: gałąź `main`, bez zdalnego; `kowboj.html` też jest w repozytorium, więc buduj przed zapisem.
Po zmianach zawsze: build → test → obejrzyj zrzuty i sprawdź konsolę (`[pageerror]`, `[error]`).
`?q=low|medium|high` w adresie wybiera jakość (low buduje się najszybciej — dobre do iteracji). W testach URL bez `.html` (`/kowboj?q=…`), bo `npx serve` przekierowuje `kowboj.html` → `kowboj` i gubi `?q=`.

## Architektura silnika

1. **Modele jako SDF.** Ciało składa się z prymitywów: `Ell(c, r, k, bone, axes?, op?)`,
   `Cone(a, b, r1, r2, k, bone, squash?)`, `Loft(...)`, `Hoof(...)`, `HalfBelow(...)`.
   Łączone smooth-min (`k` = promień łączenia), `op = 1` odejmuje.
   Każdy prymityw ma kość (`bone` lub `boneFn(t)` dla loftów) i tag materiału `CUR_MAT`.
2. **Próbkowanie na CPU.** `sampleField()` liczy siatkę wokseli tylko w pobliżu powierzchni (bez długiej
   kompilacji shadera na Windows/ANGLE). Każdy prymityw ma funkcję `js(x, y, z)`; własne kształty: `pushPrim({op, k, bone, js}, min, max)`.
3. **Siatka.** `surfaceNets()` → `taubinSmooth()` → normalne → `bakeAO()`. Opcja `displace` dodaje fałdy/rzeźbę.
4. **Skinning.** `skinAt()` — wagi z odległości do prymitywów każdej kości; zapisuje też najbliższy prymityw
   (`NEAR_PRIM`), którego `mat` decyduje o kolorze/materiale wierzchołka.
5. **Kolor/materiał na wierzchołek.** Funkcje `color*` zwracają kolor, roughness, sheen, metalness, maskę oddechu i typ
   mikroreliefu (`0` sierść, `1` bawełna, `2` skóra, `3` skóra ludzka, `4` gładki, `5` dżins, `6` filc, `7` kopyto, `8` wełna).
   Shader: `makeCreatureMaterial()`.
6. **Włosie.** `buildHair()` w `index.html` — grzywa, grzywka, ogon, rzęsy jako zwężane wstążki ze skinningiem.

Kowboj to kilka osobnych modeli (`SHIRT_M`, `VEST_M`, `JEANS_M`, `BOOTS_M`, `GLOVES_M`, `HEAD_M`, `SCARF_M`, `HOLSTER_M`)
na wspólnym szkielecie. Globalne `prims/lofts/BONE_DEFS/BI` przełącza `useModel(M)`; wszystko, co woła `sdfJS`, `skinAt`,
`marchToSurface`, działa na **aktualnym** modelu.

**Modele z Blendera.** `meshModel(..., {baked: 'nazwa'})` bierze siatkę z `BAKED` (`bakedModel()` w `mesher.js`) zamiast liczyć SDF; kolory, materiał i animacje są te same co dla SDF.
Na Wysokiej i Ultra `loopSubdivide()` zagęszcza siatkę (`Q.sub`; `dense: true` to wyłącza), `fine` dodaje drobną rzeźbę. W funkcjach `color*` `q.tag` to numer części (kołnierz, podeszwa, obcas…), −1 dla SDF.
`?sdf` w adresie włącza stare modele SDF. Kabura, siodło i dzikie zwierzęta nadal są z SDF.
Zmiana modelu: popraw `.blend` (nie zmieniaj nazw kości ani własności `gra`), zapisz, potem `blender -b kowboj.blend -P eksport.py` w folderze `blender/` i `npm run build`.
Budynki: zmień `blender/skrypty/wioska.py`, potem w `blender/skrypty` `blender -b --factory-startup -P wioska.py -- saloon` (same wybrane; `szybko` = szkic; bez nazw wszystko, ok. 2 min, i zapis `wioska.blend`). `wioska.blend` jest wynikiem skryptu, ręczne zmiany w nim nie trafią do gry.
Ludzie: w `blender/` `blender -b kowboj.blend -P skrypty/ludzie.py`.

## Konwencje (łatwo się pomylić)

- Metry. **+x = przód, +y = góra, +z = prawa strona** (koń i kowboj). Strona L = −z.
- `Ell(c, r, k, bone, axes)`: `r[i]` to promień wzdłuż `axes[i]`. `basis(primary, hint)` zwraca
  `[primary, ~hint, cross]` — pierwszy promień idzie wzdłuż `primary`. (Zamiana kolejności dała kiedyś 13-cm guz na przedramieniu.)
- Kości mają tożsamościową rotację spoczynkową; `rotation.z` = pochylenie w płaszczyźnie strzałkowej
  (dodatnie podnosi +x ku +y).
- `fwd(yaw) = (cos yaw, −sin yaw)` — tak jak `rotation.y` w Three.js.
- Grubość cienkich elementów (rondo kapelusza, uszy) ≥ 2 woksele najniższego presetu (`Q.hC`, `Q.hH`).

## Systemy gry

- **Koń** (`motion.js`): `updateHorseMotion` — przyczepność ogranicza skręt, stok zwalnia/przyspiesza, koń sam hamuje przed
  przeszkodą (`HS.refuse`), skok przez płot, lot z garbu, lądowanie; `animateHorse` — kopyta przyklejone do świata w fazie podporu.
- **Chody:** `GAITS.off` to moment LĄDOWANIA kopyt [LZ, LP, PZ, PP] (tył/przód) w cyklu; stęp i galop mają prawdziwą kolejność, galop ma nogę prowadzącą ze zmianą w locie. Stan nóg do testów: `__game.LEGS`.
- **Kowboj** (`motion.js`): `updateCowboy` (tryby `foot | mount | ride | dismount`), pęd i tarcie, zsuwanie ze stromizn,
  `poseFoot`, `poseRide`, mieszanie póz przy wsiadaniu. `poseGunArm` (`gun.js`) nakłada rękę z bronią na obie pozy.
- **Krok kowboja:** tabele `GAIT.walk`/`GAIT.run` w `motion.js` to kąty uda, kolana i podeszwy w cyklu (dane z analizy chodu człowieka). `CW.phase` to faza lewej nogi (0 = pięta dotyka ziemi), prawa jest o pół cyklu dalej; `dutyOf` = udział podporu, `cadenceOf` = kroki. Stopa w podporze stoi w świecie, lot liczy się z kątów, a różnice (skręt, zmiana tempa) gasną w `F.r`. Przy chodzie bokiem miednica skręca w stronę ruchu (`CW.legY`), a ponad 90° faza biegnie wstecz. Kowboj idzie tam, gdzie patrzy: najpierw obraca ciało, tor się za nim wygina. Norma: kolano 15–20° po postawieniu stopy, ok. 10° w połowie podporu, 55–60° w locie; biodra w pionie 4–5 cm.
- **Chód mieszkańców:** `poseFolk` używa tych samych tabel przez `walkSwing()`.
- **Cofanie konia:** `HS.rev` (0–1) przełącza nogi na pary po przekątnej z krótkim krokiem; `L.cut` (skrócona poprawka kopyta) działa tylko prawie w miejscu.
- **Strój** (`outfit.js`): atrybut `aCloth` (waga, numer) i tablica `cowU.uHem` przesuwają wierzchołki: 0–11 dół kamizelki, 12–13 rękawy, 14–15 nogawki, 16–23 rondo. Końce chusty to osobna siatka Verleta w świecie (`FIT.tails`). `updateOutfit()` musi iść po pozach, a przed `render()`.
- **Kapelusze:** nowy wpis w `HATS` (z `price` i `note`). Kupuje się je i zmienia w sklepie z ubraniami (`kind: 'clothes'`, budynek `w_sklep`, krawcowa Marta): kupione lądują w `PURSE.hats`, `setHat(id)` / `hatOwned(id)` zakładają tylko posiadane, zapis w `SET.hat`. Klawisz K usunięty, w ustawieniach nie ma wyboru kapelusza.
- **Ubrania** (`outfit.js`, `OUTFIT`, `CLOTH_U`): osobno koszula, kamizelka, spodnie i chusta (`CLOTH_PARTS`, domyślne w `CLOTH_DEF`), każdy wariant ma cenę, nazwę i kolory; kupione w `PURSE.cloth`, założone w `SET.cloth` (`clothOwned`, `clothWorn`, `setCloth`, `applyCloth`). Kolory działają przez uniformy w `makeCreatureMaterial` (`uTint` mnoży kolor wierzchołka, `uFade` to kolor przetarć dżinsu, `uScarfA/B` przebarwiają wzór chusty, bo kanał G mówi, ile jest kremowych kropek). Materiały ubrań to osobne `makeCreatureMaterial({...cowU, ...})` w `buildCowboy`; węzeł chusty zmienia kolor atrybutu `color`, a luźne końce `FIT.tails` mają te same uniformy. Nowy wariant dopisz do `OUTFIT` (cena 0 = darmowy/domyślny) i nic więcej.
- **Rewolwer** (`gun.js`): stan `GUN`; pociski balistyczne sprawdzane co klatkę przez `trace()`; `impact()` zależnie od `mat`
  (`ground | water | rock | wood | tree | can | bottle | plate | pane | hide | bird`). Cele: `makeBody('can'|'bottle', x, y, z)`, `PLATES`; blaty
  (podpory dla puszek): `TABLES`. Stłuczone butelki i strącone puszki wracają po kilkunastu sekundach, gdy gracz odejdzie.
- **Broń** (`arms.js`): `ARMS[id]` = naboje, prędkość, obrażenia, rozrzut, odrzut, przeładowanie, ceny; `two` = trzymana oburącz (`poseLongGun` w `gun.js`). `GUN.id` to broń w ręku, `PURSE.long` ta na plecach,
  `GUN.rounds`/`GUN.spare` są osobne dla każdej. `selectGun(id)` zmienia, `carryLong(id)` bierze ze stojaka. Zmiana broni w trakcie `updateGun` wymaga zaczęcia funkcji od nowa (`D` i `W` są już stare).
- **Celownik:** `underCross()` szuka celu dopiero od ramienia kowboja, a `fire()` celuje z lufy dokładnie w ten punkt. `CAM.pitch` dodatni = w dół.
- **Zapis gry** (`save.js`): `localStorage` `kowboj-zapis-auto|1|2|3`, jeden JSON (`v: 1`). Autozapis co 60 s, przy pauzie i zamknięciu karty. Menu (zwykły skrypt w `head.html`, działa przed silnikiem) ustawia `window.START` (`new`, `auto`, `old` = sam dawny `kowboj-postep`, numer), a w trakcie gry woła `window.GAMEAPI`. Nowy stan gry dopisz w `snapGame()` **i** w `applyGame()` (z wartością domyślną, bo stare zapisy jej nie mają).
- **Pieniądze** (`PURSE`, `localStorage` `kowboj-postep`): stan gotówki, kupiona broń, kupione kapelusze (`PURSE.hats`) i ubrania (`PURSE.cloth`), zapas naboi, licznik upolowanych. `earn()`, `savePurse()`, `toast()`.
- **Krew** (`hunt.js`, `BLOOD_GLSL` w `mesher.js`): każde zwierzę ma własny materiał z 6 ranami w pozie spoczynkowej (`A.blood`), więc plama jedzie ze skórą; `STAINS` to plamy na ziemi.
- **Zdobycz** (`gameUse`, `BAG`, `GAME.carry`): E przy zwierzęciu bierze na ramiona, przy koniu troczy (maks. 2; zająca chowa do sakwy), G zdejmuje z konia (`unloadGame`), u kupca w wiosce sprzedaje wszystko, także z konia i wozu stojących do 36 m od sklepu (`atMarket`). W chacie nie ma handlu. Bizon i Wielka Stopa dają skórę. Więcej trafień = niższa cena.
- **Wioska** (`town.js`): środek `TOWN_AT` (`land.js`, teren wyrównany w promieniu `r0`). `street(s, d)` daje punkt przy drodze (s wzdłuż, d > 0 w prawo) i zwraca **wspólny** obiekt `ST`, więc kopiuj `{...street()}`.
  Model budynku niesie w `meta` bryły (`boxes`), podłogi, szyby i punkty (`spots`); układ lokalny przez `toLot`/`fromLot`. Otwarte: rusznikarz, bank, saloon, kupiec, stajnia; domy i kościół tylko z zewnątrz. Zwierzęta trzymają się 92 m od wioski.
- **Dźwięk wozu:** cicha pętla `cartSound()` i rzadkie stuknięcia `cartKnock()`; bez ostrych, wysokich tonów.
- **Wóz** (`cart.js`): E przy wozie zaprzęga/odpina (koń do kilku metrów), E ze zdobyczą kładzie, G zdejmuje. Zaprzężony koń: najwyżej ok. 6,4 m/s (mniej z ładunkiem), bez skoków, szersze skręty. Zwierzę na wozie ma `carried = 'cart'`. Połączenie fizyczne: dyszel do punktu na koniu (`CART.pin`) sprężyna+tlumienie daje naciąg `CART.tension` (ograniczony), wóz (`165 + 26*ładunek` kg) przyspiesza od niego, a koń czuje reakcję w `HS.speed`/`HS.vel`; koła skręcają sprężyną do kierunku geometrycznego (`CART.w`). Odpięty wóz stoi w miejscu (`v/w/tension` zerowane).
- **Uprząż** (`cart.js`, `HARNESS`, `updateHarness(dt)` w `step()`): dwa pierścienie (popręg i szeroki pas na piersi) symulowane w świecie — punkty mają sprężynę do celu przypiętego do kości (hips/spine/chest), więzy długości sąsiadów, grawitację i kolizję z bryłą tułowia (`TORSO_COLL`, 10 elipsoid w kościach). Siatka jest w `scene` (`CART.tack`, w `LIVE_FROM`), a nie pod `HORSE.group`.
- **Handel** (`shops.js`): okno sklepu zatrzymuje grę i zwalnia mysz. Sklep z ubraniami (`kind: 'clothes'`) sprzedaje kapelusze i wszystkie części ubrania (`SHOP_ROWS.clothes`, `buyHat`, `buyCloth`). Omdlenie zabiera 20% gotówki (maks. $40, `robbed()`), pieniądze w banku są bezpieczne; odsetki 2% co 10 min (maks. $5). Bandaż z plecaka zużywa się zamiast omdlenia.
- **Zlecenia** (`quests.js`): tablica przy saloonie (`street(-7.4, -7.1)`, E otwiera `openShop('quests')`) daje 3 ogłoszenia („ubij” albo „dostarcz” — liczy zabite zwierzęta i sprzedane Ruth), mieszkańcy z `npcOffer` dają własne zadanie przy rozmowie (`questTalk()`); nagroda wpada od razu (`finishQuest`). Aktywne zadania rysuje HUD `#quests` w lewym górnym rogu, a klawisz N otwiera planszę `#qboard` z kartami tylko przyjętych zleceń od lewej do prawej (tytuł, nagroda, krótki cel, jeśli jest gdzie oddać to nad opisem fabularnym, potem opis fabularny; bez myślników em). Postęp wołają `questKill()` z `fell()`/`dropBird()`, `questSold()` z `sellGame()`; zapis przez `questSave()`/`questLoad()`.
- **Głosy:** mieszkańcy mówią wymyślonym językiem jak w Simsach (`voice.js`), a polski tekst jest tylko w napisie. `gabWord()` zamienia słowo zawsze na to samo zmyślone słowo, `gabble(tekst, F.voice)` zwraca próbki 24 kHz. `F.voice` = `{ f0 (Hz), pace, tract (kobieta ok. 0,86), rough, breath, lively }`. Bez głosów systemu i bez nagrań. `speak(F, tekst)` odtwarza, `hush()` ucisza.
- **Mieszkańcy** (`folk.js`): celowanie = ręce w górę, strzał w pobliżu = kucają. Można ich postrzelić: `traceFolk()` (kapsuły kości, strefy `head`/`body`/`limb`, wywoływane z `trace()` w `gun.js`), `hitFolk()` (zdrowie `F.health`, nie `F.hp` — to pochylenie głowy; głowa prawie zawsze zabija, kończyna rani słabiej) i `killFolk()`. Ranny spacerowicz ucieka (`F.fleeT`), pozostali w pobliżu kucają. Po śmierci rusza ragdoll: 19 punktów `RAG_P` (stawy na kościach, masy, promienie), więzy `RAG_C` (odległości stawów + minimalne dla łokci/kolan), PBD w `updateRagdoll()` z grawitacją, tarciem o grunt, kolizją z bryłą tułowia i `collide()` dla głównych punktów; `ragPose()` ustawia kości wprost w świecie (g na zerze, skala osoby w `F.scale`, `F.m.frustumCulled = false` na czas nieżycia), obracając każdą kość z kierunku w pozie rest do obecnego kierunku stawu. Krew i kałuża: `bloodSpray()`, `stain()`. Martwi są pomijani w `folkUse()`, `folkCollide()`, `scareFolk()` i sklepie (krawiec milczy); `folkReviveAll()` w `applyGame()` stawia wszystkich na nogi (nowa gra/wczytanie). Przy `?sdf` ich nie ma.
- **Wielka Stopa:** stado z `rare: true` (`rareHerd`): pierwszy raz po 7 min, potem co 4 min 12% szans. Do testów: `__game.showFoot(stado, d0, d1, false)`.
- **Wsiadanie:** `CW.side` (−1 lewa, 1 prawa) wynika z miejsca, w którym stoi gracz; przy zsiadaniu z kierunku kamery (`dismountSide`).
  Najpierw dojście (`CW.mv.go`), potem tory kluczy w układzie siodła `[x przód, y góra, o na zewnątrz]`, wspólne dla obu stron; czas w sekundach, tempo w `rate`. `track()` nie przestrzeliwuje i stoi między równymi kluczami.
  `beginMove()` zamraża pozę startową (stopy zostają tam, gdzie stały), `fin` przechodzi w `poseRide`/`poseFoot`. Koń reaguje przez `HS.tugT` (przechył od ciężaru) i `HS.sagV` (ugięcie). Z ładunkiem za siodłem (`over`) zamach nogi jest wyższy.
- **Miejsca** (`places.js`): nowy punkt dopisz do `SITE` (drzewa i skały omijają promień `r`, trawa `b`), zbuduj w `buildPlaces()` przez `spot(x, z, yaw)`.
- **Kontakt** (`touch.js`): tarcza to wahadło `{a, w, tw, tv, L, m, n, o}`; dodatnie `a` wychyla ją w stronę `+n`. Pocisk (`hitPlate`) i ciało
  (`bodyPlate`, kowboj i koń) dodają pęd zgodny z kierunkiem ruchu. `MOVERS` to krzesła i wiadra, `CW.hand` kładzie dłoń na tym, co kowboj pcha.
- **Chata** (`house.js`): układ lokalny, `+x` = ściana z drzwiami (`toHouse`/`fromHouse`). `solid(..., who)`: 1 = tylko ciała, 2 = tylko pociski i kamera,
  3 = wszystko, 4 = tylko kamera, gdy gracz jest w środku. Światło wnętrza dokleja `patchIndoorLight()` do `lights_fragment_end` (musi być wywołane przed
  pierwszą kompilacją materiałów); dane drzwi, ognia i lampy idą przez `scene.fog.color`, bo mgła go nie używa. E: drzwi, naboje ze skrzyni.
- **Podłogi:** postać i przedmioty stoją na `groundAt(x, z, y)`, nie na `heightAt` (koń i zwierzęta zostają przy `heightAt`).
- **Zwierzęta** (`animals.js`): gatunki w `KIND` (prędkości, zasięg wzroku, strefa serca), szkielety `*_S`, rzeźba w `wildModels()`. Stany: `graze, alert, flee, hunt, eat,
  charge, dead`. Stada `HERDS` wracają poza widokiem gracza. Nogi liczą te same `legSpace`/`solveLeg` co u konia, więc `J0` musi mieć trzy liczby (bez z kości dostają NaN i części ciała znikają; pilnuje tego krok `bones` w `tools/scenario.json`). `traceAnimals`/`traceBirds` wołane z `trace()`, `mat` = `hide | bird`. Licznik: `GUN.kills`.
- **Zmęczenie konia:** `HS.stam` 1→0 po ok. 40 s cwału, `HS.tired` blokuje cwał do odpoczynku.
- **Życie i stamina** (`vitals.js`): `CW.hp`, `CW.stam`, `HS.hp`, `HS.stam` od 0 do 1. `harm('cow'|'horse', ile)` zadaje obrażenia (bizon, upadek, twarde lądowanie konia); przy 0 kowboj mdleje (`VIT.ko`)
  i budzi się pod chatą, a koń jest ranny (`HS.lame`, tylko stęp). Życie wraca po 7 s bez ciosu, w chacie i przy ognisku ok. 4 razy szybciej. `key()` zwraca fałsz, gdy kowboj leży.
- **Mapa** (`map.js`): północ to `−z`. Nowe miejsce dopisz do `PLACE_NAMES` (nazwa, x, z, ikona z `MAP_ICON`, strona napisu). Duża mapa zatrzymuje grę (`MAP.on`), ale nie zwalnia myszy.
- **Światło:** słońce stoi nisko (17°, `sunDir`), więc `skyBase` ma złotą stronę przy słońcu i różową za plecami; tonowanie to AgX × `EXPOSURE` (na Niskiej ACES), a mgła (`fog_fragment`, przeniesiona przed tonowanie) gęstnieje w zagłębieniach. Smugi światła (`mRay`, `mRay2`), pyłki (`setupMotes`) i filmowy kontrast są w `post.js`, więc na Niskiej ich nie ma.
- **Mgła zasięgu (optymalizacja):** `Q.fogFar` (Niska 160 m, Średnia 260, Wysoka 380, Ultra 600) domyka widok ścianą mgły (`smoothstep` 0.55–1.0 × `fogFar` w `fog_fragment`), a kolor mgły to kolor nieba tuż nad horyzontem, więc horyzont łączy się bez szwu. Dzięki temu `camera.far` = `max(260, fogFar × 1.35)`, `buildHorizon()` nie buduje pierścienia ani gór, gdy `fogFar < 900`, `updateFarLand()` nie rysuje kafelków za mgłą i dobiera LOD według `fogFar`, `updateTrees()` i `fillScatter()`/`updateScope()` obcinają zasięg do `fogFar` (nawet w lunecie). Nowy obiekt w oddali culluj po tym samym progu.
- **Cienie** (`render.js`, `updateSun` w `game.js`): jedno słońce, cztery mapy o stałej kolejności: 0 `sun` (±9 m) i 1 `sunWide` (±75 m) rysowane co klatkę, tylko z tym, co się rusza (`LIVE_FROM`: ludzie, zwierzęta, wóz, drzwi, puszki, krzesła); 2 `sunNear` i 3 `sunFar` z całą resztą, rysowane ponownie dopiero po odejściu o 7–8 m (daleka też po obrocie). Nowy ruchomy przedmiot **dopisz w `LIVE_FROM.push` w `game.js`**, inaczej jego cień zostanie w miejscu. Gdy nieruchoma rzecz zmieni kształt, ustaw `sunNear.shadow.needsUpdate = true`.
- **Krainy** (`land.js`): pustynia na południowym wschodzie, las na północnym zachodzie (za nim góry, `buildHorizon`), między nimi preria z zagrodą. Nowy obiekt rozsiewaj według `desertAt(x, z)` i `woodAt(x, z)`. `heightAt` = siatka `LAND.g` (4 m, B-spline) + drobny szum + drogi `TRAILS` (dwie).
- **Podłoże** (`ground.js`): warstwy 0 gleba, 1 sucha trawa, 2 piasek, 3 ściółka, 4 skała, 5 żwir, 6 popękana glina, 7 mech. Mieszane wysokością w `over(warstwa, rozmiar w m, ile, barwa…)`. Programy warstw kompilują się w tle od `startPainter()`.
- **`LANDTEX`:** `uA` = normalna (RG), zagłębienia (B), wysokość (A, −20…70 m; potrzebna mgle); `uB` = pustynia, las, strumienie, cień słońca z gór i drzew poza zasięgiem mapy cieni (`gBaked`). Wypiekane po posadzeniu drzew.
- **Trawy:** trzy stopnie: `GRASS` = pojedyncze źdźbła tylko przy stopach (0,55–1,45 m zanikają), `CLUMP` = kępy malowane na wygiętych kartach do ok. 30 m, `TUFT` = dalekie karty (też `SCOPE` w lunecie). Obrazek kęp `tuftTexture()` ma 4 rodzaje w poziomie i 3 wiersze: im dalej, tym grubsze i rzadsze liście (`row` w `bladeMaterial`). Gatunki w `SOD`, wybór w `sodAt()`. W `instanceMatrix`: wiersz 4 kolumn 0–2 = kolor ziemi (+2 w pierwszej = źdźbło z kłosem), `[3][3]` = numer rysunku kępy + ułamek z kolejnością przerzedzania. **Optymalizacja:** dalekie karty to jedna czworokątna billboard (`PlaneGeometry(1,1,1,1)` obracana w vertex shaderze do kamery wokół osi Y), nie 3 skrzyżowane quady — 3× mniej wierzchołków i trójkątów. Wszystkie stopnie mają `deal = true`: kolejność ze złotego podziału w ułamku `[3][3]` pozwala shaderowi przerzedzać dalsze karty (do −62% między 34 a 100 m) bez dziur — ułamek < próg widoczności. `thinChunk()` przycina liczbę kęp i zmienia siatkę na prostszą.
- **Widoczność** (`scatter.js`): duży zbiór `InstancedMesh` po wypełnieniu oddaj do `scatter(im, zasięg)`. Zmienia `count` i macierze w locie, więc nie czytaj ich jako listy wszystkich egzemplarzy. `updateView()` woła `render()`.
- **Kora:** `barkM(szczelina, płytka, ile na metr, {st, flake, depth, tint, soft, lichen})`, komórki wydłużone `st` razy wzdłuż pnia; `aB` = punkt na obwodzie w metrach + droga wzdłuż gałęzi.
- **Las:** drugi przebieg w `plantTrees()` sadzi tylko tam, gdzie `woodAt` > 0,25 (ok. 8 tys. drzew na Wysokiej), a podszyt (leszczyna, klon, jagody) jest w `plantShrubs()`.
- **Drzewa:** `updateTrees()` dzieli je na pełny model, lżejszy i obrazek; granice zależą od zbliżenia oraz limitów `Q.full3d`/`Q.mid3d`.
- **Celowanie z daleka:** `VIEW.zoom` (z pola widzenia) wydłuża wszystkie zasięgi, a `updateScope()` dosiewa trawę w kierunku lunety.
- **Pył za koniem:** `trailDust()` w `gun.js`, barwa i gęstość z `dustOf(x, z)`.
- **Głębia ostrości:** daleko (> 110 m) lekko miękko, przy celowaniu odwrotnie: dal ostra, ramię przy oku rozmyte (`uLens`).
- **Uginanie trawy:** `tread(x, z, r)` zapisuje ślad kopyta lub buta w `GRASS.uPush` (12 miejsc).
- **Klawisze:** gra zna tylko domyślne kody; `keyMap()` w `head.html` tłumaczy zmienione przez gracza (`SET.keys`), `keyName()` daje napis do HUD.
- **Świat** (`world.js`): `heightAt`, `normalAt`, `waterDepth`; kolizje `COL.circle/seg/ray` + `collide(p, r, stopy)` — przeszkoda
  niższa niż stopy nie blokuje (skoki). Trawa i teren w kaflach wokół gracza; drzewa w trzech
  poziomach: pełny model, lżejszy model 3D, billboard — odległości w `Q.treeFar`. Gatunki w `SPECIES` (kora wg atrybutu `aB` wzdłuż gałęzi).
  `plantLitter`: patyki, kłody (kolizja), pniaki, liście, kwiaty, kępy z kłosami, kamyki. Kolor ziemi pod trawą jest zapisany
  w czwartym wierszu `instanceMatrix` (dalekie kępki zlewają się z podłożem) — shader musi ustawiać `w = 1`.
- **Chody na Shift** (`HS.gear`, `HS.hold`, `INPUT.gait`), **ogon** (`updateTail`, łańcuch `TAIL`), **przeskok przez płot**
  (`tryVault`/`updateVault`, stan `CW.vault`) — w `motion.js`. `step()` dzieli zbyt długi ruch na 1–4 podkroki.
- **Menu i ustawienia:** (Kontynuuj / Nowa gra / Zapisz / Wczytaj) `#start`/`#menu` w `head.html` działa przed silnikiem; moduł czeka na `window.PLAY` (klik „Nowa gra”, „Kontynuuj” albo „Wczytaj”), dopiero
  potem buduje świat, a na końcu `enterGame()` czeka na klik. `openMenu()` w `game.js` to pauza (gra stoi, „Pauza” w `#sub`); `SET` (grafika, głośność, mysz, oś Y, FPS, klawisze) w `localStorage`. Cienie, gęstość trawy i zasięg drzew zawsze podążają za presetem jakości, a zmiana klawiszy (sterowanie) jest w ustawieniach.
  `?q=` w adresie ma pierwszeństwo przed zapisaną grafiką. Lista dalszych prac: `PROMPT.md`.
- **Kamera:** `updateCamera` (TPP, przybliżenie przy celowaniu, odrzut `CAM.kick`, kolizje).
- **Post:** `setupPost`/`render`; przy niskim FPS gra obniża rozdzielczość, a potem wyłącza efekty.
- **Debug:** `window.__game` — m.in. `GAME, HS, CW, CAM, KEYS, INPUT, GUN, BODIES, step(dt), render(), teleport(x, z)`.
  Testy zatrzymują pętlę (`GAME.paused = true`) i wołają `step()`/`render()` deterministycznie.

Uwaga: `step(dt)` wymusza `dt ≥ 1 ms` — przy `dt = 0` przyspieszenia dawały NaN i postać znikała.

## Sterowanie

WASD ruch, Shift bieg; na koniu kliknięcie Shift = galop wł./wył., przytrzymanie = cwał; Spacja skok / przeskok przez płot, E wsiądź/zsiądź/drzwi/naboje, PPM celowanie, LPM strzał, R przeładuj,
Q dobądź/schowaj, 1 rewolwer, 2 broń długa, K zmiana kapelusza, G zdejmij zwierzynę z konia, M mapa, N tablica ogłoszeń, kółko zoom, Esc menu. E służy też do podnoszenia zwierzyny, troczenia jej do siodła zakupów i sprzedaży w wiosce, rozmowy oraz zaprzęgania wozu (G zdejmuje też z wozu).
Grafikę zmienia się tylko w menu głównym (w pauzie opcje z klasą `gfx` są ukryte).

**Telefon / dotyk** (`#touch` w `head.html`, obsługa w `parts/game.js`): na dotykowych urządzeniach `body.touch` włącza lewy drążek (WASD), obrót kamery przeciągnięciem po płótnie, klaster przycisków akcji po prawej (Zdejmij, Broń, 1/2, Ładuj, Użyj, Skok, Bieg/Galop/Cwał, Cel, Strzał) i górne przyciski Mapa/Zadania/Menu. Przy dotyku `grabMouse()` nie prosi o pointer lock. Mapa: przeciąganie, szczypanie, dotknięcie stawia znacznik (`markMapAt`); karty zadań przewija przeciągnięcie. Stan `TOUCH` i `touchCancel()` są czyszczone przy otwieraniu menu/overlayów.

## Znane ograniczenia

Brak RTX (WebGL), animacje proceduralne (nie mocap), brak sterowania dotykowego, woda odbija tylko niebo (bez drzew),
najdalsze drzewa to płaskie billboardy (Wysoka > 420 m, Ultra > 900 m; w gęstym lesie bliżej), na Niskiej brak mgły wolumetrycznej i głębi ostrości.
Niska jest ustawiona pod słabsze/integracyjne GPU: brak antialiasingu, cienie 1024 bez PCF-soft, DPR 0,9, krótsze zasięgi LOD zwierząt/futra/budynków/terenu (`Q.animFar`, `Q.furFar`, `Q.townLod`, `Q.houseLod`, `Q.groundNear`). Na Niskiej trawy prawie nie ma (`Q.grass` 0,05) i nie bierze ona cieni, a drobiazgi (ściółka, krzewy, paprocie, chwasty) nie rzucają cieni (`SH_SMALL`); na Średniej trawy jest połowa dawnej gęstości. Nie testowano na prawdziwym integrze ani innych przeglądarkach.
