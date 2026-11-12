# Marginalia - dziennik decyzji (ADR)

Format: numer, data, decyzja, powód, konsekwencje. Nowe wpisy dopisuj na dole.

## ADR-001 (2026-11-12) Node + SvelteKit zamiast Django
**Decyzja:** SvelteKit 2 (Node 24) jako framework full-stack.
**Powód:** autor zna ekosystem Node (dwie wcześniejsze aplikacje); jeden język na froncie i backendzie; SSR i form actions dobrze pasują do aplikacji formularzowo-listowej.
**Konsekwencje:** auth, walidację i panel administracyjny trzeba zbudować samodzielnie (Django dałby je w pakiecie).

## ADR-002 (2026-11-12) SQLite + FTS5
**Decyzja:** jedna baza SQLite w pliku, wyszukiwanie przez FTS5 z `unicode61 remove_diacritics 2`.
**Powód:** kilku użytkowników, mała skala, banalny backup i przeprowadzka.
**Konsekwencje:** brak polskiego stemmingu, kompensowany wyszukiwaniem po prefiksie. Tabele FTS i triggery są w ręcznej migracji SQL (drizzle-kit ich nie generuje).

## ADR-003 (2026-11-12) Wspólny katalog dzieł + osobiste podejścia
**Decyzja:** `works` i tagi gatunkowe są wspólne dla domowników, a status, ocena, daty, notatki i tagi osobiste należą do użytkownika (`engagements`). Kilka podejść do jednego dzieła jest dozwolone.
**Powód:** brak duplikatów, możliwość porównania ocen domowników, poprawne raporty przy powtórnym czytaniu lub graniu.
**Konsekwencje:** konieczna ścisła izolacja danych w repozytoriach i testy; potrzebna obsługa duplikatów i historia zmian opisu.

## ADR-004 (2026-11-12) Dostęp przez Tailscale
**Decyzja:** aplikacja nasłuchuje na `127.0.0.1`, a dostęp (także w LAN) odbywa się przez `tailscale serve` z HTTPS na `*.ts.net`.
**Powód:** jeden origin, HTTPS i ciasteczka `Secure` bez własnego reverse proxy i certyfikatów; brak ekspozycji do internetu.
**Konsekwencje:** każde urządzenie domownika potrzebuje klienta Tailscale. Bezpośredni dostęp w LAN wymaga osobnej decyzji.

## ADR-005 (2026-11-12) Własna implementacja sesji
**Decyzja:** sesje oparte na wzorcu z lucia-auth.com (biblioteka Lucia jest wycofana), hasła argon2id.
**Powód:** mało kodu, pełna kontrola, brak zależności od porzuconej biblioteki.

## ADR-006 (2026-11-12) SvelteKit 3 zamiast 2, szkielet z `sv create`
**Decyzja:** projekt startuje na SvelteKit 3 (Vite 8, TypeScript 6, `@sveltejs/adapter-node` 6). Szkielet wygenerowano przez `sv create` (szablon minimal). Konfiguracja kita jest w `vite.config.ts` (w SvelteKit 3 nie ma `svelte.config.js`), a alias do `src/lib` to `#lib` (subpath imports z `package.json`). Doprecyzowuje ADR-001 w kwestii wersji.
**Powód:** SvelteKit 3 jest aktualną wersją stabilną (od 2026-10-01); start na linii 2.x oznaczałby migrację w niedalekiej przyszłości.
**Konsekwencje:** przykłady z dokumentacji SvelteKit 2 (`svelte.config.js`, `$lib`) trzeba tłumaczyć na nowy układ. `npm audit` zgłasza 4 podatności o niskiej wadze w `deepmerge` (zależność deweloperska `@sveltejs/vite-plugin-svelte`), bez wpływu na runtime; do ponownego sprawdzenia przy aktualizacji zależności.
