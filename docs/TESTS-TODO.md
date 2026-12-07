# Testy do zrobienia

Testy ręczne autora. Zaliczony test oznacz `[x]`, a Claude przeniesie go do `TESTS-DONE.md`.
Aplikacja lokalnie: `pnpm dev`, adres http://localhost:7227.

## Faza 4 (M4) - przed merge `phase-4` do `main`

### "Moje dzieła" / "Wszystkie dzieła"

- [ ] Filtry, sortowanie i "Kafelki / Tabela" działają w obu widokach; przy zmianie zakładki filtry zostają.
      Uwaga autora: w "Wszystkie dzieła" nie ma sortowania, a w filtrach są tylko tagi (np. brak statusu).
      Do decyzji autora, czy to zmieniamy.

### Wyszukiwarka (`/search`)

- [ ] Pola "Kategoria", "Tagi" i "Status" są w jednej linii (opis tagów jest teraz pod polem).

## Backlog (odłożone przez autora 2026-12-07)

- [ ] Bez JavaScriptu: formularz wyszukiwarki, przełącznik zakresu i link "Starsze" na osi czasu działają.
- [ ] Telefon 390 px: menu-szuflada otwiera się i zamyka, po wybraniu linku się zamyka.
- [ ] Telefon 390 px: `/search` i `/timeline` są czytelne, bez przewijania w bok.
- [ ] Safari na iPhonie (testy e2e sprawdzają tylko Chromium).
- [ ] Faza 3: autostart Docker Desktop w `SKRYPTY\start.bat docker`.
- [ ] Obraz Dockera z kodem M4 startuje, a po migracji bazy (`pnpm db:migrate`, migracja 0003) działa `/search`.
