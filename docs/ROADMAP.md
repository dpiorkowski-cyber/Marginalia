# Marginalia - roadmapa

Zasada: jeden kamień milowy naraz. Kamień jest skończony, gdy wszystkie kryteria są odhaczone, a `check`, `lint` i `test` przechodzą.
Nowe pomysły trafiają na dół, do sekcji "Pomysły / później", a nie do kodu.

---

## M0 - Szkielet projektu
- [x] SvelteKit 3 + Svelte 5 + TypeScript strict, adapter-node
- [x] Tailwind v4, ESLint, Prettier, Vitest
- [x] Drizzle + better-sqlite3, `db/client.ts` z `foreign_keys=ON` i `WAL`, ścieżka z `DATABASE_PATH`
- [x] Skrypty npm z `CLAUDE.md` (na razie mogą być puste tam, gdzie brak funkcji)
- [x] Endpoint `/healthz` (200 + test zapytania do bazy)
- [x] `src/lib/i18n/pl.ts` z pierwszymi tekstami
- [x] Dockerfile + docker-compose.yml, a `docker compose up` pokazuje stronę startową
**Akceptacja:** `npm run dev` działa, `docker compose up` działa, `check/lint/test` zielone.

## M1 - Konta i logowanie
- [x] Tabele `users`, `sessions`, migracja
- [x] `npm run user:create` (interaktywnie: login, nazwa, hasło; pierwszy użytkownik = admin)
- [x] Logowanie, wylogowanie, sesje (sliding), limiter prób
- [x] Grupa tras `(app)` z guardem, layout z lewym menu (szuflada < 768 px)
- [x] `/settings`: zmiana nazwy i hasła; wymuszenie zmiany po resecie
- [x] `/admin/users`: lista, dodanie, blokada, reset hasła (tylko admin)
- [x] Nagłówki bezpieczeństwa i CSP
**Akceptacja:** testy guardów (anonim, user, admin), test limitera, zablokowany użytkownik nie może się zalogować i traci sesje.

## M2 - Wspólny katalog
- [x] Tabele `categories`, `works`, `work_revisions`, `tags`, `work_tags` + seed
- [x] Dodawanie dzieła z autouzupełnianiem i ostrzeżeniem o możliwym duplikacie
- [x] Dynamiczne pola kategorii (z `field_schema`) w formularzu i na karcie
- [x] Edycja dzieła z zapisem do `work_revisions`; historia zmian widoczna na karcie (zwinięta)
- [x] Tagi wspólne: dodawanie z autouzupełnianiem, normalizacja nazw
- [x] Ukrywanie dzieła (admin)
- [x] Karta dzieła: dane, tagi, (placeholder na podejścia)
**Akceptacja:** testy normalizacji tagów, zapisu rewizji, walidacji pól kategorii.

## M3 - Podejścia i dziennik
- [x] Tabele `engagements`, `journal_entries`, `personal_tags`, `engagement_personal_tags`
- [x] "Dodaj do mojego dziennika" na karcie dzieła; wiele podejść do jednego dzieła
- [x] Edycja podejścia: status, ocena 1-10, daty (auto-podpowiedź daty zakończenia), widoczność, tagi osobiste
- [x] Wpisy: dodawanie, edycja, usuwanie; Markdown z podglądem; renderowanie przez `renderMarkdown`
- [x] Zakładka "Domownicy" na karcie dzieła według reguł widoczności
- [x] Strona główna: "W trakcie" z szybkim wpisem, ostatnie wpisy
**Akceptacja:** testy izolacji danych (prywatne niewidoczne dla innych, `household` widoczne, efektywna widoczność wpisu), test sanityzacji Markdownu (payloady XSS).

## M4 - Nawigacja, listy, wyszukiwanie, oś czasu
- [x] Liczniki moich podejść w menu kategorii (od ADR-020: na zakładkach "Moje dzieła")
- [x] Widok kategorii: "moje / cały katalog", filtry (status, tagi AND, ocena, rok), sortowanie, kafelki/tabela; filtry w URL (query string)
- [x] Menu "Moje dzieła" / "Wszystkie dzieła" z zakładkami kategorii (decyzja autora po testach, ADR-020)
- [x] "Wszystkie dzieła": filtr "Mój status" i sortowanie (data dodania, tytuł, rok wydania) (decyzja autora po testach, ADR-020)
- [x] Wyszukiwarka: status z listy rozwijanej, wyniki od najnowszych (decyzja autora po testach)
- [x] Prywatne podejście: bez wyboru widoczności wpisu, przycisk "Udostępnij podejście domownikom" (decyzja autora po testach, ADR-021)
- [x] Migracja FTS5 (`works_fts`, `journal_fts`, triggery) + `toFtsQuery()`
- [x] `/search`: tekst + filtry + zakres
- [x] `/timeline`: aktywność miesiącami, ładowanie starszych
- [x] Playwright: podstawowy scenariusz end-to-end (desktop + mobile)
- [x] Ręczny test sekcji "Domownicy" na karcie dzieła na dwóch kontach (przeniesiony z M3)
**Akceptacja:** "zolw" znajduje "Żółw", wyszukiwanie po prefiksie działa, cudze prywatne notatki nie pojawiają się w wynikach (test), znaki specjalne w zapytaniu nie wywołują błędu.

## M5 - Raporty
- [x] `repo/reports.ts` z miarami z DATA_MODEL "Reguły raportów" + testy każdej miary
- [x] `/reports/[year]/[month]` - raport miesięczny
- [x] `/reports/[year]` - raport roczny z wykresami (Chart.js): aktywność per miesiąc, rozkład ocen
- [x] Eksport raportu do Markdowna
**Akceptacja:** dane z fixtury dają oczekiwane liczby; raporty czytelne na 390 px.

## M6 - Wdrożenie i dane
- [x] Obraz multi-arch (`buildx`, amd64 + arm64), użytkownik nie-root, healthcheck
- [x] Automatyczne migracje przy starcie
- [x] `scripts/backup.ts` + retencja; instrukcja crona i Harmonogramu zadań Windows w README
- [x] Eksport moich danych do JSON w `/settings`
- [x] README: instalacja, pierwszy admin, `tailscale serve`, przeprowadzka na inny host
**Akceptacja:** świeża instalacja z README od zera do działającej aplikacji przez `*.ts.net`; odtworzenie z backupu działa.

## M7 - Wersja angielska i publiczne repo
- [x] Infrastruktura i18n: słownik `en.ts` o kształcie `pl.ts`, `messages(locale)`, język w `locals`, `<html lang>`
- [x] Przełącznik PL / EN na pasku menu i na stronie logowania (ciasteczko, działa bez JS)
- [x] Wszystkie ekrany i komunikaty walidacji w wybranym języku
- [x] Nazwy kategorii i pól, formaty dat i liczb, nazwy miesięcy, eksport raportu do Markdowna w wybranym języku
- [x] Dokumentacja: ADR, CLAUDE.md, SPEC, ARCHITECTURE
- [x] Licencja MIT, README po angielsku, przegląd historii repo przed upublicznieniem
**Akceptacja:** przełącznik zmienia język każdego ekranu bez JS; test zgodności kluczy obu słowników; brak sekretów i danych prywatnych w historii repo.

---

## Pomysły / później
- `scripts/export-user.ts`: eksport JSON jednego użytkownika z CLI (w M6 wystarczył eksport w `/settings`, ADR-026)
- Okładki (upload z walidacją typu i rozmiaru albo pobieranie z API)
- Scalanie duplikatów dzieł (admin)
- Raport domowy: wspólnie obejrzane, zgodność ocen
- Metadane z API: TMDB (filmy), IGDB (gry), Open Library (książki)
- Import: Letterboxd, Goodreads, Steam
- PWA (ikona na ekranie głównym, offline szkic wpisu)
- "Rok temu tego dnia" na stronie głównej
- Motywy kolorystyczne / tryb ciemny
- Dostęp w LAN bez Tailscale (wymaga ADR)
- Tagi osobiste: autouzupełnianie w formularzu podejścia, zmiana nazwy i usuwanie nieużywanych
- Filtr po tagach osobistych w widoku kategorii i wyszukiwarce (M4: tylko tagi wspólne)
- Strona główna: skrót bieżącego miesiąca (SPEC 4.3; po raportach z M5)
- Wyszukiwarka: ranking trafności zamiast kolejności alfabetycznej, stronicowanie wyników ponad 100
- CLI (`user:create`) po angielsku; język zapisany na koncie zamiast w ciasteczku (M7: per urządzenie, ADR-027)
