# Marginalia - architektura

## Przegląd
Jedna aplikacja SvelteKit (adapter-node) renderowana po stronie serwera, z jedną bazą SQLite w pliku `data/marginalia.db`.
Przeglądarka komunikuje się wyłącznie z serwerem SvelteKit przez strony, form actions i kilka endpointów JSON (autouzupełnianie). Osobnego API nie ma.

```
[Przeglądarka PC / telefon]
        |  HTTPS (Tailscale, *.ts.net)
[tailscale serve] --> http://127.0.0.1:7228
        |
[SvelteKit (Node 24)] --> [SQLite + FTS5: data/marginalia.db]
```

## Struktura katalogów
```
.
├── CLAUDE.md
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
├── Dockerfile
├── docker-compose.yml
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

### Dostęp: LAN vs Tailscale
Zalecenie: **wszyscy domownicy wchodzą przez adres `*.ts.net`** (Tailscale działa też w sieci lokalnej). Daje to jeden `ORIGIN`, HTTPS i ciasteczka `Secure`.
Jeśli potrzebny jest dostęp bez Tailscale w LAN (`http://192.168.x.x:7228`), trzeba ustawić `HOST=0.0.0.0` oraz obsłużyć drugi origin. To wymaga osobnej decyzji (ADR), bo osłabia `Secure` i CSRF. Domyślnie wyłączone.

## Wdrożenie
- **Dockerfile** wieloetapowy: `node:24-bookworm-slim`. Etap build kompiluje `better-sqlite3` i aplikację, etap runtime zawiera `build/`, `node_modules` produkcyjne, `drizzle/` oraz źródła `src/` i `scripts/` (skrypty CLI w TypeScripcie, które Node 24 uruchamia bezpośrednio, ADR-024). Działa jako użytkownik `node`, nie root.
- Przy każdym starcie: `node src/lib/server/db/migrate.ts && node src/lib/server/db/seed.ts && exec node build`, czyli automatyczne migracje i idempotentny seed. Błąd migracji zatrzymuje kontener.
- **docker-compose.yml:** jedna usługa, wolumen `./data:/app/data`, port `127.0.0.1:7228:7228`, `restart: unless-stopped`, healthcheck na `/healthz`.
- **Multi-arch:** `docker buildx build --platform linux/amd64,linux/arm64` (Mac mini / Raspberry Pi to ARM). Moduł natywny `better-sqlite3` jest budowany w kontenerze docelowej architektury.
- **Tailscale na hoście:** `tailscale serve --bg 7228`, a nazwę maszyny w tailnecie warto ustawić na `marginalia`, co da adres `https://marginalia.<tailnet>.ts.net`.
- **Przeprowadzka na inny host:** zatrzymaj kontener, skopiuj katalog `data/`, na nowym hoście `docker compose up -d` i `tailscale serve`. Po przeniesieniu nazwy maszyny w Tailscale `ORIGIN` zostaje bez zmian.

## Backup
- `scripts/backup.ts` (`pnpm backup`, logika w `src/lib/server/backup.ts`) używa SQLite online backup API (`db.backup()` w better-sqlite3), więc kopia jest spójna przy działającej aplikacji. Plik ma nazwę `marginalia-YYYYMMDD-HHmm.db` (czas polski), a skrypt trzyma najnowszą kopię z 14 ostatnich dni i z 12 ostatnich miesięcy (ADR-025).
- Uruchamiany z crona hosta: `docker compose exec app node scripts/backup.ts` (lub Harmonogram zadań na Windows).
- Zalecane: synchronizacja `data/backups` poza maszynę (NAS, dysk zewnętrzny).

## Testy
- **Vitest:** repozytoria na bazie in-memory (`:memory:` + migracje). Obowiązkowe testy izolacji danych (użytkownik B nie widzi prywatnych danych A) i testy każdej miary raportów.
- **Playwright (od M4):** logowanie, dodanie dzieła, podejście, wpis, wyszukanie, raport. Widoki 1280 px i 390 px.
