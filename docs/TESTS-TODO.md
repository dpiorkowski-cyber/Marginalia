# Testy do zrobienia

Testy ręczne autora. Zaliczony test oznacz `[x]`, a Claude przeniesie go do `TESTS-DONE.md`.
Aplikacja lokalnie: `pnpm dev`, adres http://localhost:7227.

## Faza 5 (M5) - przed merge `phase-5` do `main`

Jak przygotować dane: w edycji podejść ustaw daty rozpoczęcia i ukończenia w różnych miesiącach, dodaj oceny,
tagi wspólne (na karcie dzieła) i osobiste (w podejściu) oraz kilka wpisów z różnymi datami.

### Raport miesięczny (`/reports`)

- [ ] "Raporty" w menu otwiera bieżący miesiąc; "Poprzedni miesiąc" przechodzi wstecz, a "Następny miesiąc" nie pokazuje się dla przyszłych miesięcy.
- [ ] Ukończone są pogrupowane po kategoriach z datą i oceną; ukończone ostatniego dnia miesiąca jest w tym miesiącu, a pierwszego dnia następnego już nie.
- [ ] Liczby (rozpoczęte, porzucone, wpisy, aktywne podejścia) i średnia ocena zgadzają się z Twoimi danymi; średnia pomija ukończone bez oceny.
- [ ] "Najwyżej oceniona" i "Najdłuższy wpis" pokazują właściwe pozycje; tytuł prowadzi do podejścia.
- [ ] Podejścia i wpisy innego konta (także udostępnione domownikom) nie liczą się w Twoim raporcie.

### Raport roczny (`/reports/RRRR`)

- [ ] "Cały rok" z raportu miesięcznego otwiera rok; linki do miesięcy działają (przyszłe miesiące są wyszarzone).
- [ ] Tabela "Według kategorii" i "Razem" zgadzają się z danymi; "Najlepsze w kategoriach" to do 5 ocenionych, od najwyższej oceny.
- [ ] Wykresy "Ukończone", "Wpisy" i rozkład ocen pokazują słupki w dobrych miesiącach / ocenach; po najechaniu widać wartość; "Dane wykresu" rozwija tabelę z tymi samymi liczbami.
- [ ] "Najczęstsze tagi" i "Moje tagi osobiste" pokazują tagi z liczbami; nie widać tagów osobistych innego konta.

### Eksport i telefon

- [ ] "Pobierz jako Markdown" pobiera plik `marginalia-raport-RRRR-MM.md` / `marginalia-raport-RRRR.md`, który czytelnie otwiera się w edytorze (np. VS Code, podgląd Markdown).
- [ ] Telefon 390 px: oba raporty czytelne, bez przewijania w bok; wykresy mają poziome etykiety miesięcy.

## Backlog (odłożone przez autora 2026-12-07)

- [ ] Bez JavaScriptu: formularz wyszukiwarki, przełącznik zakresu i link "Starsze" na osi czasu działają.
- [ ] Telefon 390 px: menu-szuflada otwiera się i zamyka, po wybraniu linku się zamyka.
- [ ] Telefon 390 px: `/search` i `/timeline` są czytelne, bez przewijania w bok.
- [ ] Safari na iPhonie (testy e2e sprawdzają tylko Chromium).
- [ ] Faza 3: autostart Docker Desktop w `SKRYPTY\start.bat docker`.
- [ ] Obraz Dockera z kodem M4 startuje, a po migracji bazy (`pnpm db:migrate`, migracja 0003) działa `/search`.
