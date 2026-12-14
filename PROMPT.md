# Prompt na później — skopiuj wszystko poniżej linii

---

Pracujesz nad grą „Kowboj” (Three.js, folder `strona`). Najpierw przeczytaj `CLAUDE.md`. Zmieniaj tylko pliki
w `parts/`, potem `npm run build`, test, obejrzyj zrzuty i sprawdź konsolę. Priorytet: realizm. Rób zadania po kolei,
po każdym pokaż zrzut i napisz krótko, co zmieniłeś i czego nie sprawdziłeś.

## A. Dźwięki — co zostało
- Działa (paczki Kenney „Impact Sounds” i „RPG Audio”, `assets/sounds/`, `sample()`): kroki, uderzenia w drewno, ziemię, stal,
  puszki i szkło, kurek, pusty spust, skóra, skrzypienie, otwieranie i zamykanie drzwi.
- Z Wikimedia Commons (`wiki_*`, cięte przez `CUTS` w `parts/sound.js`): strzały, rżenie, bizon, kopyta.
- Brakuje nagrań: parskanie, wiatr, ptaki, ryk Wielkiej Stopy, kojot, jeleń. Freesound, autor craigsmith, CC0, wymaga konta: 479705 oddech i parskanie.
- Pobieraj dopiero po mojej zgodzie na konkretne pliki. Autorów dopisz w `CREDITS.md`.

## B. Pomysły na dalsze dopracowanie
1. Zwierzęta: picie ze stawu, ślady, trofea; swobodny upadek (teraz poza końcowa jest z góry ustalona).
2. Koń: osobne kości mięśni uda zamiast ściskania kości (`L.sq` w `animateHorse`).
3. Chata: łóżko zmienia porę dnia, zamykane okiennice, gaszona lampa.
4. Pełna bryła sztywna dla krzeseł i wiader (teraz przesuwają się i przewracają w uproszczeniu).
5. Sterowanie dotykowe i pad.
6. Kopalnia: wnętrze, do którego da się wejść głębiej, i coś wartościowego do znalezienia.
7. Wiatrak i drogowskazy reagujące na strzały; drugi zbiornik wodny dalej od chaty.

## Kiedy gotowe
- Brak `[pageerror]` i `[error]`, co najmniej 60 FPS w 1080p na RTX 4060 w trybie Wysoka.
- `tools/scenario.json` ma sceny dla nowych rzeczy, `tools/itest.mjs` przechodzi, `CLAUDE.md` jest zaktualizowany.
