# Marginalia - specyfikacja produktu

## 1. Cel
Osobisty i domowy pamiętnik kultury. Każdy domownik zapisuje, w co grał, co oglądał, czytał i czego słuchał, wraz z oceną, tagami i notatkami z datami.
Aplikacja odpowiada na pytania:
- Co robiłem w danym miesiącu lub roku? (raporty)
- Jak to było z tą książką sprzed dwóch lat? (historia, oś czasu)
- Jakie horrory oglądałem? Jakie gry akcji ukończyłem? (wyszukiwanie i filtry)

## 2. Użytkownicy i role
- **Admin** zakłada i blokuje konta, ukrywa dzieła i ma wszystkie uprawnienia użytkownika.
- **Użytkownik** (domownik) prowadzi własny dziennik i współtworzy wspólny katalog.
- Nie ma publicznej rejestracji. Pierwsze konto (admin) powstaje przez CLI `pnpm user:create`.

## 3. Pojęcia
| Pojęcie | Opis | Własność |
|---|---|---|
| **Kategoria** | Gry, Filmy, Filmiki, Książki, Wiersze, Inne. Każda ma własne pola dodatkowe | globalna |
| **Dzieło** (`work`) | Konkretny tekst kultury: tytuł, twórca, rok, krótki opis ogólny, pola kategorii | wspólne |
| **Tag** | Gatunek, nastrój lub temat (horror, fantasy, akcja, klimatyczne) przypięty do dzieła | wspólny |
| **Podejście** (`engagement`) | Relacja użytkownika z dziełem: status, ocena 1-10, daty. Do jednego dzieła można mieć kilka podejść (ponowne czytanie, NG+) | osobiste |
| **Tag osobisty** | Etykieta użytkownika na podejściu ("do powtórki", "z rodziną") | osobisty |
| **Wpis** (`journal entry`) | Datowana notatka w Markdownie do podejścia, typ: podobało się / nie podobało się / przemyślenie / cytat / notatka | osobisty |

Status podejścia: `planned` (planowane), `in_progress` (w trakcie), `completed` (ukończone), `dropped` (porzucone).

Widoczność podejścia i wpisu: `private` (domyślnie) lub `household` (widoczne dla domowników). Wpis nie może być bardziej widoczny niż jego podejście.

## 4. Funkcje (MVP)

### 4.1 Katalog
- Dodawanie dzieła z autouzupełnianiem po tytule. Jeśli podobne dzieło istnieje, aplikacja proponuje je zamiast tworzyć duplikat.
- Edycja dzieła przez każdego użytkownika. Każda zmiana zapisuje się w historii (`work_revisions`).
- Tagi wspólne z autouzupełnianiem. Nazwy normalizowane (małe litery, przycięte spacje).
- Admin może ukryć dzieło (soft delete). Ukryte dzieło z podejściami nadal widnieje w historii ich właścicieli.

### 4.2 Moje podejścia i dziennik
- Przycisk "Dodaj do mojego dziennika" na karcie dzieła tworzy podejście.
- Edycja statusu, oceny (1-10, opcjonalna), dat rozpoczęcia i zakończenia, widoczności oraz tagów osobistych.
- Ustawienie statusu `completed` lub `dropped` podpowiada dzisiejszą datę zakończenia.
- Wpisy: data (domyślnie dzisiaj), typ, treść w Markdownie, opcjonalna ocena chwilowa. Lista chronologiczna.
- Szybki wpis: z listy "W trakcie" dodanie notatki w maks. 2 kliknięciach (ważne na telefonie).

### 4.3 Nawigacja
- **Lewe menu:** Strona główna, Moje dzieła, Wszystkie dzieła, separator, Oś czasu, Wyszukiwarka, Raporty, (admin) Użytkownicy. Na telefonie menu jako szuflada.
- **Strona główna:** moje "W trakcie", ostatnie wpisy, skrót bieżącego miesiąca.
- **Moje dzieła / Wszystkie dzieła:** u góry zakładki kategorii z licznikami, pierwsza "Wszystkie" (domyślna). "Moje dzieła": moje podejścia, filtry: status, tagi, ocena od-do, rok ukończenia; sortowanie: ostatnia aktywność, ocena, tytuł, data ukończenia. "Wszystkie dzieła": cały katalog (także dzieła dodane przez innych) z moim statusem, filtry: tagi, mój status (status mojego ostatniego podejścia albo "Nie w moim dzienniku"); sortowanie: data dodania (domyślnie, od najnowszych), tytuł, rok wydania. Widok kafelków lub tabeli; filtry zostają przy zmianie zakładki.
- **Karta dzieła:** wspólne dane i tagi, moje podejścia z dziennikiem oraz zakładka "Domownicy" (ich oceny i statusy, a także wpisy, ale tylko te z widocznością `household`).
- **Oś czasu:** moja aktywność pogrupowana po miesiącach (rozpoczęcia, ukończenia, wpisy), z przewijaniem w głąb historii.

### 4.4 Wyszukiwanie
- Jedno pole tekstowe (FTS po tytule, tytule oryginalnym, twórcy, opisie i moich notatkach) plus filtry: kategoria, tagi (AND), status, ocena, zakres dat.
- Zakres: "tylko moje" (domyślnie) albo "cały katalog".
- Wyszukiwanie po prefiksie i bez polskich znaków diakrytycznych ("zolw" znajduje "żółw").
- Przykład: kategoria = Filmy, tag = horror, status = ukończone.

### 4.5 Raporty (per użytkownik)
**Miesięczny** (wybór miesiąca):
- ukończone w miesiącu, pogrupowane po kategoriach, z oceną
- rozpoczęte w miesiącu, porzucone w miesiącu
- liczba wpisów i najdłuższy wpis (link)
- średnia ocena ukończonych, najwyżej oceniona pozycja

**Roczny** (wybór roku):
- liczby per kategoria (ukończone, rozpoczęte, porzucone)
- top 5 per kategoria według oceny
- aktywność per miesiąc (wykres słupkowy)
- najczęstsze tagi (wspólne i osobiste)
- rozkład ocen 1-10 (wykres)
- eksport raportu do Markdowna

Reguły liczenia są w `DATA_MODEL.md`, sekcja "Reguły raportów".

### 4.6 Administracja
- Lista użytkowników, dodanie konta z hasłem tymczasowym, blokada konta, reset hasła.
- Każdy użytkownik może zmienić własne hasło i nazwę wyświetlaną.

### 4.7 Dane
- Eksport moich danych do JSON (podejścia, wpisy, tagi osobiste wraz z danymi dzieł).
- Skrypt backupu bazy (`scripts/backup.ts`).

## 5. Wymagania niefunkcjonalne
- Działa w LAN i przez Tailscale (`tailscale serve` w kontenerze-sidecarze, HTTPS na `*.ts.net`). Brak ekspozycji do
  internetu.
- Responsywność od 360 px. Formularze działają bez JS.
- Interfejs po polsku i po angielsku: przełącznik PL / EN w menu i na stronie logowania, wybór zapamiętany w
  przeglądarce (bez wyboru: język przeglądarki, domyślnie polski). Dane wpisane przez domowników (tytuły, tagi,
  notatki) nie są tłumaczone.
- Szybkość: listy i wyszukiwanie < 200 ms przy 10 tys. dzieł i 50 tys. wpisów.
- Całe dane w jednej bazie SQLite (w kontenerze: wolumen nazwany), więc przeniesienie na inny host to plik kopii
  zapasowej, instalacja na nowym hoście i odtworzenie kopii (ADR-028).

## 6. Poza zakresem MVP (patrz ROADMAP "Pomysły / później")
Okładki i upload plików, scalanie duplikatów w UI, raport domowy, metadane z API (TMDB, IGDB, Open Library), import z Letterboxd, Goodreads i Steam, PWA, "rok temu tego dnia", motywy kolorystyczne.
