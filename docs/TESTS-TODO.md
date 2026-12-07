# Testy do zrobienia

Testy ręczne autora. Zaliczony test oznacz `[x]`, a Claude przeniesie go do `TESTS-DONE.md`.
Aplikacja lokalnie: `pnpm dev`, adres http://localhost:7227.

## Faza 5 (M5) - przed merge `phase-5` do `main`

### Eksport do Markdowna

- [ ] "Pobierz jako Markdown" na stronie **roku** pobiera `marginalia-raport-RRRR.md` z tymi samymi danymi co strona (podsumowanie, "Najlepsze w kategoriach", rozkład ocen, tagi); na stronie **miesiąca** pobiera `marginalia-raport-RRRR-MM.md` z danymi tego miesiąca.
      Uwaga autora (2026-12-08): w pobranym raporcie nie było danych ze strony ("Najlepsze w kategoriach", rozkład ocen pusty).
      Sprawdzone przez Claude na bazie testowej: plik roczny ma te same dane co strona. Do ponownego sprawdzenia: nazwa i data pobranego pliku (przeglądarka zapisuje kolejne pobrania jako `... (1).md`), rok i miesiąc w nagłówku pliku.

## Backlog (odłożone przez autora)

- [ ] Telefon 390 px: raporty miesięczny i roczny czytelne, bez przewijania w bok; wykresy mają poziome etykiety miesięcy (odłożone 2026-12-08).
- [ ] Bez JavaScriptu: formularz wyszukiwarki, przełącznik zakresu i link "Starsze" na osi czasu działają.
- [ ] Telefon 390 px: menu-szuflada otwiera się i zamyka, po wybraniu linku się zamyka.
- [ ] Telefon 390 px: `/search` i `/timeline` są czytelne, bez przewijania w bok.
- [ ] Safari na iPhonie (testy e2e sprawdzają tylko Chromium).
- [ ] Faza 3: autostart Docker Desktop w `SKRYPTY\start.bat docker`.
- [ ] Obraz Dockera z kodem M4 startuje, a po migracji bazy (`pnpm db:migrate`, migracja 0003) działa `/search`.
