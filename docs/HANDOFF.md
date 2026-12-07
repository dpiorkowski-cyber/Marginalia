---
status: phase-complete  # in-progress | blocked | phase-complete
phase: 5
branch: phase-5
updated: 2026-12-08 10:30
---

# HANDOFF - stan prac między sesjami

Faza N = kamień milowy MN z `docs/ROADMAP.md`, gałąź `phase-N`.

## Ostatnia sesja
- 2026-12-08: testy ręczne M5 zaliczone (`docs/TESTS-DONE.md`, telefon do backlogu). Na prośbę autora eksport ma pod
  tytułem "Wygenerowano: DD.MM.RRRR, GG:MM" (`formatDateTime` w `dates.ts`, strefa `Europe/Warsaw`), żeby odróżnić
  stare pobrane pliki. `check`, `lint`, `test` (302), `test:e2e` (9) zielone.
- 2026-12-08: punkt 6 M5. E2E `reports export to Markdown and fit the screen` (pobranie `.md` miesiąca i roku,
  brak przewijania w bok na 1280 i 390 px, eksport bez sesji -> 303 na `/login`, zły miesiąc -> 404).
  ARCHITECTURE: drzewo tras i plików. Testy ręczne M5 w `docs/TESTS-TODO.md`. `check`, `lint`, `test`,
  `test:e2e` zielone. Faza zakończona w zakresie bez zasobów autora.
- 2026-12-07: punkt 5 M5. `src/lib/server/report-markdown.ts` (w `server/`, nie w `src/lib/` jak w planie:
  używa typów repozytorium i tylko endpointów; `monthlyReportMarkdown`, `yearlyReportMarkdown`,
  `escapeMarkdown` dla tekstu użytkownika, `reportFileName`, `markdownDownloadHeaders`), endpointy
  `reports/[year]/export` i `reports/[year]/[month]/export` (`requireUser`, zły parametr -> 404,
  `attachment`), link "Pobierz jako Markdown" w `ReportNav`. Testy w `report-markdown.spec.ts` (w tym
  escapowanie linków i HTML w tytułach).
- 2026-12-07: punkt 4 M5. `chart.js` 4.6 (ADR-023), `BarChart.svelte` (dynamiczny import, tabela w
  `<details>` jako zapas), `/reports/[year]` (sumy, tabela per kategoria, dwa wykresy aktywności zamiast
  jednego z dwiema seriami - ADR-022 poprawiony, top 5, rozkład ocen, tagi, linki do miesięcy do bieżącego),
  link "Cały rok" w raporcie miesięcznym. E2E: 3 wykresy narysowane, brak błędów w konsoli (CSP).
  Zrzuty 1280 i 390 px obejrzane (poprawione: etykiety miesięcy poziomo, ciaśniejsza tabela na telefonie).
- 2026-12-07: punkt 3 M5. `/reports` (przekierowanie na bieżący miesiąc), `/reports/[year]/[month]`
  (zły parametr -> 404, bez linku w przyszłe miesiące), komponenty `ReportItemList.svelte` i
  `ReportNav.svelte` (eksport opcjonalny, dojdzie w punkcie 5), link "Raporty" w menu, teksty
  `pl.reports` (także dla raportu rocznego). `parseYearMonth`, `yearMonthOf`, `compareMonths`. E2E: raport
  bieżącego miesiąca pokazuje rozpoczęte dzieło i najdłuższy wpis. Link "Cały rok" dojdzie w punkcie 4.
- 2026-12-07: punkt 2 M5. `getYearlyReport` (sumy, liczby per kategoria, top 5 per kategoria z oceną,
  aktywność 12 miesięcy, tagi wspólne i osobiste top 10 per podejście ukończone lub aktywne, rozkład ocen
  1-10). Testy w `reports.spec.ts` (w tym izolacja: cudze tagi osobiste nigdy). `check`, `lint`, `test`
  zielone.
- 2026-12-07: punkt 1 M5. `src/lib/report-period.ts` (`parseReportYear`, `parseReportMonth`, `monthPeriod`,
  `yearPeriod`, `shiftMonth`, `monthKey`), `repo/reports.ts` (`getMonthlyReport`, `byRank`, `byDay`,
  `averageRating`; surowe SQL z parametrami, zawsze `user_id = viewer`), fixtura
  `testing/report-fixture.ts` (granice miesiąca i roku, ukryte dzieło, dane ali `household`),
  `makeExcerpt()` w `snippet.ts` (wspólne z osią czasu). ADR-022. Testy w `reports.spec.ts`,
  `report-period.spec.ts`.
- 2026-12-07: M4 zmergowane do `main` przez PR #1 (`b56df70`). Plan M5 zatwierdzony przez autora.

## Następny krok
- Autor: PR `phase-5` -> `main` i merge (testy ręczne M5 zaliczone; do rzutu oka: linia "Wygenerowano" w eksporcie).
  Następna faza: M6 (wdrożenie i dane), plan przez `/milestone`.

## Zatwierdzony plan
Plan M5 zatwierdzony przez autora 2026-12-07 razem z decyzjami 1-8 ("ok - gotuj wszystko").
M5 - Raporty. Każdy punkt to osobny commit; po każdym `pnpm check && pnpm lint && pnpm test`, ROADMAP, HANDOFF.

1. **Raport miesięczny - zapytania** (`feat: add monthly report queries`): `src/lib/server/repo/reports.ts`
   z `getMonthlyReport(db, viewerId, month)`: ukończone (po kategoriach, z oceną), rozpoczęte, porzucone,
   liczba aktywnych podejść, liczba wpisów, najdłuższy wpis, średnia ocena ukończonych, najwyżej oceniona
   pozycja. Wyłącznie `user_id = viewerId`. `src/lib/report-period.ts`: walidacja `YYYY` i `YYYY-MM`, granice
   okresu (`>= 'YYYY-MM-01' AND < następny miesiąc`). Fixtura `src/lib/server/testing/report-fixture.ts`
   (dwóch użytkowników, dane w kilku miesiącach, granice miesięcy i roku). Testy każdej miary i izolacji.
2. **Raport roczny - zapytania** (`feat: add yearly report queries`): `getYearlyReport(db, viewerId, year)`:
   liczby per kategoria (ukończone, rozpoczęte, porzucone), top 5 per kategoria, aktywność per miesiąc
   (ukończone + wpisy, 12 miesięcy także pustych), najczęstsze tagi wspólne i osobiste (top 10 każdych),
   rozkład ocen 1-10 ukończonych. Testy każdej miary; tagi osobiste innych użytkowników nigdy w wyniku.
3. **Strona `/reports/[year]/[month]`** (`feat: add monthly report page`): `load` z `requireUser`, zły
   parametr -> 404; nawigacja poprzedni/następny miesiąc i link do roku; `/reports` przekierowuje na bieżący
   miesiąc; link "Raporty" w menu; teksty w `pl.ts`. Działa bez JS, od 360 px.
4. **Strona `/reports/[year]` z wykresami** (`feat: add yearly report page with charts`): Chart.js (nowa
   zależność, ADR), komponent `src/lib/components/BarChart.svelte` (import tylko potrzebnych modułów
   Chart.js, render w `onMount`); pod każdym wykresem tabela z tymi samymi liczbami (bez JS i dla czytników
   ekranu). Linki do 12 miesięcy, poprzedni/następny rok.
5. **Eksport do Markdowna** (`feat: export reports to markdown`): `src/lib/report-markdown.ts` (czyste
   funkcje `monthlyReportMarkdown`, `yearlyReportMarkdown`, escapowanie znaków Markdowna w tytułach) +
   `routes/(app)/reports/[year]/export/+server.ts` i `[year]/[month]/export/+server.ts`
   (`text/markdown; charset=utf-8`, `Content-Disposition: attachment`, `requireUser`). Testy buildera.
6. **E2E i 390 px** (`test: cover reports end to end`): w `smoke.spec.ts` raport miesięczny pokazuje
   ukończone dzieło, raport roczny ma wykres (canvas) i tabelę, eksport zwraca plik `.md`; brak poziomego
   przewijania na 390 px. ARCHITECTURE: drzewo tras (`reports/`, `mine/`, `catalog/` zamiast `c/[slug]`).

Migracje: brak (raporty liczone zapytaniami, DATA_MODEL "Reguły raportów").

**Decyzje do akceptacji autora:**
1. **Ukryte dzieła** (`deleted_at`) liczą się w raportach (to moje podejścia), tytuł bez linku.
2. **Top 5 i "najwyżej oceniona"**: tylko ukończone **z oceną**; kolejność `rating DESC, finished_on DESC`,
   remis dalej po tytule. Bez ocen sekcja pokazuje "brak ocenionych".
3. **Najdłuższy wpis** = najdłuższa treść (`length(body_md)`) z wpisów w miesiącu; link do strony podejścia,
   pokazany skrót tekstu (jak na osi czasu), nie cały Markdown.
4. **Najczęstsze tagi**: liczone per podejście (ukończone w okresie lub aktywne w okresie, każde raz), dwie
   osobne listy: wspólne i osobiste, po 10, remis po nazwie.
5. **Aktywność per miesiąc**: dwa słupki obok siebie (ukończone, wpisy), bo skale się różnią; rozkład ocen:
   10 słupków, ukończone w roku z oceną.
6. **Chart.js** jako jedyna nowa zależność; CSP bez zmian (Chart.js rysuje na `<canvas>`, style ustawia przez
   CSSOM, co CSP `style-src 'self'` dopuszcza) - sprawdzę w e2e, że w konsoli nie ma błędów CSP.
7. **Eksport do Markdowna** dla obu raportów (SPEC wymienia go przy rocznym, a kosztuje niewiele).
8. **Poza M5** (zostaje w "Pomysły / później"): skrót bieżącego miesiąca na stronie głównej.

## Blokery / do sprawdzenia przez autora
- Testy ręczne M5 (`docs/TESTS-TODO.md`), w tym Safari na iPhonie (e2e tylko Chromium).
- Po pobraniu `phase-5`: `pnpm install` (nowa zależność `chart.js`). Migracji brak.
- Backlog testów ręcznych w `docs/TESTS-TODO.md` (bez JS, telefon, Safari, Docker) - odłożony przez autora.
