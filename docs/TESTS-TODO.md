# Testy do zrobienia

Testy ręczne autora. Zaliczony test oznacz `[x]`, a Claude przeniesie go do `TESTS-DONE.md`.
Aplikacja lokalnie: `pnpm dev`, adres http://localhost:7227.

## Faza 4 (M4) - przed merge `phase-4` do `main`

### Menu: "Moje dzieła" i "Wszystkie dzieła" (zmiana z 2026-12-07)

- [ ] W menu po lewej zamiast listy kategorii są "Moje dzieła" i pod nimi "Wszystkie dzieła".
- [ ] "Moje dzieła": u góry zakładki "Wszystkie", Gry, Filmy, Filmiki, Książki, Wiersze, Inne z liczbą moich podejść; zakładka "Wszystkie" otwiera się domyślnie.
- [ ] "Wszystkie dzieła": te same zakładki z liczbą dzieł w katalogu, widać też dzieła dodane przez innych.
- [ ] Filtry, sortowanie i "Kafelki / Tabela" działają w obu widokach; przy zmianie zakładki filtry zostają.

### Wyszukiwarka (`/search`)

- [ ] Status wybierany z listy rozwijanej, w obu zakresach (w "Cały katalog" filtruje po moim statusie), np. Filmy + horror + "Ukończone".
- [ ] Wyniki od najnowszych: w "Tylko moje" według ostatniej aktywności, w "Cały katalog" według daty dodania dzieła.
- [ ] Znaki specjalne w polu (`"`, `*`, `NEAR(`, `-`, `)`) nie powodują błędu.

### Oś czasu (`/timeline`)

- [ ] Przy aktywności w więcej niż 3 miesiącach pojawia się "Starsze" i ładuje wcześniejsze miesiące.
      Jak przygotować dane: w edycji podejścia ustaw datę rozpoczęcia sprzed kilku miesięcy albo dodaj wpisy
      z datami z różnych miesięcy (pole "Data" we wpisie można zmienić).

### Domownicy (dwa konta, A i B)

Sprawdzone w bazie 2026-12-07: oba podejścia konta "test" mają widoczność "Tylko ja", więc FurrPuff nic od
niego nie widzi; to zgodne z regułami. Udostępnia się całe podejście: strona podejścia, "Edytuj podejście",
"Widoczność: Domownicy". Wpis "Domownicy" w prywatnym podejściu zostaje prywatny.

- [ ] Konto A zmienia widoczność podejścia na "Domownicy" i dodaje wpis z widocznością "Domownicy": B widzi podejście i wpis na karcie dzieła w sekcji "Domownicy".
- [ ] Prywatne podejście i prywatne wpisy A są niewidoczne dla B (karta dzieła, wyszukiwarka, oś czasu).
- [ ] Wpis "Domownicy" w prywatnym podejściu A jest niewidoczny dla B.
- [ ] Odwrotnie: "test" widzi na karcie "Enshrouded" podejście FurrPuff i wpis "dobre" (oba "Domownicy").

## Backlog (odłożone przez autora 2026-12-07)

- [ ] Bez JavaScriptu: formularz wyszukiwarki, przełącznik zakresu i link "Starsze" na osi czasu działają.
- [ ] Telefon 390 px: menu-szuflada otwiera się i zamyka, po wybraniu linku się zamyka.
- [ ] Telefon 390 px: `/search` i `/timeline` są czytelne, bez przewijania w bok.
- [ ] Safari na iPhonie (testy e2e sprawdzają tylko Chromium).
- [ ] Faza 3: autostart Docker Desktop w `SKRYPTY\start.bat docker`.
- [ ] Obraz Dockera z kodem M4 startuje, a po migracji bazy (`pnpm db:migrate`, migracja 0003) działa `/search`.
