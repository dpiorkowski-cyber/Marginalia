---
status: phase-complete  # in-progress | blocked | phase-complete
phase: 6
branch: phase-6
updated: 2026-12-08 16:00
---

# HANDOFF - stan prac między sesjami

Faza N = kamień milowy MN z `docs/ROADMAP.md`, gałąź `phase-N`.

## Ostatnia sesja
- 2026-12-08: punkt 5 M6. `pnpm test:e2e` zielone (11 + 1 pominięty celowo, w tym nowy test eksportu). README
  "Uruchomienie produkcyjne": instalacja od zera (Tailscale MagicDNS i HTTPS, `.env` z `ORIGIN`/`COOKIE_SECURE`,
  `chown 1000:1000 data` na Linuksie, `up -d --build`, logi, `/healthz`), pierwszy admin, `tailscale serve --bg 7228`,
  limiter bez `ADDRESS_HEADER`, aktualizacja, backup (cron 03:30, `schtasks`), odtworzenie, przeprowadzka. Testy
  ręczne M6 w `docs/TESTS-TODO.md`. ROADMAP: odhaczone backup i README. Faza zamknięta w zakresie bez zasobów autora.
- 2026-12-08: punkt 4 M6. `repo/export.ts` (`exportUserData`, `exportFileName`), endpoint `/settings/export`, sekcja
  "Eksport moich danych" w `/settings` (ukryta przy haśle tymczasowym), teksty w `pl.settings`. ADR-026, ARCHITECTURE
  bez `export-user.ts` (do "Pomysły / później"). Testy: zawartość, izolacja (cudze dane `household` nigdy), ukryte
  dzieło, pusty użytkownik. `check`, `lint`, `test` (316) zielone. Dopisany e2e `exports my data as JSON from the
  settings` - **jeszcze nieuruchomiony** (`pnpm test:e2e` do zrobienia na starcie następnej sesji).
- 2026-12-08: punkt 3 M6. `src/lib/server/backup.ts` (`backupFileName`, `selectBackupsToDelete`, `runBackup`: kopia
  przez `db.backup()` do `*.partial` i rename, potem retencja), `scripts/backup.ts`, `pnpm backup`, `formatTime` w
  `dates.ts`. ADR-025. Odstępstwa od planu: `BACKUP_DIR` tylko w skrypcie (nie w `env.ts`, aplikacja go nie używa),
  retencja bez parametru `now` (liczy dni i miesiące, które mają kopię). Testy: retencja, odtworzenie danych z kopii
  działającej bazy WAL, brak bazy. Checkbox backupu w ROADMAP odhaczę po instrukcji crona w README (punkt 5).
- 2026-12-08: punkt 2 M6. README: budowanie obrazu natywnie (`docker compose up -d --build`) i przez `buildx` dla
  innej architektury lub obu naraz (`--load`, `docker save | ssh ... docker load`, `--push`). Dockerfile bez zmian:
  `node:24-bookworm-slim` ma amd64 i arm64, `better-sqlite3` kompiluje się w etapie build docelowej architektury.
- 2026-12-08: punkt 1 M6. Dockerfile: obraz zawiera `drizzle/`, `src/`, `scripts/`; `CMD` uruchamia migracje, seed i
  serwer (`sh -c ... && exec node build`). CLI migracji kończy się kodem 1 bez migracji. Test `migrate.spec.ts`
  uruchamia oba CLI dwa razy na bazie plikowej. ADR-024, ARCHITECTURE "Wdrożenie". Seed przy starcie bezpieczny:
  aplikacja nie ma edycji kategorii ani usuwania tagów.
- 2026-12-08: plan M6 i decyzje 1-7 zatwierdzone przez autora ("ok"). M5 zmergowane przez PR #2 (`d12269c`).

## Następny krok
- Autor: testy ręczne M6 z `docs/TESTS-TODO.md` (sekcja "Faza 6"), potem merge `phase-6` do `main`. Kryterium
  akceptacji M6 (instalacja od zera przez `*.ts.net`, odtworzenie z backupu) sprawdza tylko autor.
- Po merge: plan następnego kamienia milowego (`/milestone`), jeśli ROADMAP go przewiduje.

## Zatwierdzony plan
Plan M6 zatwierdzony przez autora 2026-12-08 razem z decyzjami 1-7 ("ok").
M6 - Wdrożenie i dane. Każdy punkt to osobny commit; po każdym `pnpm check && pnpm lint && pnpm test`, ROADMAP,
HANDOFF.

1. **Migracje przy starcie** (`feat: run migrations on container start`): Dockerfile kopiuje do obrazu
   `drizzle/`, `src/` i `scripts/` (CLI `.ts` działają w `node` natywnie, ADR-008; to rozstrzyga, jak uruchamiać
   CLI w obrazie). `CMD` = `node src/lib/server/db/migrate.ts && node src/lib/server/db/seed.ts && exec node build`
   przez `sh -c`. Sprawdzę, że seed nie nadpisuje zmian autora (jeśli nadpisuje, przy starcie tylko
   `onConflictDoNothing`). Test: `runMigrations` dwa razy na tej samej bazie plikowej + seed dwa razy = bez błędu,
   bez duplikatów. ADR (zastępuje ADR-011), ARCHITECTURE: komenda startowa.
2. **Obraz multi-arch** (`build: document multi-arch image`): Dockerfile bez zmian architektury (obraz bazowy
   `node:24-bookworm-slim` ma amd64 i arm64; `better-sqlite3` ma prebuildy dla obu, a w razie braku kompiluje się w
   etapie build). `USER node` i HEALTHCHECK już są. README: `docker buildx build --platform linux/amd64,linux/arm64`.
   Zbudowanie i uruchomienie obrazu = bloker autora (Docker).
3. **Backup** (`feat: add database backup script`): `scripts/backup.ts` - `db.backup()` do
   `BACKUP_DIR` (`env.ts`, domyślnie `./data/backups`), nazwa `marginalia-YYYYMMDD-HHmm.db`, potem retencja.
   Czysta funkcja `selectBackupsToDelete(fileNames, now)` w `src/lib/server/backup.ts`: zostaje 14 ostatnich
   dziennych i po jednym (najnowszym) z 12 ostatnich miesięcy, obce pliki nietknięte. Testy: retencja (granice
   dni i miesięcy, kilka kopii jednego dnia), backup bazy plikowej w katalogu tymczasowym i odczyt danych z kopii
   (= "odtworzenie z backupu działa"). Komenda `pnpm backup`.
4. **Eksport moich danych do JSON** (`feat: export my data as json`): `exportUserData(db, viewerId)` w
   `src/lib/server/repo/export.ts` - moje podejścia z danymi dzieła (tytuł, kategoria, twórca, rok, tagi wspólne),
   wpisy dziennika, moje tagi osobiste; metadane (wersja formatu, data wygenerowania, login). Endpoint
   `routes/(app)/settings/export/+server.ts` (GET, `requireUser`, `application/json`, `attachment`,
   `marginalia-eksport-<login>-YYYYMMDD.json`), przycisk w `/settings`. Testy: tylko dane widza (cudze podejścia,
   wpisy i tagi osobiste nigdy, także `household`), ukryte dzieła są w eksporcie. E2E: pobranie pliku, bez sesji
   303.
5. **README produkcyjne** (`docs: write production install guide`): instalacja z Dockerem od zera (`git clone`,
   `.env` z `ORIGIN=https://<host>.<tailnet>.ts.net`, `COOKIE_SECURE=true`), `docker compose up -d --build`, pierwszy
   admin (`docker compose exec -it app node scripts/create-user.ts`), `tailscale serve --bg 7228`, backup (cron na
   Linuksie, Harmonogram zadań Windows - gotowa komenda), odtworzenie z backupu (stop, kopia na
   `data/marginalia.db`, usunięcie `-wal`/`-shm`, start), przeprowadzka na inny host, aktualizacja (`git pull` +
   `up -d --build`). Testy ręczne M6 do `docs/TESTS-TODO.md`.

Migracje schematu: brak (M6 nie zmienia bazy).

**Decyzje do akceptacji autora:**
1. **Migracje w `CMD` kontenera** (a nie w hooku `init` SvelteKita): błąd migracji zatrzymuje start i jest
   widoczny w `docker compose logs`, serwer nigdy nie rusza na starym schemacie. `pnpm dev` dalej wymaga
   `pnpm db:migrate` ręcznie (jak dziś).
2. **Seed przy każdym starcie** (idempotentny): świeża instalacja nie potrzebuje osobnego kroku.
3. **Źródła `.ts` w obrazie** (`src/`, `scripts/`, ok. kilkaset KB) zamiast osobnego bundla CLI - zero nowych
   zależności i jednej konfiguracji builda.
4. **Limiter logowania bez `ADDRESS_HEADER`** (ADR-010 domknięty): za `tailscale serve` wszyscy klienci to
   127.0.0.1, więc limit działa per login (+ wspólne IP). Ustawienie `ADDRESS_HEADER=X-Forwarded-For` psułoby
   wejście bezpośrednio przez `localhost:7228` (adapter-node rzuca błąd bez nagłówka). Opiszę to w README.
5. **Retencja 14 dziennych + 12 miesięcznych** (jak w ARCHITECTURE); harmonogram w README: codziennie 03:30.
   Backup przez `docker compose exec app node scripts/backup.ts` (kopia ląduje w `./data/backups` na hoście).
6. **Bez `scripts/export-user.ts`** (ARCHITECTURE go wymienia): eksport w `/settings` wystarcza; skrypt CLI do
   "Pomysły / później" i poprawka ARCHITECTURE.
7. **Blokery autora** (nie obchodzę): zbudowanie obrazu multi-arch, uruchomienie w Dockerze, `tailscale serve` i
   wejście przez `*.ts.net`, przejście instalacji z README od zera, odtworzenie backupu na prawdziwym kontenerze.

## Blokery / do sprawdzenia przez autora
- Zbudowanie obrazu arm64 przez `buildx` (np. na Mac mini lub Raspberry Pi) i uruchomienie go.
- Zbudowanie obrazu i start kontenera (migracje przy starcie): `docker compose up -d --build`, w logach "Migrations
  applied" i "Seed", potem `/healthz`.
- Przejście instalacji z README od zera, `tailscale serve` i wejście przez `*.ts.net`, zadanie backupu w cronie lub
  Harmonogramie zadań, odtworzenie z backupu na prawdziwym kontenerze (lista w `docs/TESTS-TODO.md`).
- Backlog testów ręcznych w `docs/TESTS-TODO.md` (bez JS, telefon, Safari, Docker) - odłożony przez autora.
