---
status: phase-complete       # in-progress | blocked | phase-complete
phase: 4
branch: phase-4
updated: 2026-12-07 23:30
---

# HANDOFF - stan prac między sesjami

Faza N = kamień milowy MN z `docs/ROADMAP.md`, gałąź `phase-N`.

## Ostatnia sesja
- 2026-12-07: trzecia runda testów autora zaliczona (4 do TESTS-DONE). Prośba autora: filtry od razu po
  wyborze. `src/lib/submit-on-change.ts` (`requestSubmit()` w `onchange`) na listach rozwijanych i
  checkboxach statusu w `BrowseView` oraz na kategorii i statusie w `/search`; formularze z
  `data-sveltekit-keepfocus` i `data-sveltekit-noscroll`; panel filtrów nie zamyka się po wyczyszczeniu
  filtra (`bind:open`). Bez JS bez zmian (przycisk). E2E: "Mój status" bez klikania przycisku. `check`,
  `lint`, `test` (274), `test:e2e` (7) zielone.
- 2026-12-07: "Wszystkie dzieła" (decyzja autora, uzupełnienie ADR-020): filtr "Mój status" (`myStatus`,
  status ostatniego podejścia albo `none`) i sortowanie `added` (domyślne) / `title` / `year`.
  `browse-query.ts`: `MY_SORTS`, `CATALOG_SORTS`, `CATALOG_STATUSES`, `DEFAULT_SORT`, `mySortOf`,
  `catalogSortOf`; `listCatalogWorks` z `CatalogFilters`. SPEC 4.3 zaktualizowany. `check`, `lint`, `test`
  (274), `test:e2e` (7) zielone.
- 2026-12-07: druga runda testów ręcznych autora: 14 zaliczonych (w tym "Domownicy" na dwóch kontach, punkt 7
  planu) przeniesionych do `docs/TESTS-DONE.md`. Poprawka: w `/search` opis pola tagów pod polem, żeby
  "Kategoria", "Tagi" i "Status" były w jednej linii. Otwarte: uwaga autora o braku sortowania i statusu w
  "Wszystkie dzieła" (do decyzji).
- 2026-12-07: ADR-021 (decyzja autora). W prywatnym podejściu `EntryForm` nie pokazuje wyboru widoczności
  (ukryte pole z dotychczasową wartością); nad dziennikiem informacja i przycisk "Udostępnij podejście
  domownikom" (akcja `?/share`, `shareEngagement` w `repo/engagements.ts`, tylko właściciel, test w
  `engagements.spec.ts`). Pomysł z "Pomysły / później" zrealizowany. Testy ręczne dopisane do TESTS-TODO.
- 2026-12-07: punkt 9 (ADR-020). Menu: "Moje dzieła" (`/mine/[[slug]]`) i "Wszystkie dzieła"
  (`/catalog/[[slug]]`), zakładki kategorii z licznikami ("Wszystkie" domyślna), wspólny `load`
  (`src/lib/server/browse-page.ts`) i widok (`BrowseView.svelte`); `parseBrowseQuery(params, scope)` bez
  `?scope=`; `listMyEngagements`/`listCatalogWorks` z `categoryId = null` i nazwą kategorii;
  `countCatalogWorksByCategory`; `/c/[slug]` = przekierowanie 301 (`+server.ts`). SPEC 4.3 zaktualizowany.
  `check`, `lint`, `test` (270), `test:e2e` (7) zielone.
- 2026-12-07: punkt 8. `SearchQuery.status` (jeden, lista rozwijana w obu zakresach; w "Cały katalog" przez
  `exists` na moich podejściach), kolejność od najnowszych (`lastActivity` eksportowane z `browse.ts`,
  `works.created_at` w katalogu), kategorie do formularza z `load` strony (nie z menu). ADR-018 uzupełniony.
  `check`, `lint`, `test` (268) zielone.
- 2026-12-07: testy ręczne autora sprawdzone (8 zaliczonych w `docs/TESTS-DONE.md`, odłożone w backlogu
  `docs/TESTS-TODO.md`). "Domownicy nie działa": w bazie oba podejścia konta "test" mają widoczność "Tylko
  ja", więc zgodnie z regułami nic nie widać; uwaga autora o UX zapisana w TESTS-TODO. Autor dopisał punkty
  8 i 9 planu.
- 2026-12-07: punkt 6 M4. `@playwright/test` 1.65 (ADR-019), `playwright.config.ts` (projekty `desktop` i `phone` 390 px w Chromium, serwer: `pnpm build` + `tests/e2e/setup-db.ts` + `node build` na 7237 z bazą w katalogu tymczasowym), `tests/e2e/smoke.spec.ts`: logowanie, dodanie dzieła, "Dodaj do mojego dziennika", wpis, widok kategorii, wyszukanie bez polskich znaków (tytuł i notatka), oś czasu, znaki specjalne, cudza notatka niewidoczna, szuflada menu na telefonie i brak poziomego przewijania. `pnpm test:e2e`: 7 zielonych (1 pominięty: szuflada na desktopie). `check`, `lint`, `test` (267) zielone. Faza zakończona w zakresie bez zasobów autora.
- 2026-12-07: punkt 5 M4. `repo/timeline.ts` (`getTimelinePage`, `parseMonth`: zdarzenia z `UNION ALL` rozpoczęć, ukończeń/porzuceń i wpisów, wyłącznie `user_id = viewer`; po 3 miesiące z aktywnością, puste miesiące pomijane; `olderBefore` dla linku "Starsze"), strona `(app)/timeline/` (bez JS, `?before=YYYY-MM`, zły parametr = najnowsze), link w menu. Wpis pokazany jako skrót tekstu (bez Markdownu, maks. 200 znaków). Testy w `timeline.spec.ts`. `check`, `lint`, `test` (267) zielone.
- 2026-12-07: punkt 4 M4. `src/lib/search-query.ts` (`parseSearchQuery`, `hasCriteria`, `searchQueryString`), `src/lib/snippet.ts` (`makeSnippet`, fragment notatki w JS), `repo/search.ts` (`search`, zakresy "tylko moje"/"cały katalog", notatki wyłącznie własne), strona `(app)/search/` (formularz GET, przełącznik zakresu jak w widoku kategorii) i link w menu. ADR-018. Testy: `search.spec.ts` (cudze notatki prywatne i `household` nigdy w wynikach, znaki specjalne, filtry, daty), `search-query.spec.ts`, `snippet.spec.ts`. `check`, `lint`, `test` (261) zielone.
- 2026-12-07: punkt 3 M4. Ręczna migracja `drizzle/0003_fts.sql` (contentless `works_fts`, `journal_fts`, triggery insert/update/delete, wypełnienie istniejących wierszy), `src/lib/server/fts.ts` (`FTS_FOLDS`, `foldForFts`, `ftsTerms`, `toFtsQuery`, `toFtsPhrase`), `suggestWorks`/`findPossibleDuplicates` na `works_fts`. Okazało się, że tokenizer nie upraszcza też "ø", "đ", "ß", więc zamiana obejmuje ten sam zestaw co `foldText()` (ADR-017). DATA_MODEL zaktualizowany. Testy w `fts.spec.ts` (w tym migracja na bazie z danymi sprzed 0003) i `works.spec.ts`. `check`, `lint`, `test` (241) zielone.
- 2026-11-14: punkt 2 M4. `src/lib/browse-query.ts` (`parseBrowseQuery`, `browseQueryString`, `hasFilters`; złe wartości -> domyślne), filtry w `listMyEngagementsInCategory` (status, tagi AND, ocena od-do, rok ukończenia; sortowanie aktywność/ocena/tytuł/data ukończenia, tytuł po polsku w JS) i tagi w `listCatalogWorks`; formularz GET w `<details>`, przełączniki zakresu i widoku (kafelki/tabela) zachowują pozostałe parametry. `check`, `lint`, `test` (227) zielone.
- 2026-11-14: punkt 1 M4. `/c/[slug]` (moje podejścia / cały katalog, `?scope=all`), `repo/browse.ts` (`listMyEngagementsInCategory`, `listCatalogWorks`), `countMyEngagementsByCategory` i `getCategoryBySlug` w `repo/categories.ts`, kategorie z licznikami w menu, `plural()` w `pl.ts`. "Ostatnia aktywność" = najpóźniejsza z dat: rozpoczęcie, zakończenie, wpis; bez nich dzień utworzenia. Testy w `repo/browse.spec.ts`. `check`, `lint`, `test` (216) zielone. Uwaga: w podzapytaniach SQL w zapytaniu jednotabelowym Drizzle nie kwalifikuje kolumn nazwą tabeli.
- 2026-11-14: M3 sprawdzone ręcznie przez autora i na `main` (ADR-013..015). Faza 3.1: migracja npm -> pnpm
  12.18.0 (ADR-016), na `main`. Gałąź `phase-4` założona z `main` (`057b41b`).
- Sprawdzone przy planowaniu M4: tokenizer FTS5 `unicode61 remove_diacritics 2` (SQLite 3.54) zdejmuje znaki
  diakrytyczne z "ż", "ó", ale **nie zamienia "ł" na "l"** ("zolw" nie znajduje "Żółw", "lodz" nie znajduje
  "Łódź"). Plan M4 rozwiązuje to w punkcie 3 (decyzja autora nr 1).

## Następny krok
- Autor: merge `phase-4` do `main` (wszystkie testy ręczne fazy 4 zaliczone 2026-12-07; w TESTS-TODO
  został tylko backlog). Następna faza: M5 (raporty), gałąź `phase-5` z `main`, plan przez `/milestone`.

## Zatwierdzony plan
Plan M4 zatwierdzony przez autora 2026-11-14 razem z decyzjami 1-6.
Każdy punkt to osobny commit; po każdym `pnpm check && pnpm lint && pnpm test`, ROADMAP, HANDOFF.

1. **Widok kategorii, wersja podstawowa** (`feat: add category view and sidebar counters`) - zaczynamy od tego,
   bo dziś nie da się wrócić do dodanego dzieła.
   - `src/lib/server/repo/categories.ts`: `countMyEngagementsByCategory(db, viewerId)`.
   - `src/lib/server/repo/browse.ts` (nowy): `listMyEngagementsInCategory(db, viewerId, categoryId, opts)` -
     moje podejścia (wiersz = podejście, także do ukrytych dzieł); `listCatalogWorks(db, viewerId, categoryId,
     opts)` - widoczne dzieła z moim ostatnim statusem, jeśli mam podejście.
   - `src/routes/(app)/c/[slug]/+page.server.ts` i `+page.svelte`: przełącznik "moje / cały katalog"
     (`?scope=mine|all`), pusty stan z linkiem "Dodaj dzieło".
   - `(app)/+layout.server.ts` + `Sidebar.svelte`: kategorie z licznikami moich podejść (wszystkie statusy).
   - `pl.ts`: teksty. Testy: liczniki i listy tylko z danych viewera, ukryte dzieła nie w katalogu, ale moje
     podejścia do nich tak.
2. **Filtry, sortowanie, kafelki/tabela** (`feat: filter and sort the category view`): parametry w query
   string walidowane zod (`src/lib/browse-query.ts`, wspólne dla strony i testów): status (wiele), tagi wspólne
   AND, ocena od-do, rok ukończenia, sortowanie (ostatnia aktywność / ocena / tytuł / data ukończenia),
   `view=tiles|table`. Formularz GET (działa bez JS). W "cały katalog" działają tylko tagi, tytuł i sortowanie
   po tytule (pozostałe dotyczą podejść). Testy: każdy filtr, AND tagów, złe parametry -> wartości domyślne.
3. **FTS5** (`feat: add full-text search tables`): ręczna migracja `drizzle/0003_fts.sql`
   (`pnpm db:generate --custom --name fts`), `works_fts` i `journal_fts` z triggerami i wypełnieniem
   istniejących wierszy; `src/lib/server/fts.ts`: `foldForFts()` i `toFtsQuery()`. `suggestWorks` i
   `findPossibleDuplicates` przechodzą na `works_fts` (konsekwencja ADR-012). ADR o ręcznej migracji.
   Testy: "zolw" -> "Żółw", "lodz" -> "Łódź", prefiks, znaki specjalne (`"`, `*`, `-`, `(`, `NEAR`, `OR`,
   pusty tekst) bez błędu, triggery po insert/update/delete.
4. **`/search`** (`feat: add search page`): `src/lib/server/repo/search.ts` + `(app)/search/`: pole tekstowe,
   filtry (kategoria, tagi AND, status, ocena, zakres dat), zakres "tylko moje" (domyślnie) / "cały katalog";
   wyniki pogrupowane po dziele, z dopasowanym fragmentem mojej notatki. Notatki przeszukiwane wyłącznie
   własne (`journal_entries.user_id = viewerId`) w obu zakresach. Link w menu. Testy: cudze notatki
   (prywatne i `household`) nigdy w wynikach, kryteria akceptacji M4.
5. **`/timeline`** (`feat: add activity timeline`): `repo/timeline.ts` + `(app)/timeline/`: moje zdarzenia
   (rozpoczęcie, ukończenie/porzucenie, wpis) pogrupowane po miesiącach, po 3 miesiące z aktywnością na
   stronę, link "Starsze" (`?before=YYYY-MM`, bez JS). Link w menu. Testy: grupowanie, stronicowanie,
   tylko moje dane.
6. **Playwright** (`test: add end-to-end smoke test`): `@playwright/test` (nowa zależność, ADR),
   `playwright.config.ts` (projekty: desktop Chromium + telefon 390 px), serwer na porcie 7237 z bazą
   tymczasową (global setup: migracje, seed, dwóch użytkowników), `tests/e2e/smoke.spec.ts`: logowanie,
   dodanie dzieła, "Dodaj do mojego dziennika", wpis, dzieło w widoku kategorii, wyszukanie bez polskich
   znaków, oś czasu, menu-szuflada na telefonie. Skrypt `test:e2e` = `playwright test`; przeglądarka:
   `pnpm exec playwright install chromium`.
7. Ręczny test "Domownicy" na dwóch kontach - autor (Blokery).

Dopisane przez autora 2026-12-07 po testach ręcznych:

8. **Wyszukiwarka** (`feat: refine search status filter and order`): status jako lista rozwijana (jeden
   status), widoczna w obu zakresach ("Cały katalog": dzieła, do których mam podejście z tym statusem);
   wyniki od najnowszych ("Tylko moje": ostatnia aktywność pasujących podejść, "Cały katalog": data dodania
   dzieła).
9. **Menu "Moje dzieła" / "Wszystkie dzieła"** (`feat: replace sidebar categories with my and all works`):
   w menu zamiast kategorii dwa linki; strony `/mine/[[slug]]` i `/catalog/[[slug]]` z zakładkami kategorii
   u góry (pierwsza "Wszystkie", domyślna) i licznikami (moje podejścia / dzieła w katalogu); filtry jak w
   widoku kategorii, zachowywane przy zmianie zakładki; `/c/[slug]` przekierowuje. Aktualizacja SPEC, ADR.

**Decyzje do akceptacji autora:**
1. **FTS bez "ł".** Zamiast tabel FTS external content (DATA_MODEL) - tabele **contentless**
   (`content=''`, `contentless_delete=1`), do których triggery wstawiają tekst po zamianie "ł/Ł" na "l/L";
   `toFtsQuery()` robi tę samą zamianę. Reszta diakrytyków jak w DATA_MODEL (`remove_diacritics 2`). Z FTS
   bierzemy tylko `rowid`, treść czytamy z tabel źródłowych. Aktualizacja `docs/DATA_MODEL.md` + ADR.
2. **Liczniki w menu** = liczba moich podejść w kategorii (wszystkie statusy, także do ukrytych dzieł).
3. **Filtr tagów** w M4 tylko po tagach wspólnych; tagi osobiste w filtrach -> "Pomysły / później".
4. **Zakres dat w `/search`**: podejście pasuje, gdy jego rozpoczęcie, zakończenie albo któryś mój wpis
   wypada w zakresie.
5. **Playwright** jako nowa zależność deweloperska; przeglądarka Chromium pobierana jednorazowo
   (u autora i w chmurze); `pnpm test:e2e` nie wchodzi do `check/lint/test`.
6. **Do "Pomysły / później"** (bez implementacji w M4): podpowiedź przy wpisie "Domownicy" w prywatnym
   podejściu, skrót bieżącego miesiąca na stronie głównej (SPEC 4.3; raporty to M5).


## Blokery / do sprawdzenia przez autora
Testy ręczne fazy 4 zaliczone (`docs/TESTS-DONE.md`); w `docs/TESTS-TODO.md` został backlog odłożony przez
autora (bez JS, telefon, Safari, Docker).
- Lokalna baza `data/marginalia.db` jest już po migracji 0003; `@playwright/test` i Chromium zainstalowane.
- Na innym komputerze po pobraniu `phase-4`: `pnpm install`, `pnpm exec playwright install chromium`,
  `pnpm db:migrate`.
