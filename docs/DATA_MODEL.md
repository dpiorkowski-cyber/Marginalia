# Marginalia - model danych

SQLite, Drizzle ORM. Wszystkie id: `INTEGER PRIMARY KEY` (autoincrement). Znaczniki czasu jako `TEXT` ISO 8601 UTC, daty dnia jako `TEXT` `YYYY-MM-DD`.
Włączone: `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`.

## Diagram relacji
```
users 1--* sessions
users 1--* engagements *--1 works *--1 categories
works *--* tags            (work_tags)
works 1--* work_revisions
engagements 1--* journal_entries
users 1--* personal_tags *--* engagements   (engagement_personal_tags)
```

## Tabele

### users
| kolumna | typ | uwagi |
|---|---|---|
| id | int pk | |
| username | text unique not null | login, małe litery |
| display_name | text not null | |
| password_hash | text not null | argon2id |
| role | text not null | `admin` \| `user` |
| must_change_password | int (bool) | po resecie przez admina |
| created_at | text | |
| disabled_at | text null | zablokowane konto |

### sessions
| kolumna | typ | uwagi |
|---|---|---|
| id | text pk | SHA-256 (hex) tokenu z ciasteczka |
| user_id | int fk users | on delete cascade |
| expires_at | text | 30 dni, odnawiane przy aktywności (sliding) |
| created_at | text | |

### categories
| kolumna | typ | uwagi |
|---|---|---|
| id | int pk | |
| slug | text unique | `games`, `films`, `videos`, `books`, `poems`, `other` |
| name | text | nazwa PL |
| icon | text | nazwa ikony |
| sort_order | int | |
| field_schema | text (JSON) | definicja pól dodatkowych, patrz niżej |

Seed `field_schema`:
- games: `platform` (text), `hours_played` (number)
- films: `director` (text), `runtime_min` (number)
- videos: `url` (url), `channel` (text)
- books: `pages` (number), `publisher` (text)
- poems: `collection` (text)
- other: brak

Format: `[{ "key": "platform", "label": "Platforma", "type": "text" | "number" | "url" }]`. Wartości trzymane w `works.extra`, walidowane dynamicznie (zod) według schematu kategorii.

### works
| kolumna | typ | uwagi |
|---|---|---|
| id | int pk | |
| category_id | int fk categories | |
| title | text not null | |
| original_title | text null | |
| creator | text null | autor / reżyser / studio / kanał |
| year | int null | |
| description | text null | krótki opis ogólny (plain text, max 2000 znaków) |
| extra | text (JSON) | pola kategorii |
| external_ids | text (JSON) | na później: `{ "tmdb": ..., "igdb": ... }` |
| created_by | int fk users | |
| created_at, updated_at | text | |
| deleted_at | text null | soft delete (admin) |

Indeksy: `(category_id, title)`, `(deleted_at)`.

### work_revisions
| kolumna | typ | uwagi |
|---|---|---|
| id | int pk | |
| work_id | int fk works | |
| user_id | int fk users | kto zmienił |
| changed_at | text | |
| changes | text (JSON) | `{ "field": { "from": ..., "to": ... } }` |

### tags (wspólne)
| kolumna | typ | uwagi |
|---|---|---|
| id | int pk | |
| name | text unique | znormalizowane: lowercase, trim, pojedyncze spacje |
| tag_group | text null | `genre` \| `mood` \| `theme` \| null |

### work_tags
`work_id` fk, `tag_id` fk, `added_by` fk users, pk `(work_id, tag_id)`.

### engagements (podejścia)
| kolumna | typ | uwagi |
|---|---|---|
| id | int pk | |
| user_id | int fk users | |
| work_id | int fk works | |
| status | text not null | `planned` \| `in_progress` \| `completed` \| `dropped` |
| rating | int null | CHECK 1..10 |
| started_on | text null | `YYYY-MM-DD` |
| finished_on | text null | data ukończenia albo porzucenia |
| visibility | text not null | `private` \| `household`, domyślnie `private` |
| created_at, updated_at | text | |

Indeksy: `(user_id, status)`, `(user_id, finished_on)`, `(user_id, started_on)`, `(work_id)`.
Brak unique `(user_id, work_id)`, bo do jednego dzieła można mieć kilka podejść.

### personal_tags
`id`, `user_id` fk, `name`; unique `(user_id, name)`.

### engagement_personal_tags
`engagement_id` fk, `personal_tag_id` fk, pk złożony. Musi zachodzić: tag i podejście należą do tego samego użytkownika (sprawdzane w repozytorium).

### journal_entries (wpisy)
| kolumna | typ | uwagi |
|---|---|---|
| id | int pk | |
| engagement_id | int fk engagements | on delete cascade |
| user_id | int fk users | zdenormalizowane, do szybkiego filtrowania |
| entry_date | text not null | `YYYY-MM-DD` |
| kind | text not null | `liked` \| `disliked` \| `thought` \| `quote` \| `note` |
| body_md | text not null | Markdown, max 20 000 znaków |
| rating_snapshot | int null | ocena chwilowa 1..10 |
| visibility | text not null | `private` \| `household`; efektywna widoczność = min(wpis, podejście) |
| created_at, updated_at | text | |

Indeksy: `(user_id, entry_date)`, `(engagement_id, entry_date)`.

## Wyszukiwanie pełnotekstowe (FTS5)
```sql
CREATE VIRTUAL TABLE works_fts USING fts5(
  title, original_title, creator, description,
  content = '', contentless_delete = 1,
  tokenize = 'unicode61 remove_diacritics 2'
);
CREATE VIRTUAL TABLE journal_fts USING fts5(
  body_md,
  content = '', contentless_delete = 1,
  tokenize = 'unicode61 remove_diacritics 2'
);
```
- Tabele **contentless** (ADR-017): `rowid` = `works.id` / `journal_entries.id`, z FTS czytamy tylko `rowid`, treść zawsze z tabel źródłowych.
- Tokenizer nie zamienia liter `ł Ł ø Ø đ Đ ß`, więc triggery zapisują tekst po zamianie na `l L o O d D ss` (zagnieżdżone `replace()`). Ta sama zamiana jest w `foldForFts()` (`src/lib/server/fts.ts`, `FTS_FOLDS`); test pilnuje zgodności z migracją.
- Triggery `AFTER INSERT / UPDATE OF ... / DELETE` (usunięcie + wstawienie przy zmianie) utrzymują obie tabele w synchronizacji, także przy kaskadowym usunięciu wpisów. Migracja `drizzle/0003_fts.sql` jest ręczna (drizzle-kit nie generuje FTS) i wypełnia tabele istniejącymi wierszami.
- `toFtsQuery(input, { columns })`: dzieli tekst na słowa (litery i cyfry, maks. 16), stosuje `foldForFts()`, każde słowo opakowuje w cudzysłów i dodaje `*` (prefiks), słowa łączy przez AND; opcjonalnie zawęża do kolumn (`{title original_title} : (...)`). Dla tekstu bez słów zwraca `null` i zapytania nie wykonujemy. `toFtsPhrase()` buduje frazę bez prefiksu (kandydaci na duplikaty).
- Ukryte dzieła (`deleted_at`) są w indeksie; filtrujemy je przy złączeniu z `works`.
- Wyniki z `journal_fts` **zawsze** łączone z `journal_entries` i filtrowane po `user_id = viewer` (w trybie "tylko moje").
- Do rozważenia przy optymalizacji: `prefix='2 3'` w definicji FTS.

## Reguły widoczności
Użytkownik V widzi:
- wszystkie dzieła z `deleted_at IS NULL` (ukryte tylko przez własne podejścia),
- swoje podejścia, wpisy i tagi osobiste,
- cudze podejścia z `visibility = 'household'`,
- cudze wpisy z `visibility = 'household'`, których podejście też ma `household`,
- cudzych tagów osobistych nie widzi nigdy.

## Reguły raportów (per użytkownik, okres = miesiąc lub rok)
| Miara | Definicja |
|---|---|
| Ukończone | `status = 'completed' AND finished_on` w okresie |
| Porzucone | `status = 'dropped' AND finished_on` w okresie |
| Rozpoczęte | `started_on` w okresie |
| Aktywne | podejścia z co najmniej jednym wpisem z `entry_date` w okresie |
| Liczba wpisów | `journal_entries.entry_date` w okresie |
| Średnia ocena | średnia `rating` ukończonych w okresie (pomija NULL) |
| Top N | ukończone w okresie, sortowane: rating DESC, finished_on DESC |
| Najczęstsze tagi | tagi wspólne dzieł i tagi osobiste z podejść ukończonych lub aktywnych w okresie |
| Aktywność per miesiąc (rok) | dla każdego miesiąca: ukończone + liczba wpisów |

Raport liczy się zapytaniami w `src/lib/server/repo/reports.ts`, a nie trzymaniem w tabelach. Każda miara ma test na danych z fixtury.

## Seed
- 6 kategorii (jak wyżej)
- tagi gatunkowe startowe (`tag_group = 'genre'`): akcja, przygodowa, rpg, strategia, horror, thriller, kryminał, fantasy, sci-fi, dramat, komedia, romans, dokument, historyczny, reportaż, poezja, animacja, indie
