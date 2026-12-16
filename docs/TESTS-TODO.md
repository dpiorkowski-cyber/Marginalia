# Testy do zrobienia

Testy ręczne autora. Zaliczony test oznacz `[x]`, a Claude przeniesie go do `TESTS-DONE.md`.
Aplikacja lokalnie: `pnpm dev`, adres http://localhost:7227.

## Faza 5 (M5) - przed merge `phase-5` do `main`

- [ ] Pobrany raport (miesiąc i rok) ma pod tytułem linię "Wygenerowano: DD.MM.RRRR, GG:MM" z bieżącą datą i godziną.

## Faza 6 (M6) - przed merge `phase-6` do `main`

Instrukcje: `README.pl.md`, sekcja "Uruchomienie produkcyjne" (po angielsku: `README.md`, "Production setup").

- [ ] Instalacja od zera według README (czysty katalog, `.env` z `ORIGIN` na `*.ts.net`, `docker compose up -d --build`): w `docker compose logs app` są "Migrations applied" i "Seed", `docker compose ps` pokazuje `healthy`.
- [ ] Pierwsze konto przez `docker compose exec -it app node scripts/create-user.ts` jest adminem i loguje się.
- [ ] `tailscale serve --bg 7228`: aplikacja działa pod `https://<maszyna>.<tailnet>.ts.net` z telefonu i drugiego komputera; logowanie i zapis formularza bez błędu 403.
- [ ] Restart kontenera (`docker compose restart app`) i ponowny start na istniejącej bazie: dane zostają, w logach bez błędów migracji.
- [ ] Backup ręczny `docker compose exec -T app node scripts/backup.ts`: plik w `data/backups` na hoście.
- [ ] Zadanie backupu w cronie albo Harmonogramie zadań Windows tworzy kopię (ręczne uruchomienie zadania).
- [ ] Odtworzenie z backupu według README: dodaj dzieło po backupie, odtwórz kopię, dzieła nie ma, reszta danych jest.
- [ ] Eksport w `/settings`: pobrany plik JSON zawiera moje podejścia, wpisy i tagi osobiste, bez danych innych domowników.
- [ ] Obraz arm64 przez `buildx` (albo natywnie na Mac mini / Raspberry Pi) startuje i przechodzi healthcheck.

## Faza 7 (M7) - przed merge `phase-7` do `main`

- [ ] Przełącznik PL / EN w menu (desktop), w górnym pasku (telefon 390 px) i na stronie logowania: zmienia język
  i zostaje na tej samej stronie, także po wyłączeniu JS.
- [ ] Po angielsku przejrzeć każdy ekran: strona główna, listy, karta dzieła, podejście, wpis, wyszukiwarka, oś
  czasu, raporty (z wykresami), ustawienia, admin. Brak polskich tekstów poza danymi (tytuły, tagi, notatki).
- [ ] Komunikaty błędów formularzy po angielsku (np. za krótkie hasło w ustawieniach, data zakończenia przed
  rozpoczęciem).
- [ ] Pobrany raport i eksport JSON po angielsku: nazwy plików `marginalia-report-...`, `marginalia-export-...`,
  treść raportu po angielsku.
- [ ] Przeglądarka z językiem angielskim bez ciasteczka otwiera stronę po angielsku; po wyborze PL zostaje PL.
- [ ] Brzmienie tłumaczeń (zwłaszcza "experience" za "podejście" i "household" za "domownicy").

## Backlog (odłożone przez autora)

- [ ] Telefon 390 px: raporty miesięczny i roczny czytelne, bez przewijania w bok; wykresy mają poziome etykiety miesięcy (odłożone 2026-12-08).
- [ ] Bez JavaScriptu: formularz wyszukiwarki, przełącznik zakresu i link "Starsze" na osi czasu działają.
- [ ] Telefon 390 px: menu-szuflada otwiera się i zamyka, po wybraniu linku się zamyka.
- [ ] Telefon 390 px: `/search` i `/timeline` są czytelne, bez przewijania w bok.
- [ ] Safari na iPhonie (testy e2e sprawdzają tylko Chromium).
- [ ] Faza 3: autostart Docker Desktop w `SKRYPTY\start.bat docker`.
- [ ] Obraz Dockera z kodem M4 startuje, a po migracji bazy (`pnpm db:migrate`, migracja 0003) działa `/search`.
