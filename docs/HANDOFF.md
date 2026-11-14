---
status: in-progress        # in-progress | blocked | phase-complete
phase: 3
branch: phase-3
updated: 2026-11-14 05:05
---

# HANDOFF - stan prac między sesjami

Faza N = kamień milowy MN z `docs/ROADMAP.md`, gałąź `phase-N`.

## Ostatnia sesja
- 2026-11-14: M3 punkt 1 gotowy. Tabele `engagements`, `personal_tags`, `engagement_personal_tags`,
  `journal_entries` w `schema.ts`, migracja `drizzle/0002_journal.sql`, stałe w `src/lib/journal.ts`
  (statusy, widoczność, typy wpisów, limity), testy schematu (CHECK-i, kaskada, unikalność tagów osobistych).
  `check`, `lint`, `test` zielone (140 testów).

## Następny krok
- M3, punkt 2 planu: "Dodaj do mojego dziennika" na karcie dzieła (`src/routes/(app)/works/[id]`).
  Utwórz `src/lib/server/repo/engagements.ts` (`createEngagement(db, viewerId, input)`,
  `listMyEngagementsForWork(db, viewerId, workId)`, `getMyEngagement(db, viewerId, id)`), helper "dziś"
  w strefie `Europe/Warsaw`, akcję formularza `?/startEngagement` (status domyślnie `in_progress` ->
  `started_on` = dziś), przekierowanie na `/engagements/[id]` (prosta strona tylko dla właściciela, inni: 404),
  lista moich podejść na karcie. Teksty w `pl.ts`. Testy izolacji repo na dwóch użytkownikach.
  Commit `feat: start engagements from the work page`.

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
- (uzupełniane w trakcie M3)
