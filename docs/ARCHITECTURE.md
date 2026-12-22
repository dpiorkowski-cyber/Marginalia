# Marginalia - architektura

## Przegląd
Jedna aplikacja SvelteKit (adapter-node) renderowana po stronie serwera, z jedną bazą SQLite w pliku `data/marginalia.db` (w kontenerze `/app/data/marginalia.db` w wolumenie nazwanym).
Przeglądarka komunikuje się wyłącznie z serwerem SvelteKit przez strony, form actions i kilka endpointów JSON (autouzupełnianie). Osobnego API nie ma.

```
[Przeglądarka PC / telefon]
        |  HTTPS (Tailscale, *.ts.net)
[kontener tailscale: tailscale serve] --> http://127.0.0.1:7228   (wspólna sieć z aplikacją)
        |
[kontener app: SvelteKit (Node 24)] --> [SQLite + FTS5: wolumen <projekt>_data]
```

## Struktura katalogów
```
.
├── docs/
├── drizzle/                     # wygenerowane migracje (+ ręczna migracja FTS)
├── scripts/
│   ├── create-user.ts           # pnpm user:create
│   └── backup.ts                # kopia bazy przez SQLite backup API
├── src/
│   ├── app.d.ts                 # typy Locals: user, session
│   ├── hooks.server.ts          # ładowanie sesji, guard tras, nagłówki bezpieczeństwa
│   ├── lib/
│   │   ├── server/
│   │   │   ├── db/{schema.ts,client.ts,migrate.ts,seed.ts}
│   │   │   ├── auth/{password.ts,session.ts,guards.ts,rate-limit.ts}
│   │   │   ├── repo/{works.ts,tags.ts,engagements.ts,journal.ts,personal-tags.ts,search.ts,reports.ts,users.ts}
│   │   │   ├── report-markdown.ts  # eksport raportów do Markdowna
│   │   │   └── fts.ts           # toFtsQuery()
│   │   ├── components/          # Sidebar, BrowseView, TagInput, EntryForm, BarChart (Chart.js), Report*...
│   │   ├── report-period.ts     # okresy raportów (miesiąc, rok)
│   │   ├── i18n/{pl.ts,en.ts,index.ts}  # słowniki, wybór języka (ADR-027)
│   │   ├── markdown.ts          # renderMarkdown(): marked + sanityzacja
│   │   └── validation.ts        # schematy zod
│   └── routes/
│       ├── login/
│       ├── (app)/               # grupa wymagająca zalogowania, layout z lewym menu
│       │   ├── +layout.server.ts
│       │   ├── +page.svelte                 # strona główna
│       │   ├── mine/[[slug]]/  catalog/[[slug]]/   # Moje dzieła / Wszystkie dzieła (zakładki kategorii)
│       │   ├── c/[slug]/                    # stary adres, przekierowanie 301
│       │   ├── works/new/  works/[id]/  works/[id]/edit/
│       │   ├── engagements/[id]/            # edycja podejścia + wpisy
│       │   ├── timeline/
│       │   ├── search/
│       │   ├── reports/                     # przekierowanie na bieżący miesiąc
│       │   ├── reports/[year]/  reports/[year]/[month]/   # raporty (+ export/+server.ts: Markdown)
│       │   ├── settings/                    # moje konto, eksport
│       │   └── admin/users/
│       └── api/autocomplete/{works,tags}/+server.ts
├── tests/                       # e2e Playwright
├── SKRYPTY/                     # start/stop (.bat Windows, .sh Linux), container/ (obraz, instalacja, backup), tests/
├── deploy/                      # prod.env.example, tailscale/serve.json
├── Containerfile
├── docker-compose.yml           # + docker-compose.tailscale.yml, docker-compose.localport.yml
└── .env.example
```

## Uwierzytelnianie
- Implementacja własna, oparta na wzorcu z lucia-auth.com (biblioteka Lucia jest wycofana, ale jej przewodnik opisuje właściwy wzorzec):
  - token: 20 losowych bajtów (base32) w ciasteczku `session`,
  - w bazie: `sessions.id = sha256(token)`,
  - ważność 30 dni, odnawiana, gdy zostało mniej niż 15 dni.
- `hooks.server.ts` waliduje sesję i ustawia `event.locals.user`. Grupa `(app)` przekierowuje niezalogowanych na `/login`.
- `requireUser(locals)` i `requireAdmin(locals)` w `auth/guards.ts` są wywoływane w każdym `load` i każdej akcji.
- Limiter logowania: maks. 5 nieudanych prób na 15 min per (IP, login), trzymany w pamięci.
- Konto z `must_change_password` jest kierowane na `/settings` do zmiany hasła.
- CSRF: wbudowana kontrola `Origin` w SvelteKit (wymaga poprawnego `ORIGIN`).

## Nagłówki bezpieczeństwa (hooks)
`Content-Security-Policy` (bez inline script poza skryptami SvelteKita z nonce, `frame-ancestors 'none'`; dyrektywy w `src/lib/server/security-headers.ts`, stosowane przez opcję `csp` pluginu `sveltekit()` w `vite.config.ts`), a w hooku: `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin`.

## Języki (i18n)
Słowniki `src/lib/i18n/pl.ts` (wzorzec kształtu, typ `Messages`) i `en.ts`. Hook ustawia `locals.locale` z ciasteczka `locale`, a bez niego z `Accept-Language` (domyślnie `pl`); główny `+layout.server.ts` przekazuje `locale` do `page.data`, `app.html` ma `<html lang="%lang%">`. Przełącznik to formularz POST na `/locale` (publiczna trasa, ciasteczko na rok, powrót przez `safeRedirectTarget`). Schematy walidacji budowane są per słownik (`formSchemas(t)`). W bazie zostają polskie nazwy kategorii i etykiety pól z seeda; UI tłumaczy je przez `categoryLabel()` i `fieldLabel()` (`src/lib/catalog.ts`). CLI zostaje po polsku. Szczegóły: ADR-027.

## Markdown
`renderMarkdown(md)` używa `marked` (bez surowego HTML) i sanityzuje wynik. Linki dostają `rel="noopener noreferrer"`, obrazy zewnętrzne są wyłączone (MVP). Jest to jedyne miejsce, gdzie wolno użyć `{@html}`.

## Konfiguracja (.env)
| zmienna | przykład | opis |
|---|---|---|
| `DATABASE_PATH` | `./data/marginalia.db` | ścieżka bazy |
| `ORIGIN` | `https://marginalia.tailnet-xyz.ts.net` | publiczny adres aplikacji (CSRF, ciasteczka) |
| `HOST` | `127.0.0.1` | interfejs nasłuchu (za tailscale serve) |
| `PORT` | `7228` | |
| `COOKIE_SECURE` | `true` | `false` tylko w dev po http |
| `BACKUP_DIR` | `./data/backups` | |
| `ADDRESS_HEADER`, `XFF_DEPTH` | `X-Forwarded-For`, `1` | tylko za Tailscale Serve (nakładka compose): prawdziwe IP dla limitera |

Produkcja w kontenerze: `.env` w katalogu produkcji z szablonu `deploy/prod.env.example` (zmienne compose:
`COMPOSE_PROJECT_NAME`, `COMPOSE_FILE`, `MARGINALIA_IMAGE[_TAG]`, `MARGINALIA_HOST_PORT`, `TS_AUTHKEY`, `TS_HOSTNAME`,
`TS_EXTRA_ARGS`). Do kontenera aplikacji trafiają tylko `ORIGIN`, `COOKIE_SECURE`, `TZ` (i `ADDRESS_HEADER`/`XFF_DEPTH`).

### Dostęp: LAN vs Tailscale
Zalecenie: **wszyscy domownicy wchodzą przez adres `*.ts.net`** (Tailscale działa też w sieci lokalnej). Daje to jeden `ORIGIN`, HTTPS i ciasteczka `Secure`.
Jeśli potrzebny jest dostęp bez Tailscale w LAN (`http://192.168.x.x:7228`), trzeba ustawić `HOST=0.0.0.0` oraz obsłużyć drugi origin. To wymaga osobnej decyzji (ADR), bo osłabia `Secure` i CSRF. Domyślnie wyłączone.

## Wdrożenie
Szczegóły: ADR-024 (migracje przy starcie), ADR-028 (Podman, sidecar, wolumen). Instrukcja: README.
- **Containerfile** wieloetapowy na `node:24-trixie-slim`: etap build (`pnpm install`, `pnpm build`, `pnpm prune --prod`;
  bez toolchainu, moduły natywne z prebuildów), etap runtime z `build/`, produkcyjnymi `node_modules`, `drizzle/`,
  `src/` i `scripts/` (CLI w TypeScripcie uruchamiane wprost przez Node 24). Użytkownik `node` (uid 1000), `tini` jako
  PID 1, HEALTHCHECK na `/healthz`, etykiety wersji (`org.opencontainers.image.version`).
- **Start kontenera** (`SKRYPTY/container/entrypoint.sh`): kontrola zapisu w `/app/data`, migracje, seed, `exec node build`.
  Błąd migracji zatrzymuje kontener.
- **Obraz** powstaje na maszynie budującej: `SKRYPTY/container/build-image.sh` (`podman build --format docker`, tagi
  `<wersja>`, `latest`, `prod`; `--arch arm64` dla Mac mini / Raspberry Pi). Na hoście produkcyjnym:
  `ssh build-host podman save localhost/marginalia:prod | podman load` (inicjuje host produkcyjny) albo
  `install.sh` / `update.sh --load-from build-host`. Test na maszynie budującej: `run-vm.sh` (`--network=host`,
  dozwolone tylko tam).
- **Compose** (jeden zestaw dla rootless Podmana przez `DOCKER_HOST` i dla Dockera): `docker-compose.yml` - usługi
  `net` i `app`, wolumen `data:/app/data`, zwykła sieć, bez portów, `restart: unless-stopped`; `docker-compose.tailscale.yml` -
  kontener `net` (sam `sleep`, właściciel przestrzeni sieciowej, ADR-029), do którego dołączają `app` i sidecar `tailscale` (`network_mode: service:net`), `TS_USERSPACE`, stan w wolumenie `tailscale-state`, Serve z
  `deploy/tailscale/serve.json` (HTTPS na `*.ts.net` -> `127.0.0.1:7228`); `docker-compose.localport.yml` - port tylko na
  `127.0.0.1` hosta (na `net`). Pliki wybiera `COMPOSE_FILE` w `.env`. Skrypty zawsze robią `down` + `up` etapami
  (`stack_up` w `common.sh`), bo Podman nie odtworzy `net`, gdy inne kontenery korzystają z jego sieci.
- **Host produkcyjny (rootless Podman):** pakiety `podman docker-compose passt aardvark-dns`, `podman.socket` i
  `podman-restart.service` użytkownika, `loginctl enable-linger` (kontenery wstają po restarcie bez logowania).
  `install.sh` sprawdza to wszystko i tworzy `.env`; katalog produkcji to klon repo (np. `~/apps/marginalia-prod`).
- **Aktualizacja:** `update.sh` - backup (`backup.sh`), obraz działającego kontenera jako `:prod-prev`, nowy obraz,
  `down` + `up`, zdrowie. Nieudany start: nowy obraz jako `:prod-failed-<czas>`, powrót `:prod` i odtworzenie bazy z
  kopii sprzed aktualizacji. `--rollback` ręcznie wraca do `:prod-prev` (migracji nie cofa - wtedy `restore-backup.sh`).
- **Przeprowadzka na inny host:** backup (`backup.sh`), na nowym hoście `install.sh`, potem `restore-backup.sh <plik>`.
  Przy nowym urządzeniu w tailnecie usuń stary wpis, żeby nazwa (i `ORIGIN`) się zgadzała.
- **Tailscale na hoście** (wariant bez sidecara): nakładka localport i `tailscale serve --bg 7228` na hoście.

## Backup
- `scripts/backup.ts` (`pnpm backup`, logika w `src/lib/server/backup.ts`) używa SQLite online backup API (`db.backup()` w better-sqlite3), więc kopia jest spójna przy działającej aplikacji. Plik ma nazwę `marginalia-YYYYMMDD-HHmm.db` (czas polski), a skrypt trzyma najnowszą kopię z 14 ostatnich dni i z 12 ostatnich miesięcy (ADR-025).
- W kontenerze: `SKRYPTY/container/backup.sh` (backup do `/app/data/backups` + kopia lustrzana na hoście w
  `<katalog produkcji>/backups` z tą samą retencją), uruchamiany przez timer systemd użytkownika
  (`backup-timer.sh install`, 03:30, `Persistent`) i przy każdym zatrzymaniu (`marginalia stop`, `SKRYPTY/stop.sh container`, `stop.bat docker`; ADR-031). Przy zatrzymanej aplikacji kopia powstaje z wolumenu w kontenerze pomocniczym, a gdy baza się nie zmieniła, jest pomijana. Na Dockerze bez systemd: `docker compose exec -T app node scripts/backup.ts` z crona lub Harmonogramu zadań.
- Odtworzenie: `SKRYPTY/container/restore-backup.sh <plik>` (integrity_check, poprzednia baza do
  `backups/pre-restore-<czas>/`, start z migracjami). Testy: `SKRYPTY/tests/container-backup-restore.test.sh`,
  `SKRYPTY/tests/backup-on-stop.test.sh`.
- Zalecane: synchronizacja kopii lustrzanej poza maszynę (NAS, dysk zewnętrzny).

## Testy
- **Vitest:** repozytoria na bazie in-memory (`:memory:` + migracje). Obowiązkowe testy izolacji danych (użytkownik B nie widzi prywatnych danych A) i testy każdej miary raportów.
- **Playwright (od M4):** logowanie, dodanie dzieła, podejście, wpis, wyszukanie, raport. Widoki 1280 px i 390 px.
