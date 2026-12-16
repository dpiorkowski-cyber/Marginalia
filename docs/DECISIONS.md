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

## ADR-007 (2026-11-12) Konfiguracja przez `src/env.ts` i zatwierdzone skrypty instalacyjne
**Decyzja:** zmienne środowiskowe serwera deklarujemy w `src/env.ts` (`defineEnvVars`, SvelteKit 3) i czytamy z `$app/env/private`; `HOST`, `PORT` i `ORIGIN` czyta bezpośrednio adapter-node. Moduły używane także poza SvelteKitem (CLI, testy) nie importują `$app/*`: `openDatabase(path)` w `db/client.ts` jest czystą funkcją, a połączenie aplikacji (`getDb()` w `db/index.ts`) otwiera się leniwie. Skrypty instalacyjne npm 11 są dopuszczone tylko dla `better-sqlite3` (kompilacja modułu natywnego) i `esbuild` (pole `allowScripts` w `package.json`, wpisy przypięte do wersji).
**Powód:** w SvelteKit 3 nie ma `$env/dynamic/private`; jedna deklaracja z wartością domyślną i opisem. Leniwe połączenie sprawia, że `vite build` nie tworzy pliku bazy. Blokada skryptów instalacyjnych ogranicza ryzyko łańcucha dostaw.
**Konsekwencje:** po aktualizacji `better-sqlite3` lub `esbuild` trzeba ponownie zatwierdzić skrypty (`npm approve-scripts <pkg>`), inaczej moduł natywny się nie zbuduje.

## ADR-008 (2026-11-12) Skrypty TypeScript uruchamiane natywnie przez Node 24
**Decyzja:** CLI (`db:migrate`, `db:seed`, `user:create`, później backup i eksport) to pliki `.ts` uruchamiane bezpośrednio przez `node` (natywne usuwanie typów) z `--env-file-if-exists=.env`. Importy względne zawierają rozszerzenie `.ts`, a skrypty nie korzystają z aliasów SvelteKita.
**Powód:** bez dodatkowych zależności (`tsx`, `dotenv`); Node 24 obsługuje to stabilnie.
**Konsekwencje:** w tych plikach dozwolona jest tylko składnia TS, którą da się usunąć bez transpilacji (bez `enum`, `namespace` i parameter properties). Uruchamianie w obrazie produkcyjnym zostanie rozstrzygnięte w M6.

## ADR-009 (2026-11-12) W kontenerze `HOST=0.0.0.0`, ekspozycję ogranicza mapowanie portu
**Decyzja:** w Dockerze aplikacja nasłuchuje na `0.0.0.0` wewnątrz kontenera, a `docker-compose.yml` publikuje port wyłącznie na pętli zwrotnej hosta (`127.0.0.1:7228:7228`). `HOST=127.0.0.1` z `.env.example` dotyczy uruchamiania bez Dockera. Build obrazu kompiluje `better-sqlite3` z nagłówkami Node dołączonymi do obrazu (`npm_config_nodedir=/usr/local`).
**Powód:** przy `127.0.0.1` wewnątrz kontenera ruch z hosta by do niego nie docierał; mapowanie na pętlę zwrotną zachowuje założenie ADR-004 (dostęp tylko przez `tailscale serve`). Lokalne nagłówki uniezależniają build od pobierania z nodejs.org (zdarzały się timeouty).
**Konsekwencje:** zmiana mapowania portu na `0.0.0.0` wystawiłaby aplikację w LAN, co wymaga osobnej decyzji (zob. ARCHITECTURE "Dostęp: LAN vs Tailscale"). Automatyczne migracje przy starcie i obraz multi-arch są w zakresie M6.

## ADR-010 (2026-11-12) Logowanie: limiter w pamięci, jednakowy błąd, `COOKIE_SECURE` domyślnie włączone
**Decyzja:** limiter (5 nieudanych prób na 15 min per para IP + login) trzyma stan w pamięci procesu (`auth/rate-limit.ts`, maks. 10 000 kluczy). Zły login, złe hasło i zablokowane konto dają ten sam komunikat; dla nieistniejącego loginu hasło jest weryfikowane względem sztucznego hasha, żeby czas odpowiedzi nie zdradzał istnienia konta. `COOKIE_SECURE` jest włączone, chyba że ustawiono dokładnie `false`. Parametr `?redirectTo=` przyjmuje tylko ścieżki względne.
**Powód:** jeden proces Node i kilku użytkowników; brak potrzeby Redisa. Bezpieczne wartości domyślne.
**Konsekwencje:** restart zeruje liczniki. Za `tailscale serve` adapter-node widzi wszystkich klientów jako `127.0.0.1`, więc limiter działa w praktyce per login; przekazanie prawdziwego IP (`ADDRESS_HEADER`/`XFF_DEPTH` w adapter-node) do rozstrzygnięcia przy wdrożeniu w M6.

## ADR-011 (2026-11-12) Konta: dwie warstwy autoryzacji, hasła tymczasowe, migracje w Dockerze od M6
**Decyzja:**
- Autoryzacja w dwóch warstwach: hook (`guardRedirect`) przekierowuje anonimów na `/login` (publiczne są tylko `/login` i `/healthz`) i zamyka konto z hasłem tymczasowym w `/settings`; niezależnie każdy `load` i każda akcja wywołuje `requireUser`/`requireAdmin`. Layout `(app)/admin` nie zastępuje wywołań w akcjach.
- Hasło tymczasowe (nowe konto, reset) generuje aplikacja: 16 znaków bez znaków mylących (~93 bity), pokazywane adminowi jeden raz. Reset i blokada wylogowują użytkownika ze wszystkich sesji; zmiana własnego hasła wylogowuje pozostałe sesje. Admin nie może zablokować ani zresetować samego siebie.
- Minimalna długość hasła: 10 znaków, bez reguł złożoności; maksymalnie 256.
- Logika (logowanie, zmiana hasła, operacje admina) w funkcjach przyjmujących `db`, testowanych na bazie in-memory; trasy tylko parsują formularz i mapują wynik na odpowiedź.
- Obraz Dockera nie uruchamia migracji do M6 (punkt "Automatyczne migracje przy starcie").
**Powód:** obrona w głąb przy minimalnej złożoności; zalecenia NIST SP 800-63B (długość zamiast reguł złożoności).
**Konsekwencje:** do M6 logowanie działa lokalnie (`npm run db:migrate`, `npm run user:create`, `npm run dev`), a nie w kontenerze. Nowe publiczne ścieżki trzeba świadomie dopisać do `PUBLIC_PATHS` w `auth/guards.ts`.

## ADR-012 (2026-11-13) Katalog w M2: dopasowanie tytułów w JS, tagi poza historią, kategorie z seeda
**Decyzja:**
- Do czasu FTS5 (M4) autouzupełnianie i wykrywanie duplikatów porównują tytuły w JS: `foldText()` (małe litery, bez znaków diakrytycznych, w tym `ł`, bez interpunkcji) na tytułach pobranych z bazy. Duplikat = ta sama kategoria i równy znormalizowany tytuł lub tytuł oryginalny; ukryte dzieła są pomijane. Ostrzeżenie działa bez JS (formularz wraca z kodem 409 i polem "dodaj mimo to").
- `work_revisions` zapisuje zmiany pól dzieła (w tym `extra.*` i kategorii), ale nie dodawanie i usuwanie tagów.
- Kategorie i tagi startowe trafiają do bazy przez `npm run db:seed` (upsert po `slug`, tagi bez nadpisywania); nazwy i etykiety są w `pl.ts`.
- W M2 do dzieła prowadzą tylko "Dodaj dzieło" i autouzupełnianie; listy i widoki kategorii są w M4.
**Powód:** najprostsze rozwiązanie spełniające kryteria M2; przy 10 tys. dzieł pełne przejście po tytułach trwa milisekundy.
**Konsekwencje:** w M4 `suggestWorks` i `findPossibleDuplicates` przechodzą na `works_fts`. Świeża instalacja wymaga `npm run db:seed` (do opisania w README w M6).

## ADR-013 (2026-11-14) Podejścia w M3: "dziś" w `Europe/Warsaw`, usuwanie z potwierdzeniem, ukryte dzieła
**Decyzja (autor, plan M3):**
- "Dziś" (domyślna data rozpoczęcia, zakończenia i wpisu) liczy `todayIso()` w `src/lib/dates.ts` w stałej strefie `Europe/Warsaw`, niezależnie od strefy serwera i przeglądarki.
- Status `completed`/`dropped` z pustą datą zakończenia: skrypt formularza wpisuje dziś, a bez JS robi to serwer przy zapisie (`resolveEngagementFields()` w `src/lib/engagement-rules.ts`, wspólne dla serwera i UI). Data zakończenia tylko dla tych statusów i nie wcześniej niż rozpoczęcie; z JS zmiana na inny status czyści datę zakończenia, bez JS serwer zwraca błąd walidacji.
- Usuwanie podejścia usuwa też jego wpisy (`ON DELETE CASCADE`) i wymaga zaznaczenia pola potwierdzenia (działa bez JS).
- Podejście do ukrytego dzieła: właściciel nadal widzi podejście i wpisy, tytuł jest bez linku do karty (karta ukrytego dzieła to 404 dla nie-adminów).
- Strona `/engagements/[id]` istnieje tylko dla właściciela; inni dostają 404 (bez zdradzania, że podejście istnieje). Repozytoria `engagements.ts` i `personal-tags.ts` filtrują po `user_id = viewerId`; podpięcie tagu osobistego sprawdza, że tag i podejście należą do tej samej osoby (`NotOwnerError`).
- Tagi osobiste normalizowane jak wspólne (`normalizeTagName`); nieużywane tagi osobiste zostają w bazie.
**Powód:** jedna strefa domowników, progressive enhancement, obrona w głąb przy izolacji danych.
**Konsekwencje:** zmiana strefy wymaga zmiany stałej `APP_TIME_ZONE`. Zarządzanie (zmiana nazwy, usuwanie) tagów osobistych to osobna funkcja na później.

## ADR-014 (2026-11-14) Markdown: `marked` + `sanitize-html`, render tylko na serwerze
**Decyzja (autor, plan M3):** `renderMarkdown()` w `src/lib/markdown.ts` parsuje Markdown przez `marked` (GFM, `breaks`), przy czym surowy HTML z treści jest escapowany (pokazywany jako tekst), a obrazki zastępowane tekstem alternatywnym. Wynik przechodzi przez `sanitize-html` z allowlistą tagów (akapity, nagłówki, listy, cytaty, kod, tabele, linki; bez `img`, `iframe`, `style`, atrybutów `on*`/`style`/`class`), linki tylko `http`, `https`, `mailto` (bez protokołu względnego), każdy z `rel="noopener noreferrer"`. Markdown renderuje wyłącznie serwer: listy wpisów dostają gotowy HTML z `load`, podgląd z JS idzie przez `POST /api/markdown/preview` (wymaga sesji, limit 20 000 znaków), bez JS przez przycisk "Podgląd" (`intent=preview` w akcji formularza). `{@html}` występuje tylko w `EntryForm` i `EntryList` (punktowe wyłączenie reguły `svelte/no-at-html-tags` z komentarzem).
**Powód:** `isomorphic-dompurify` ciągnie `jsdom`; `sanitize-html` działa na `htmlparser2`, jest lżejszy i wystarcza, skoro render odbywa się tylko po stronie serwera. Podwójna ochrona (escapowanie HTML na etapie parsera + allowlista) pokrywa także warianty zaciemnione.
**Konsekwencje:** nowe zależności `marked`, `sanitize-html` (+ `@types/sanitize-html` w dev). `src/lib/markdown.ts` nie może trafić do komponentów (konwencja; w razie potrzeby przenieść do `src/lib/server/`). Rozszerzenie składni (np. obrazki) wymaga zmiany allowlisty i testów z `markdown.spec.ts`.

## ADR-015 (2026-11-14) Serwer czyści datę zakończenia przy statusie innym niż ukończone/porzucone
**Decyzja (autor, po testach M3):** `resolveEngagementFields()` przy statusie `planned`/`in_progress` ustawia `finished_on` na `NULL` zamiast zwracać błąd walidacji. Zmienia regułę z ADR-013 ("bez JS serwer zwraca błąd walidacji").
**Powód:** bez JS zmiana statusu z "Porzucone" na "W trakcie" wymagała ręcznego czyszczenia daty; teraz zachowanie jest takie samo z JS i bez JS.
**Konsekwencje:** usunięty komunikat `finishedOnlyWhenFinished`. Stara data zakończenia przepada przy zmianie statusu (tak samo jak dotąd z JS).

## ADR-016 (2026-11-14) Menedżer pakietów: pnpm zamiast npm
**Decyzja (autor):** projekt przechodzi na pnpm (wersja przypięta w `package.json`, pole `packageManager`). Lockfile `pnpm-lock.yaml` powstał przez `pnpm import` z `package-lock.json`, bez zmiany wersji zależności. Ustawienia pnpm są w `pnpm-workspace.yaml` (projekt nie jest monorepo): `allowBuilds` (skrypty instalacyjne tylko dla `esbuild`, zgoda autora) i `engineStrict: true` (pnpm 12 nie czyta tego z `.npmrc`).
**Powód:** decyzja autora; ścisły `node_modules` pnpm wyłapuje niezadeklarowane zależności (phantom dependencies).
**Konsekwencje:** zastępuje część ADR-007 o zatwierdzaniu skryptów: zamiast `allowScripts` w `package.json` jest `allowBuilds` w `pnpm-workspace.yaml`; nowy pakiet ze skryptem instalacyjnym przerywa `pnpm install` (`ERR_PNPM_IGNORED_BUILDS`), dopóki autor go nie zatwierdzi. `better-sqlite3` 13 ma gotowe binarki (`prebuilds`), więc nie potrzebuje skryptu. Na Windowsie rozszerzenia VS Code (Tailwind, Svelte) blokują pliki `.node` w `node_modules`; przed jego usunięciem trzeba zatrzymać ich serwery.

## ADR-017 (2026-12-07) FTS5: tabele contentless z zamianą liter, ręczna migracja
**Decyzja (autor, plan M4, decyzja nr 1):** `works_fts` i `journal_fts` to tabele contentless (`content=''`, `contentless_delete=1`), a nie external content z pierwotnego DATA_MODEL. Triggery zapisują do nich tekst po zamianie liter, których `unicode61 remove_diacritics 2` nie upraszcza; `toFtsQuery()` robi tę samą zamianę (`foldForFts()`, `FTS_FOLDS`). Migracja `drizzle/0003_fts.sql` jest ręczna (`pnpm db:generate --custom --name fts`), wygenerowana raz skryptem i zapisana jako zwykły SQL. `suggestWorks` i `findPossibleDuplicates` szukają przez `works_fts`; duplikat nadal rozstrzyga równość `foldText()`.
**Powód:** SQLite 3.54 nie zamienia "ł" na "l" ("lodz" nie znajdowało "Łódź"), a external content indeksuje tekst dokładnie taki, jak w tabeli źródłowej. Przy wdrażaniu okazało się, że tak samo jest z "ø", "đ" i "ß", więc zamiana obejmuje ten sam zestaw liter co `foldText()` z ADR-012 (a nie samo "ł"). Bez tego wykrywanie duplikatów działałoby gorzej niż w M2 (np. "Soren" nie trafiałoby w "Søren"). Zamiana w SQL (zagnieżdżone `replace()`) zamiast funkcji zdefiniowanej w Node: triggery działają też przy edycji bazy innym narzędziem (`sqlite3`).
**Konsekwencje:** z FTS czytamy tylko `rowid`; `snippet()` i `highlight()` nie zadziałają (fragment notatki w `/search` wycinamy w JS z `journal_entries.body_md`). Zmiana listy liter wymaga nowej migracji, która przebuduje tabele FTS; test w `fts.spec.ts` sprawdza zgodność `FTS_FOLDS` z `0003_fts.sql`. Autouzupełnianie dopasowuje teraz początki słów (prefiks), a nie dowolny fragment tytułu.

## ADR-018 (2026-12-07) Wyszukiwarka: wyniki per dzieło, tylko moje notatki, limit 100
**Decyzja:** `/search` (`repo/search.ts`) zwraca dzieła posortowane po tytule (polska kolejność w JS), najwyżej 100 (`SEARCH_LIMIT`, z komunikatem o obcięciu). "Tylko moje": moje podejścia (także do ukrytych dzieł) spełniające filtry; tekst pasuje do pól dzieła albo do moich wpisów **tego samego podejścia**. "Cały katalog": widoczne dzieła; tekst pasuje do pól dzieła albo do moich wpisów do niego; status, ocena i daty nie działają (jak w widoku kategorii), przy wyniku pokazujemy wszystkie moje podejścia. Do każdego dzieła maks. 3 pasujące moje notatki z fragmentem (`makeSnippet`, części tekstu z `<mark>`, bez `{@html}`). Zakres dat zgodnie z decyzją autora nr 4 z planu M4. Pusty formularz nie uruchamia wyszukiwania.
**Powód:** bez rankingu bm25 (wyniki łączą dzieła i notatki) przewidywalna jest kolejność alfabetyczna; limit trzyma czas odpowiedzi w normie SPEC. Notatki wyłącznie własne w obu zakresach - zasada twarda nr 2 z CLAUDE.md.
**Konsekwencje:** brak stronicowania wyników (przy obcięciu trzeba zawęzić zapytanie); ewentualny ranking trafności do "Pomysły / później".
**Zmiana (autor, 2026-12-07, po testach ręcznych):** status to lista rozwijana (jeden status), w obu zakresach; w "Cały katalog" znaczy "mam podejście do dzieła z tym statusem". Wyniki od najnowszych zamiast po tytule: "Tylko moje" według ostatniej aktywności pasujących podejść (jak w widoku kategorii), "Cały katalog" według daty dodania dzieła; remis rozstrzyga tytuł.

## ADR-019 (2026-12-07) Testy end-to-end: Playwright na buildzie produkcyjnym z bazą tymczasową
**Decyzja (autor, plan M4, decyzja nr 5):** nowa zależność deweloperska `@playwright/test`. `pnpm test:e2e` = `playwright test`; serwer z `playwright.config.ts` robi `pnpm build`, przygotowuje bazę (`tests/e2e/setup-db.ts`: migracje, seed, konta `ala` i `bob` z hasłem testowym z `tests/e2e/constants.ts`) w katalogu tymczasowym systemu (`marginalia-e2e`) i uruchamia `node build` na porcie 7237 (`HOST=127.0.0.1`, `COOKIE_SECURE=false`). Dwa projekty w Chromium: `desktop` i `phone` (390 px, dotyk), jeden worker. Przeglądarka: `pnpm exec playwright install chromium` (jednorazowo). `test:e2e` nie wchodzi do `check/lint/test`.
**Powód:** build produkcyjny sprawdza to, co faktycznie trafia do obrazu (adapter-node, CSP, ciasteczka), a osobny port i baza w katalogu tymczasowym nie ruszają serwera dev ani `data/`. `setup-db.ts` odmawia pracy, jeśli `DATABASE_PATH` nie wskazuje bazy e2e. Telefon w Chromium zamiast WebKit: bez drugiej przeglądarki do pobrania.
**Konsekwencje:** pierwsze uruchomienie trwa dłużej (build). Testy na wspólnej bazie używają tytułów z nazwą projektu. Brak testów WebKit (Safari na iPhonie) - do ręcznego sprawdzenia na telefonie.

## ADR-020 (2026-12-07) Menu: "Moje dzieła" i "Wszystkie dzieła" z zakładkami kategorii
**Decyzja (autor, po testach ręcznych M4):** lista kategorii z licznikami znika z lewego menu. Zamiast niej dwa linki: "Moje dzieła" (`/mine/[[slug]]`, moje podejścia) i pod nim "Wszystkie dzieła" (`/catalog/[[slug]]`, cały katalog, także dzieła innych). Na obu stronach u góry, na środku, zakładki: "Wszystkie" (domyślna, bez filtra kategorii) i kategorie, z licznikami (moje podejścia / widoczne dzieła). Zakres wynika ze ścieżki, nie z `?scope=`; filtry w query string zostają przy zmianie zakładki. Wspólny `load` w `src/lib/server/browse-page.ts`, widok w `BrowseView.svelte`. Stary adres `/c/<slug>` przekierowuje (301) z zachowaniem filtrów.
**Powód:** w menu wyglądało to jak "moje kategorie", a autor chce osobnego wejścia do swojego dziennika i do całego katalogu.
**Konsekwencje:** zmienia SPEC 4.3 (lewe menu, widok kategorii) i punkt 1 planu M4 (liczniki w menu -> liczniki na zakładkach). Layout `(app)` nie liczy już podejść przy każdej stronie; kategorie do formularza wyszukiwarki ładuje jej własny `load`.
**Uzupełnienie (2026-12-07, autor po testach):** "Wszystkie dzieła" dostają filtr "Mój status" (lista rozwijana: status mojego **ostatniego** podejścia, czyli tego pokazanego na liście, albo "Nie w moim dzienniku") i sortowanie: data dodania (domyślne, od najnowszych, jak wyniki wyszukiwarki), tytuł, rok wydania (nieznany na końcu). Parametry `status` i `sort` w query string mają osobne dozwolone wartości dla każdego zakresu; ocena i rok ukończenia w katalogu są ignorowane.

## ADR-021 (2026-12-07) Prywatne podejście: bez wyboru widoczności wpisu, przycisk "Udostępnij"
**Decyzja (autor, po testach ręcznych M4):** w prywatnym podejściu formularz wpisu nie pokazuje pola widoczności (efektywna widoczność = min(wpis, podejście), więc wybór nic by nie zmienił). Formularz wysyła ukryte pole z dotychczasową wartością: nowy wpis dostaje "Tylko ja", edycja zachowuje zapisaną. Na stronie podejścia nad dziennikiem jest informacja "podejście prywatne" i przycisk "Udostępnij podejście domownikom" (akcja `?/share`, `shareEngagement(db, viewerId, id)`, tylko właściciel), który zmienia wyłącznie widoczność podejścia. Bez zmiany schematu.
**Powód:** wybór "Domownicy" przy wpisie w prywatnym podejściu sugerował, że domownicy zobaczą wpis.
**Konsekwencje:** udostępnienie podejścia nie odsłania istniejących wpisów: zapisane jako "Tylko ja" zostają prywatne, a wpisy zapisane wcześniej jako "Domownicy" stają się widoczne. Widoczność wpisu wybiera się po udostępnieniu podejścia. Zrealizowany pomysł "Podpowiedź przy wpisie Domownicy w prywatnym podejściu".

## ADR-022 (2026-12-07) Raporty: reguły liczenia doprecyzowane
**Decyzja (autor, plan M5):** raporty liczą wyłącznie dane zalogowanego (`user_id = viewer`), niezależnie od widoczności `household`. Okres to półotwarty przedział dni tekstowych `[od, do)` (`src/lib/report-period.ts`). Ukryte dzieła (`deleted_at`) się liczą (to moje podejścia), tytuł bez linku. "Top N" i "najwyżej oceniona" biorą tylko ukończone **z oceną**: ocena malejąco, potem późniejsza data ukończenia, potem tytuł po polsku. Średnia pomija brak oceny. Najdłuższy wpis = najdłuższa treść Markdown (`length(body_md)`) w okresie, pokazany jako skrót tekstu (200 znaków) z linkiem do podejścia. Najczęstsze tagi: dwie listy po 10 (wspólne, osobiste), liczone per podejście ukończone lub aktywne w okresie (każde raz), remis po nazwie. Aktywność per miesiąc: ukończone i wpisy, 12 miesięcy także pustych, jako **dwa osobne wykresy** (zmiana względem planu, gdzie były dwa słupki na jednej osi: serie mają różne skale, a jedna oś spłaszczyłaby ukończone). Rozkład ocen: ukończone w roku z oceną.
**Powód:** DATA_MODEL "Reguły raportów" nie rozstrzygał remisów, braku oceny ani ukrytych dzieł.
**Konsekwencje:** wynik zależy tylko od dat dnia, więc strefa czasowa nie ma znaczenia. Skrót wpisu przez wspólne `makeExcerpt()` (`src/lib/snippet.ts`), też na osi czasu.

## ADR-023 (2026-12-07) Wykresy: Chart.js ładowany w przeglądarce, tabela jako zapas
**Decyzja:** `chart.js` 4 (stack z CLAUDE.md) jako jedyna nowa zależność M5. Komponent `BarChart.svelte` ładuje Chart.js dynamicznie w `onMount` i rejestruje tylko potrzebne moduły (bar, osie, tooltip). Pod każdym wykresem tabela z tymi samymi liczbami w `<details>`: otwarta, dopóki wykres się nie narysuje (bez JS), canvas ma `aria-hidden`. Jedna seria na wykres, kolor `#b45309` (sprawdzony walidatorem palety: kontrast >= 3:1 na białym tle), bez legendy (tytuł nazywa serię), oś Y od zera z liczbami całkowitymi. CSP bez zmian: Chart.js rysuje na `<canvas>`, a style ustawia przez CSSOM; test e2e sprawdza brak błędów w konsoli.
**Powód:** SPEC 4.5 wymaga wykresów; Chart.js jest w stacku projektu. Dynamiczny import trzyma bibliotekę poza SSR i poza innymi stronami.
**Konsekwencje:** wykresy tylko z JS; dane zawsze dostępne w tabeli.

## ADR-024 (2026-12-08) Migracje i seed przy starcie kontenera, CLI jako źródła `.ts` w obrazie
**Decyzja (autor, plan M6):** `CMD` obrazu to `sh -c "node src/lib/server/db/migrate.ts && node src/lib/server/db/seed.ts && exec node build"`. Obraz runtime zawiera `drizzle/`, `src/` i `scripts/`, więc wszystkie CLI (migracje, seed, `create-user`, backup) działają w kontenerze tak samo jak lokalnie, bez osobnego bundla. CLI migracji kończy się kodem 1, gdy nie znajdzie migracji. Seed przy każdym starcie: kategorie są nadpisywane wartościami z kodu (aplikacja nie ma edycji kategorii), tagi startowe tylko dopisywane. Zastępuje punkt "migracje w Dockerze od M6" z ADR-011 i rozstrzyga sposób uruchamiania CLI z ADR-008.
**Powód:** błąd migracji widać w `docker compose logs`, a serwer nigdy nie startuje na starym ani pustym schemacie; zero nowych zależności. Hook `init` SvelteKita odrzucony: migracje w procesie serwera nie zatrzymałyby startu tak czytelnie i nie dałyby CLI w obrazie.
**Konsekwencje:** obraz jest większy o źródła (setki KB). `pnpm dev` nadal wymaga ręcznego `pnpm db:migrate`. Jeśli kiedyś pojawi się usuwanie tagów albo edycja kategorii, seed przy starcie trzeba zmienić tak, by nie przywracał usuniętych tagów ani nie nadpisywał zmian. Test `migrate.spec.ts` uruchamia oba CLI dwa razy na tym samym pliku bazy.
## ADR-025 (2026-12-08) Backup: retencja liczona po kopiach, nie po kalendarzu
**Decyzja (plan M6):** `runBackup()` (`src/lib/server/backup.ts`) robi kopię przez `db.backup()` do pliku tymczasowego `*.partial` i zmienia nazwę po zakończeniu. Nazwa `marginalia-YYYYMMDD-HHmm.db` w strefie `Europe/Warsaw`. Retencja: zostaje najnowsza kopia z każdego z 14 najnowszych dni, **które mają kopię**, i z każdego z 12 najnowszych takich miesięcy; reszta plików o tej nazwie jest usuwana, inne pliki nigdy. `BACKUP_DIR` czyta tylko skrypt (`process.env`, domyślnie `./data/backups`), więc nie trafia do `src/env.ts` (to zmienne aplikacji). Brak bazy = błąd i kod wyjścia 1, bez tworzenia pustej bazy.
**Powód:** przerwa w pracy hosta (wyłączony komputer, urlop) nie może skasować starszych kopii, a przerwany backup nie może zostawić pliku wyglądającego na pełną kopię. Czas polski, żeby nazwa zgadzała się z godziną w harmonogramie.
**Konsekwencje:** kilka kopii jednego dnia (np. ręczna przed aktualizacją) przeżywa tylko do następnej kopii tego dnia. Odtworzenie = plik kopii jako `data/marginalia.db` (test w `backup.spec.ts`).
## ADR-026 (2026-12-08) Eksport moich danych: jeden plik JSON z `/settings`
**Decyzja (plan M6):** `GET /settings/export` (`requireUser`) zwraca `marginalia-eksport-<login>-RRRRMMDD.json` z `exportUserData(db, viewerId)` (`src/lib/server/repo/export.ts`): `format: "marginalia-export"`, `version: 1`, `generatedAt`, login i nazwa, wszystkie moje tagi osobiste oraz moje podejścia (od najstarszego) z danymi dzieła (kategoria, pola dodatkowe, tagi wspólne, `hidden` dla dzieł ukrytych), moimi tagami osobistymi i wpisami (po dacie dnia). Tylko wiersze widza, także prywatne; cudze dane nigdy, nawet `household`. Bez `scripts/export-user.ts` (do "Pomysły / później"). Przycisk ukryty, dopóki konto ma hasło tymczasowe.
**Powód:** SPEC 4.7; jeden przenośny plik, który da się czytać bez aplikacji. Pole `version` pozwala kiedyś dodać import.
**Konsekwencje:** zmiana schematu podejść lub wpisów wymaga przejrzenia eksportu (i podbicia `version`, gdy zmienia się kształt). Testy izolacji w `export.spec.ts`, e2e w `smoke.spec.ts`.

## ADR-027 (2026-12-16) Wersja angielska: słowniki per język, język w ciasteczku
**Decyzja (autor, plan M7):** drugi słownik `src/lib/i18n/en.ts` o kształcie `pl.ts` (typ `Messages` z `types.ts`; brak lub nadmiar klucza = błąd TS, test zgodności kluczy). Język aktywny: ciasteczko `locale` (`pl`/`en`, rok, `HttpOnly`, `SameSite=Lax`), bez niego `Accept-Language`, domyślnie `pl`; bez kolumny w `users` (wybór per urządzenie). Przełącznik "PL / EN" to zwykły formularz POST na publiczną trasę `/locale` (działa bez JS i przed zalogowaniem). Komponenty biorą słownik z `page.data.locale`, serwer z `locals.locale`. Walidacja: `formSchemas(t)` buduje schematy zod per słownik (cache), `tags.ts` zwraca kody błędów (`tagErrorMessage`). `error(403/404)` bez tekstu: `+error.svelte` dobiera komunikat po statusie. Daty: `13.11.2026` (pl) i `13 Nov 2026` (en, jednoznaczne w UK i USA), liczby przez `Intl` z `t.locale.intl`. Nazwy kategorii i etykiety pól zostają w bazie po polsku (seed); UI tłumaczy kategorie po zapisanej nazwie, a pola po `key`; nieznane wartości pokazuje bez zmian. Tagi gatunkowe z seeda, sortowanie (`localeCompare('pl')`) i normalizacja tagów zostają polskie (dane wspólne). CLI (`user:create`) zostaje po polsku. W angielskim UI "podejście" = "experience", "domownicy" = "household".
**Powód:** publiczne repo i domownicy nieczytający po polsku; zero nowych zależności i zero migracji. Biblioteki i18n (np. Paraglide) odrzucone: dwa słowniki i jedna funkcja `messages()` wystarczą, a typ `Messages` pilnuje kompletności.
**Konsekwencje:** każdy nowy tekst trzeba dopisać do obu słowników. Tłumaczenie kategorii po nazwie działa, dopóki seed nadpisuje nazwy przy starcie (ADR-024); edycja kategorii w aplikacji wymagałaby tłumaczenia po `slug`. Playwright wysyła `Accept-Language: pl-PL` (`playwright.config.ts`).
