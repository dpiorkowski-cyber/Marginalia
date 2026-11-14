---
status: phase-complete       # in-progress | blocked | phase-complete
phase: 3.1
branch: phase-3.1-pnpm
updated: 2026-11-14 21:40
---

# HANDOFF - stan prac między sesjami

Faza N = kamień milowy MN z `docs/ROADMAP.md`, gałąź `phase-N`.

## Faza 3.1 - migracja na pnpm (gałąź `phase-3.1-pnpm`)
- 2026-11-14: npm -> pnpm 12.18.0 (ADR-016). `pnpm import` z `package-lock.json`, te same wersje zależności.
  `pnpm-workspace.yaml`: `allowBuilds: esbuild` (zgoda autora), `engineStrict: true`. Usunięte
  `package-lock.json`, `.npmrc`, pole `allowScripts`. Zamienione odwołania npm/npx w dokumentacji, `CLAUDE.md`,
  `SKRYPTY/start.bat`, `Dockerfile`, `docs/AUTOPILOT.md`, `.claude/settings.json`, komunikatach i komentarzach.
  `lint`, `check`, `test` (211), `build`, `pnpm dev`, `docker build` + `/healthz` zielone.
- Autor: zaktualizować skrypt startowy środowiska autopilota na claude.ai (wg `docs/AUTOPILOT.md`), włączyć
  z powrotem rozszerzenie Tailwind CSS w VS Code, przebudować kontener (`SKRYPTY\start.bat docker`), push i
  merge `phase-3.1-pnpm` do `main`. Potem plan M4 (niżej).

## Ostatnia sesja
- 2026-11-14: M3 ukończone (punkty 1-6 planu, wszystkie checkboxy w ROADMAP).
  - Punkt 1: tabele dziennika, migracja `drizzle/0002_journal.sql`, stałe w `src/lib/journal.ts`, testy schematu.
  - Punkt 2: `src/lib/dates.ts` (`todayIso()` w `Europe/Warsaw`, `formatDay()`), `repo/engagements.ts`,
    akcja `?/startEngagement` na karcie dzieła, `EngagementSummary`, strona `/engagements/[id]` (tylko właściciel).
  - Punkt 3: edycja na `/engagements/[id]` (akcje `?/update`, `?/delete` z polem potwierdzenia), komponent
    `EngagementForm` (z JS podpowiedź daty zakończenia), reguły w `src/lib/engagement-rules.ts`
    (`resolveEngagementFields`), zod `engagementFormSchema` w `validation.ts`, `repo/personal-tags.ts`
    (`setEngagementTags`, `linkPersonalTag`, `listEngagementTags`, `NotOwnerError`), `updateEngagement` i
    `deleteEngagement` w `repo/engagements.ts`. ADR-013 (decyzje autora 2-4 i reguły dat).
  - Sprawdzone w przeglądarce (Playwright, testowa baza, z JS i bez JS): auto-data, walidacja, tagi, usuwanie,
    POST innego użytkownika -> 404. `check`, `lint`, `test` zielone (161 testów).

  - Punkt 4: wpisy. `src/lib/markdown.ts` (`renderMarkdown`, ADR-014), `repo/journal.ts` (`createEntry`,
    `listEntriesForMyEngagement`, `getMyEntry`, `updateEntry`, `deleteEntry`, `effectiveVisibility`),
    `server/entry-form.ts`, `entryFormSchema`, komponenty `EntryForm` i `EntryList`, style `.markdown` w
    `layout.css`, akcja `?/addEntry` na `/engagements/[id]`, strona `/entries/[id]/edit` (zapis, podgląd,
    usuwanie), `POST /api/markdown/preview`. Testy XSS (27 payloadów) i izolacji wpisów. Sprawdzone w
    przeglądarce z JS i bez JS. `check`, `lint`, `test` zielone (201 testów).

  - Punkt 5: `listHouseholdEngagementsForWork` (`repo/engagements.ts`) i `listHouseholdEntriesForWork`
    (`repo/journal.ts`, efektywna widoczność: wpis i podejście `household`), sekcja "Domownicy" na karcie dzieła
    (bez tagów osobistych, własne dane pominięte). Testy w `repo/household.spec.ts`. Sprawdzone w przeglądarce
    na dwóch kontach. `check`, `lint`, `test` zielone (207 testów).

  - Punkt 6: strona główna. `listMyInProgress` (`repo/engagements.ts`), `listMyRecentEntries`
    (`repo/journal.ts`), akcja `?/quickEntry` (notatka, dziś, prywatna; `createEntry` sprawdza właściciela),
    "W trakcie" z `<details>` "Szybki wpis" (2 kliknięcia), "Ostatnie wpisy" (10, z linkiem do podejścia).
    `EntryList` generyczny. Formularz wpisu domyślnie `private` (zgodnie ze SPEC: wpisy domyślnie prywatne).
  - Kryteria akceptacji M3: testy izolacji (`engagements.spec.ts`, `journal.spec.ts`, `household.spec.ts`,
    `home.spec.ts`) i sanityzacji (`markdown.spec.ts`). `check`, `lint`, `test` (210 testów) i `build` zielone;
    `marked`/`sanitize-html` nie trafiają do paczki klienckiej.

## Następny krok
- Faza 3 zakończona i sprawdzona ręcznie przez autora (2026-11-14). Autor: merge `phase-3` do `main`. Potem
  Claude: propozycja planu M4 (faza 4, gałąź `phase-4` z `main`), pierwszy krok - widok kategorii z listą dzieł.

## Zatwierdzony plan
Zatwierdzony przez autora 2026-11-13. Kroki realizuj po kolei; po każdym: `check`, `lint`, `test`,
odhaczenie w ROADMAP, aktualizacja tego pliku, commit (Conventional Commits).

**Zasada izolacji:** każda funkcja w `repo/engagements.ts`, `repo/journal.ts`, `repo/personal-tags.ts`
przyjmuje `viewerId`; dane osobiste filtrowane po `user_id = viewerId`, cudze tylko z
`visibility = 'household'`. Strona podejścia tylko dla właściciela (inni: 404).

1. **Tabele** (`feat: add engagements and journal tables`): migracja `0002_journal`, indeksy z DATA_MODEL,
   CHECK (`status`, `visibility`, `kind`, ocena 1-10), kaskadowe usuwanie wpisów z podejściem.
2. **"Dodaj do mojego dziennika"** (`feat: start engagements from the work page`): na karcie dzieła formularz
   ze statusem (domyślnie "w trakcie"; wtedy `started_on` = dziś) i przyciskiem; przekierowanie na
   `/engagements/[id]`; wiele podejść do jednego dzieła; lista moich podejść na karcie.
3. **Edycja podejścia** (`feat: edit engagement status, rating, dates and tags`): status, ocena 1-10
   (opcjonalna), daty, widoczność, tagi osobiste. Status "ukończone"/"porzucone" z pustą datą zakończenia:
   JS wpisuje dziś, bez JS robi to serwer przy zapisie. Walidacja: zakończenie >= rozpoczęcie; data
   zakończenia tylko dla ukończonych/porzuconych. Tagi osobiste unikalne w obrębie użytkownika;
   repozytorium sprawdza, że tag i podejście należą do tej samej osoby.
4. **Wpisy w Markdownie** (`feat: add journal entries with Markdown`): data (domyślnie dziś), typ
   (liked/disliked/thought/quote/note), treść (maks. 20 000 znaków), opcjonalna ocena chwilowa, widoczność;
   dodawanie, edycja (`/entries/[id]/edit`), usuwanie. `renderMarkdown()` w `src/lib/markdown.ts`: `marked`
   bez surowego HTML + `sanitize-html` (allowlista; linki tylko http/https/mailto z `rel="noopener noreferrer"`;
   bez obrazków); `{@html}` tylko na jej wyniku. Podgląd renderuje serwer: z JS `/api/markdown/preview`,
   bez JS przycisk "Podgląd". Informacja, gdy wpis "domowy" jest w prywatnym podejściu.
5. **"Domownicy" na karcie dzieła** (`feat: show household engagements on the work page`): cudze podejścia
   `household` (kto, status, ocena, daty) i ich wpisy tylko przy efektywnej widoczności `household`
   (min z wpisu i podejścia); cudze tagi osobiste nigdy.
6. **Strona główna** (`feat: add in-progress list and recent entries to home`): "W trakcie" (moje
   `in_progress`) z szybkim wpisem w 2 kliknięciach (`<details>` + "Zapisz", typ notatka, data dziś);
   "Ostatnie wpisy": moich 10 ostatnich z wyrenderowanym Markdownem i linkiem do podejścia.

**Testy:** izolacja na dwóch użytkownikach (prywatne A niewidoczne dla B, `household` widoczne, wpis
`household` w prywatnym podejściu niewidoczny, B nie edytuje/usuwa danych A i nie podpina swojego tagu
pod podejście A); sanityzacja Markdownu (`<script>`, `<img onerror>`, `javascript:` w linkach i w składni
Markdowna, `<iframe>`, `on*`, `style`, `data:`, warianty zaciemnione); walidacja podejścia, automatyczna
data zakończenia, normalizacja tagów osobistych, "W trakcie" i ostatnie wpisy tylko z moich danych.

**Decyzje autora (do ADR w trakcie M3):**
1. `sanitize-html` + `marked` zamiast `isomorphic-dompurify` (bez `jsdom`); Markdown renderuje tylko serwer.
2. Usuwanie podejścia razem z wpisami, z potwierdzeniem przez zaznaczenie pola.
3. "Dziś" liczone w strefie `Europe/Warsaw` (stała w kodzie).
4. Podejście do ukrytego dzieła: właściciel widzi podejście i wpisy; tytuł bez linku do karty.

## Blokery / do sprawdzenia przez autora
- Brak.

## Do ręcznego sprawdzenia przed merge do main
- Sprawdzone przez autora 2026-11-14 (prawdziwa baza po `npm run db:migrate`, serwer dev, także telefon w LAN):
  wpisy (dodawanie, edycja, usuwanie), Markdown, edycja podejścia, usuwanie podejścia, strona główna na
  telefonie, układ `/engagements/[id]` przy 360 px - działa.
- Docker: obraz przebudowany, kontener `healthy` na zmigrowanej bazie. 500 (`SQLITE_IOERR_SHMOPEN`) był
  przez równolegle działający serwer dev na tej samej bazie WAL (proces Windows + kontener Linux). `start.bat`
  teraz tego pilnuje, sam uruchamia Docker Desktop, a dev startuje na `0.0.0.0`. Logowanie, wylogowanie i dane
  w kontenerze sprawdzone przez autora. 403 przy wylogowaniu ("Cross-site POST") był przez `ORIGIN` z `.env`
  ustawiony na port dev; `ORIGIN` czyta tylko adapter-node, więc w `.env` ma być adres kontenera (teraz
  `http://localhost:7228`, docelowo `*.ts.net` w M6), a po zmianie kontener trzeba odtworzyć (`docker compose
  up -d`). Niesprawdzone: autostart Docker Desktop. Automatyczne migracje w kontenerze to M6.
- Przeniesione do M4 (decyzja autora 2026-11-14): ręczne testy sekcji "Domownicy" na dwóch kontach. Bez listy
  dzieł (widok kategorii w M4) trudno trafić na kartę dzieła drugiego użytkownika; testy automatyczne
  (`household.spec.ts`) zostają w M3.
- Zrobione 2026-11-14 (ADR-015): serwer sam czyści datę zakończenia przy statusie innym niż
  ukończone/porzucone (wcześniej bez JS był błąd walidacji).

## Uwagi z testów autora (do planu M4)
- Brak listy dzieł: po dodaniu dzieła nie da się do niego wrócić z menu (tylko adres `/works/N`). Widok
  kategorii z "cały katalog" jako pierwszy krok M4.
- Wpis "Domownicy" w prywatnym podejściu jest niewidoczny dla innych (efektywna widoczność). Do rozważenia
  w M4: wyraźniejsza podpowiedź, by udostępnić całe podejście.
