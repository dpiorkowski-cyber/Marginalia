---
status: phase-complete  # in-progress | blocked | phase-complete
phase: 7
branch: phase-7
updated: 2026-12-16 22:30
---

# HANDOFF - stan prac między sesjami

Faza N = kamień milowy MN z `docs/ROADMAP.md`, gałąź `phase-N`.

## Ostatnia sesja
- 2026-12-16: M7 zmergowane do `main` przez autora (PR #3). Historia przepisana (`git filter-repo --mailmap`):
  adres e-mail autora zamieniony na `dpiorkowski-cyber@users.noreply.github.com` we wszystkich commitach, więc
  wszystkie SHA w tym pliku sprzed tej daty są nieaktualne. Repo na GitHubie usunięte i utworzone od nowa jako
  publiczne (bez starych PR #1-#3), gałęzie `main` i `phase-3`..`phase-7` wypchnięte, ruleset `protect-main`
  odtworzony. Lokalnie `user.email` w konfiguracji repo = adres noreply.
- 2026-12-16: punkt 6 M7. `LICENSE` (MIT, Dominik Piórkowski), `"license": "MIT"` w `package.json`, `README.md` po
  angielsku (pełne tłumaczenie instrukcji produkcyjnej), polski README przeniesiony do `README.pl.md` (linki między
  nimi). Przegląd całej historii gita: brak `.env`, baz, kluczy, tokenów i haseł poza testowymi; jedyny host to
  przykładowy `marginalia.tailnet-xyz.ts.net`. Dane prywatne: adres e-mail autora w metadanych ok. 77 commitów (do
  decyzji autora). Faza zamknięta w zakresie bez zasobów autora.
- 2026-12-16: punkt 5 M7. ADR-027, CLAUDE.md (konwencja: teksty w obu słownikach), SPEC 5 (interfejs PL i EN),
  ARCHITECTURE (sekcja "Języki (i18n)"), testy ręczne M7 w `docs/TESTS-TODO.md`, pomysły (CLI po angielsku, język
  na koncie) w ROADMAP.
- 2026-12-16: punkt 4 M7. Nazwy kategorii: `categoryLabel(t, storedName)` w `catalog.ts` tłumaczy po zapisanej
  (polskiej) nazwie, bo seed nadpisuje nazwy z `pl.catalog` przy każdym starcie; repozytoria bez zmian. Nieznana
  nazwa = jak w bazie. `fieldLabel(t, field)` przeniesione do `catalog.ts` (bez zod w kliencie). Daty:
  `formatDay(day, t)` / `formatDateTime(moment, t)` przez `t.locale.formatDay` (pl `13.11.2026`, en `13 Nov 2026`);
  karta dzieła używa `formatDay` zamiast `toLocaleDateString`. Liczby przez `t.locale.intl`. Nazwy plików:
  `t.files` (`marginalia-report-2026.md`, `marginalia-export-<login>-RRRRMMDD.json` po angielsku). Testy:
  `catalog.spec.ts`, angielski raport roczny, daty en; e2e: tytuł strony kategorii po angielsku. 332 testy + e2e
  zielone.
- 2026-12-16: punkt 3 M7. Komponenty: `const msg = $derived(messages(page.data.locale))` (nazwa `msg`, bo `t`
  było już aliasem w kilku plikach). Serwer: `messages(locals.locale)` w akcjach. `validation.ts`:
  `formSchemas(t)` (fabryka, cache per słownik) i `firstIssue(error, t)`; `parseWorkSubmission`,
  `parseEntrySubmission`, `parseExtra`, `resolveEngagementFields`, `describeChanges`, eksport raportów do Markdowna
  dostają słownik. `tags.ts` zwraca kody błędów + `tagErrorMessage(t, code)`. `error(404/403)` bez tekstu
  (`+error.svelte` dobiera tekst po statusie). `categoryLabel(t, category)` w `catalog.ts`, `fieldLabel(t, field)`
  w `catalog-fields.ts`, `t.locale.intl` (`pl-PL` / `en-GB`). CLI `create-user` zostaje po polsku. E2E: logowanie i
  menu po angielsku. `check`, `lint`, `test` (328), `test:e2e` zielone.
- 2026-12-16: punkt 2 M7. `routes/locale/+page.server.ts` (akcja POST: ciasteczko `locale` na rok, `HttpOnly`,
  `SameSite=Lax`, `Secure` wg `COOKIE_SECURE`; zły język ignorowany; powrót przez `safeRedirectTarget`; GET -> `/`),
  `/locale` w `PUBLIC_PATHS`. `LocaleSwitcher.svelte` (zwykły formularz, `aria-pressed`) w menu bocznym przy
  "Wyloguj", w górnym pasku na telefonie i na `/login`. Playwright z `locale: 'pl-PL'` (Chrome wysyła en-US). E2E:
  przełączenie bez JS z powrotem na stronę, zapamiętanie, `Accept-Language`. `test:e2e` zielone (15 + 1 pominięty).
- 2026-12-16: punkt 1 M7. `src/lib/i18n/`: `types.ts` (`Messages` = kształt `pl.ts` z literałami poszerzonymi do
  `string`), `en.ts` (podejście = "experience", domownicy = "household"), `index.ts` (`LOCALES`, `isLocale`,
  `messages`, `negotiateLocale`, `resolveLocale`, `INTL_LOCALE`: `en-GB`). Nazwy kategorii i etykiety pól przeniesione
  z `pl.seed` do `pl.catalog` (klucze = `slug` i `key` z bazy), tagi gatunkowe jako `SEED_GENRE_TAGS` w `seed.ts`.
  Nowa sekcja `locale` (teksty przełącznika). `locals.locale` w hooku, główny `+layout.server.ts` zwraca `locale`
  (typ w `App.PageData`), `<html lang="%lang%">`. Testy słowników (zgodność kluczy) i negocjacji. 325 testów zielone.
- 2026-12-16: plan M7 (wersja angielska + publiczne repo) i decyzje 1-3 zatwierdzone przez autora ("ok").
  Gałąź `phase-7` odbita od `phase-6` (M6 czeka na testy ręczne i merge do `main`).
- 2026-12-08: M6 zamknięte w zakresie bez zasobów autora (szczegóły w historii gita i ROADMAP).

## Następny krok
- Autor: testy ręczne M7 z `docs/TESTS-TODO.md` (sekcja "Faza 7").
- Następny kamień milowy: brak w ROADMAP; plan przez `/milestone` po decyzji autora (pomysły w "Pomysły / później").

## Zatwierdzony plan
Plan M7 zatwierdzony przez autora 2026-12-16 ("ok", razem z decyzjami 1-3).
M7 - Wersja angielska i publiczne repo. Każdy punkt to osobny commit; po każdym `pnpm check && pnpm lint && pnpm test`,
ROADMAP, HANDOFF.

1. **Infrastruktura i18n** (`feat: add i18n infrastructure and english dictionary`): `src/lib/i18n/en.ts` typowany
   jako `Messages` (kształt `pl.ts`, brak klucza = błąd TS), odmiana liczebników per język, `src/lib/i18n/index.ts`
   (`Locale`, `LOCALES`, `isLocale`, `messages(locale)`, `negotiateLocale(acceptLanguage)`), `locals.locale` w
   `hooks.server.ts` (ciasteczko `locale`, potem `Accept-Language`, domyślnie `pl`), `locale` w danych głównego
   layoutu, `<html lang="%lang%">`. Testy: oba słowniki, negocjacja języka.
2. **Przełącznik PL / EN** (`feat: add language switcher`): `POST /locale` (publiczne, ustawia ciasteczko na rok,
   303 z powrotem na bezpieczną ścieżkę względną), formularz w menu bocznym i na stronie logowania. E2E: przełączenie
   bez JS.
3. **Teksty w wybranym języku** (`refactor: read ui strings from the active locale`): komponenty biorą słownik z
   `page.data.locale`, serwer z `locals.locale`; schematy walidacji i komunikaty (`tags.ts`, `engagement-rules.ts`,
   `catalog-fields.ts`) budowane ze słownika przekazanego jako parametr. CLI zostaje po polsku.
4. **Dane katalogu i formaty** (`feat: localize category names and formats`): nazwy kategorii po `slug`, etykiety pól
   po `key` (w bazie zostają polskie, bez migracji), daty i liczby przez `Intl` z językiem, nazwy miesięcy, eksport
   raportu do Markdowna w wybranym języku.
5. **Dokumentacja** (`docs: document english version`): ADR-027, CLAUDE.md, SPEC, ARCHITECTURE; testy ręczne do
   `docs/TESTS-TODO.md`.
6. **Publiczne repo** (`docs: add mit license and english readme`): `LICENSE` (MIT), README po angielsku, przegląd
   historii (sekrety, dane prywatne). Zmiana widoczności repo i merge do `main` - autor.

Migracje schematu: brak.

**Decyzje (zatwierdzone):**
1. Język w ciasteczku (per urządzenie), bez kolumny w `users`; pierwsza wizyta: `Accept-Language`, domyślnie `pl`.
2. Tagi gatunkowe z seeda zostają po polsku (dane wspólne); sortowanie i normalizacja tagów też polskie.
3. Etykieta przełącznika: "PL / EN".

**Do decyzji autora przed upublicznieniem:** adres e-mail autora w ok. 70 commitach (zostawić albo przepisać
historię na adres noreply GitHuba; przepisanie zmienia SHA i wymaga force-pusha).

## Blokery / do sprawdzenia przez autora
- M7: testy ręczne w `docs/TESTS-TODO.md` (przełącznik, wszystkie ekrany po angielsku, brzmienie tłumaczeń).
- Zbudowanie obrazu arm64 przez `buildx` (np. na Mac mini lub Raspberry Pi) i uruchomienie go.
- Zbudowanie obrazu i start kontenera (migracje przy starcie): `docker compose up -d --build`, w logach "Migrations
  applied" i "Seed", potem `/healthz`.
- Przejście instalacji z README od zera, `tailscale serve` i wejście przez `*.ts.net`, zadanie backupu w cronie lub
  Harmonogramie zadań, odtworzenie z backupu na prawdziwym kontenerze (lista w `docs/TESTS-TODO.md`).
- Backlog testów ręcznych w `docs/TESTS-TODO.md` (bez JS, telefon, Safari, Docker) - odłożony przez autora.
