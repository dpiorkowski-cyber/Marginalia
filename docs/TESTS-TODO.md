# Testy do zrobienia

Testy ręczne autora. Zaliczony test oznacz `[x]`, a Claude przeniesie go do `TESTS-DONE.md`.
Aplikacja lokalnie: `pnpm dev`, adres http://localhost:7227.

## Faza 4 (M4) - przed merge `phase-4` do `main`

### "Moje dzieła" / "Wszystkie dzieła"

- [ ] "Moje dzieła": filtry (status, tagi, ocena, rok ukończenia), sortowanie i "Kafelki / Tabela" działają; przy zmianie zakładki filtry zostają.
- [ ] "Wszystkie dzieła": filtr "Mój status" (w tym "Nie w moim dzienniku") i tagi działają; przy zmianie zakładki zostają.
- [ ] "Wszystkie dzieła": domyślnie najnowsze dzieła na górze; sortowanie "Tytuł" (polskie litery, np. "Ł" po "L") i "Rok wydania" (dzieła bez roku na końcu).

### Wyszukiwarka (`/search`)

- [ ] Pola "Kategoria", "Tagi" i "Status" są w jednej linii (opis tagów jest teraz pod polem).

## Backlog (odłożone przez autora 2026-12-07)

- [ ] Bez JavaScriptu: formularz wyszukiwarki, przełącznik zakresu i link "Starsze" na osi czasu działają.
- [ ] Telefon 390 px: menu-szuflada otwiera się i zamyka, po wybraniu linku się zamyka.
- [ ] Telefon 390 px: `/search` i `/timeline` są czytelne, bez przewijania w bok.
- [ ] Safari na iPhonie (testy e2e sprawdzają tylko Chromium).
- [ ] Faza 3: autostart Docker Desktop w `SKRYPTY\start.bat docker`.
- [ ] Obraz Dockera z kodem M4 startuje, a po migracji bazy (`pnpm db:migrate`, migracja 0003) działa `/search`.
