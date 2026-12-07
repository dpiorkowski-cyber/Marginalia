# Testy do zrobienia

Testy ręczne autora. Zaliczony test oznacz `[x]`, a Claude przeniesie go do `TESTS-DONE.md`.
Aplikacja lokalnie: `pnpm dev`, adres http://localhost:7227.

## Faza 4 (M4) - przed merge `phase-4` do `main`

### Filtry działają od razu (zmiana z 2026-12-07)

- [ ] "Moje dzieła": zaznaczenie statusu i zmiana sortowania od razu odświeżają listę, bez "Zastosuj"; panel filtrów zostaje otwarty, strona nie skacze na górę.
- [ ] "Wszystkie dzieła": "Mój status" i sortowanie działają od razu; po powrocie do "Dowolny" panel filtrów zostaje otwarty.
- [ ] Wyszukiwarka: zmiana "Kategoria" lub "Status" od razu odświeża wyniki (z wpisanym tekstem i bez).
- [ ] Pola tekstowe (tagi, ocena, rok, daty) nadal zatwierdza się przyciskiem albo Enterem.

## Backlog (odłożone przez autora 2026-12-07)

- [ ] Bez JavaScriptu: formularz wyszukiwarki, przełącznik zakresu i link "Starsze" na osi czasu działają.
- [ ] Telefon 390 px: menu-szuflada otwiera się i zamyka, po wybraniu linku się zamyka.
- [ ] Telefon 390 px: `/search` i `/timeline` są czytelne, bez przewijania w bok.
- [ ] Safari na iPhonie (testy e2e sprawdzają tylko Chromium).
- [ ] Faza 3: autostart Docker Desktop w `SKRYPTY\start.bat docker`.
- [ ] Obraz Dockera z kodem M4 startuje, a po migracji bazy (`pnpm db:migrate`, migracja 0003) działa `/search`.
