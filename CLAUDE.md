# Marginalia - instrukcje dla Claude Code

Marginalia to samodzielnie hostowany pamiętnik kultury dla domowników: gry, filmy, filmiki, książki, wiersze i inne.
Wspólny katalog dzieł, a do tego prywatne "podejścia" każdego użytkownika z oceną 1-10, tagami i datowanym dziennikiem notatek.
Cel: raporty miesięczne i roczne, przeglądanie własnej historii i wyszukiwanie (np. "filmy horror", "książki fantasy").

## Źródła prawdy (czytaj przed pracą)
- `docs/SPEC.md` - co aplikacja robi, pojęcia, ekrany, raporty
- `docs/DATA_MODEL.md` - schemat bazy, reguły raportów, FTS
- `docs/ARCHITECTURE.md` - stack, struktura katalogów, auth, wdrożenie
- `docs/ROADMAP.md` - kamienie milowe z kryteriami akceptacji (bieżący zakres pracy)
- `docs/DECISIONS.md` - dziennik decyzji (ADR); dopisuj tu każdą istotną decyzję
- `docs/HANDOFF.md` - stan prac między sesjami (bieżąca faza, zatwierdzony plan, następny krok, blokery)
- `docs/AUTOPILOT.md` - praca w chmurze (autopilot) i konfiguracja środowiska

Jeśli kod i dokumentacja się rozjadą, zatrzymaj się i zapytaj, zamiast zgadywać.

## Stack
- Node.js 24 LTS, TypeScript (strict)
- SvelteKit 3 + Svelte 5 (runes), `@sveltejs/adapter-node`; konfiguracja kita w `vite.config.ts`, alias `#lib`
- SQLite przez `better-sqlite3` + Drizzle ORM / drizzle-kit (migracje)
- SQLite FTS5 (tabele external content + triggery)
- Tailwind CSS v4
- Walidacja: `zod`; hasła: argon2id (`@node-rs/argon2`)
- Markdown: `marked` + sanityzacja (`isomorphic-dompurify` lub `sanitize-html`)
- Wykresy: Chart.js
- Testy: Vitest (unit/integracyjne), Playwright (e2e, od M4)
- Docker Compose, obrazy multi-arch (amd64 + arm64)

## Package manager
- Ten projekt używa **pnpm**, nie npm.
- Nigdy nie używaj `npm install`, `npm ci` ani `npx`. Używaj `pnpm add`, `pnpm install`, `pnpm exec`, `pnpm dlx`.
- Lockfile: `pnpm-lock.yaml`. Nigdy nie twórz `package-lock.json`.
- Nowe zależności dodawaj jawnie przez `pnpm add` (lub `pnpm add -D` dla dev dependencies).

Instalując zależności, używaj aktualnych stabilnych wersji. Nie dodawaj nowych zależności bez potrzeby: każdą nową bibliotekę uzasadnij w `docs/DECISIONS.md`.

## Komendy
```bash
pnpm dev            # serwer deweloperski
pnpm build          # build produkcyjny
pnpm check          # svelte-check + TypeScript
pnpm lint           # ESLint + Prettier --check
pnpm format         # Prettier --write
pnpm test           # Vitest
pnpm test:e2e       # Playwright (od M4)
pnpm db:generate    # drizzle-kit generate (nowa migracja ze schematu)
pnpm db:migrate     # zastosuj migracje
pnpm db:seed        # kategorie i tagi startowe
pnpm user:create    # CLI: utworzenie użytkownika (pierwszy = admin)
```
Po każdej zmianie: `pnpm check && pnpm lint && pnpm test`. Zadanie nie jest skończone, jeśli któraś z tych komend zwraca błąd.

## Struktura (skrót, pełna w ARCHITECTURE.md)
```
src/
  lib/
    server/        # tylko serwer: db, auth, repozytoria, raporty, fts
      db/          # schema.ts, client.ts, migrate.ts, seed.ts
      auth/        # sesje, hasła, guardy
      repo/        # zapytania per domena (works, engagements, journal, tags, reports)
    components/    # komponenty UI
    i18n/          # teksty interfejsu: pl.ts (wzorzec), en.ts, index.ts (wybór języka)
    markdown.ts    # render + sanityzacja
  routes/          # strony; logika w +page.server.ts (load + form actions)
scripts/           # CLI: create-user, backup, export
data/              # baza i pliki runtime (w .gitignore)
```

## Konwencje
- Identyfikatory, kod i komentarze po angielsku. Teksty interfejsu wyłącznie przez słowniki `src/lib/i18n/` (polski
  `pl.ts` jest wzorcem, `en.ts` musi mieć te same klucze). Komponenty: `messages(page.data.locale)`, serwer:
  `messages(locals.locale)` (ADR-027). Nowy tekst = wpis w obu słownikach.
- Dostęp do bazy tylko w `src/lib/server/**`. Komponenty nigdy nie importują modułów serwerowych.
- Mutacje przez SvelteKit form actions z walidacją `zod` (progressive enhancement: formularze działają bez JS).
- Daty dnia jako tekst `YYYY-MM-DD`, znaczniki czasu jako ISO 8601 UTC.
- Id w bazie: `INTEGER PRIMARY KEY` (potrzebne do rowid w FTS5).
- Każda zmiana schematu = nowa migracja przez `db:generate`. Nigdy nie edytuj zastosowanych migracji.
- Interfejs responsywny: desktop-first, ale każdy ekran musi działać od 360 px szerokości (lewe menu jako szuflada).
- Commity w stylu Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`), małe i tematyczne.

## Bezpieczeństwo (zasady twarde)
1. **Autoryzacja na serwerze.** Każdy `load` i każda akcja sprawdza sesję (`locals.user`). Ukrycie przycisku w UI to nie jest autoryzacja.
2. **Izolacja danych osobistych.** Zapytania o `engagements`, `journal_entries` i `personal_tags` zawsze filtrują po `user_id` albo po `visibility = 'household'` dla cudzych danych. Każde repozytorium przyjmuje `viewerId` jako parametr. Testy muszą to pokrywać.
3. **Markdown zawsze sanityzowany** przed renderem (`{@html}` tylko na wyniku `renderMarkdown()`). Domownicy widzą nawzajem swoje notatki, więc XSS jest realnym zagrożeniem.
4. **Bez sklejania SQL ze stringów.** Zapytania parametryzowane; zapytania FTS5 escapowane przez helper `toFtsQuery()`.
5. Hasła tylko jako argon2id. Tokeny sesji losowe (min. 128 bitów), w bazie przechowywany wyłącznie hash SHA-256. Ciasteczko: `HttpOnly`, `SameSite=Lax`, `Secure` w produkcji.
6. Ograniczenie prób logowania (prosty limiter w pamięci per IP + login).
7. Akcje administracyjne (użytkownicy, ukrywanie dzieł) tylko dla roli `admin`.
8. Zero sekretów w repo. Konfiguracja przez `.env` (wzór w `.env.example`).
9. Nie czytaj ani nie modyfikuj `data/` ani `.env` bez wyraźnej prośby.

## Zakres pracy
- Pracuj wyłącznie nad bieżącym kamieniem milowym z `docs/ROADMAP.md`.
- Pomysły spoza zakresu dopisz do sekcji "Pomysły / później" w ROADMAP i **nie implementuj ich**.
- Po ukończeniu zadania odhacz checkboxy w ROADMAP i krótko podsumuj, co zostało zrobione oraz jak to sprawdzić.
- Preferuj najprostsze rozwiązanie, które spełnia kryteria akceptacji.

## Ciągłość pracy
- **Fazy i gałęzie.** Każdy kamień milowy MN to osobna faza na gałęzi `phase-N` (M3 -> `phase-3`). Claude pracuje
  i pushuje wyłącznie na gałęzi bieżącej fazy. Merge do `main` i push na `main` robi tylko autor.
- Na starcie sesji przeczytaj `docs/HANDOFF.md`.
- **Plan fazy.** Realizujesz tylko plan z sekcji "Zatwierdzony plan" w `HANDOFF.md` (akceptuje go autor, jak w
  `/milestone`). Bez zatwierdzonego planu: zapisz propozycję w sekcji "Proponowany plan", ustaw `status: blocked`
  i nie pisz kodu.
- Pracuj małymi krokami (jeden punkt planu). **Po każdym skończonym kroku** (`check`, `lint`, `test` przechodzą):
  odhacz punkt w ROADMAP, zaktualizuj `docs/HANDOFF.md` (data, co zrobione, konkretny następny krok, blokery) i zrób
  commit. Sesja może zostać przerwana w każdej chwili (limit tokenów), więc HANDOFF nigdy nie może być dalej niż
  jeden krok za kodem.
- Push na gałąź fazy po każdych kilku commitach i zawsze na koniec sesji.
- Commit z prefiksem `WIP:` oznacza pracę przerwaną przez autora bez aktualizacji HANDOFF. Zanim ruszysz dalej:
  porównaj HANDOFF z faktycznym stanem (`git log`, `git diff`, testy), napraw to, co zepsute, i uzupełnij HANDOFF.
- Nigdy nie zmieniaj `autopilot.yml`. To przełącznik autora, edytowany tylko na `main`.
- Gdy faza jest skończona w zakresie możliwym bez zasobów autora, ustaw w `HANDOFF.md` `status: phase-complete`
  i wypisz, co autor ma sprawdzić ręcznie.
- Kroki wymagające zasobów autora (Docker i `docker compose`, Tailscale i adres `*.ts.net`, prawdziwa baza `data/`
  i plik `.env` autora, ręczne testy w przeglądarce i na telefonie) wpisuj do "Blokery", nie obchodź ich.
- **Tryb testowy w chmurze:** bez zewnętrznych usług i mocków. Testy na SQLite `:memory:`, serwer dev na testowej
  bazie `./data/marginalia.db` utworzonej przez setup script (to nie są dane autora), konfiguracja ze zmiennych
  środowiska (testowe wartości z `docs/AUTOPILOT.md`), bez pliku `.env`.
- Autopilot (sesja bez autora) nie zmienia `CLAUDE.md`, `docs/SPEC.md`, `docs/DATA_MODEL.md`, `.claude/`, plików
  `.env*` ani zastosowanych migracji. Gdy kod i dokumentacja się rozjeżdżają, zamiast pytać wpisuje to do
  "Blokery" i pomija ten wątek.
