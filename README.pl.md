# Marginalia

[English](README.md) | **Polski**

Domowy pamiętnik kultury: gry, filmy, filmiki, książki, wiersze i inne.
Wspólny katalog dzieł, prywatne oceny i notatki każdego domownika, raporty miesięczne i roczne, wyszukiwanie.

Samodzielnie hostowana (Docker), dostępna w sieci lokalnej i przez Tailscale.

> Plan prac: [docs/ROADMAP.md](docs/ROADMAP.md). Interfejs po polsku i po angielsku (przełącznik PL / EN w menu).

## Dokumentacja
- [Specyfikacja](docs/SPEC.md)
- [Model danych](docs/DATA_MODEL.md)
- [Architektura](docs/ARCHITECTURE.md)
- [Roadmapa](docs/ROADMAP.md)
- [Decyzje](docs/DECISIONS.md)

## Szybki start (deweloperski)
```bash
cp .env.example .env
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm user:create   # pierwsze konto = admin
pnpm dev
```

## Uruchomienie produkcyjne
Aplikacja działa w Dockerze na jednej maszynie w domu (PC, Mac mini, Raspberry Pi) i nasłuchuje tylko na
`127.0.0.1:7228`. Domownicy wchodzą przez Tailscale pod adresem `https://<maszyna>.<tailnet>.ts.net`, także w sieci
lokalnej. Baza i kopie zapasowe leżą w katalogu `data/` obok `docker-compose.yml`.

Potrzebne na hoście: Git, Docker z `docker compose` (Docker Desktop na Windows i macOS) oraz Tailscale.
W panelu administracyjnym Tailscale (DNS) muszą być włączone MagicDNS i HTTPS Certificates.

### Instalacja od zera
1. Pobierz kod:
   ```bash
   git clone <adres-repozytorium> marginalia
   cd marginalia
   ```
2. Ustal adres aplikacji. Nazwę maszyny w tailnecie warto zmienić na `marginalia` (panel Tailscale, Machines,
   Edit machine name). Pełny adres widać w panelu Tailscale przy maszynie, a po kroku 7 także w
   `tailscale serve status`.
3. Utwórz plik `.env` w katalogu projektu (Docker Compose czyta z niego zmienne):
   ```bash
   ORIGIN=https://marginalia.<tailnet>.ts.net
   COOKIE_SECURE=true
   ```
   `ORIGIN` musi się zgadzać co do znaku z adresem w przeglądarce (bez ukośnika na końcu), inaczej formularze
   zwracają błąd 403 (ochrona CSRF).
4. Tylko Linux: kontener działa jako użytkownik `node` (uid 1000), więc musi mieć prawo zapisu do `data/`:
   ```bash
   mkdir -p data && sudo chown 1000:1000 data
   ```
5. Zbuduj obraz i uruchom aplikację:
   ```bash
   docker compose up -d --build
   docker compose logs app     # "Migrations applied", "Seed", potem start serwera
   docker compose ps           # po chwili STATUS: healthy
   curl http://127.0.0.1:7228/healthz
   ```
   Każdy start kontenera sam stosuje nowe migracje i uzupełnia kategorie oraz tagi startowe. Błąd migracji
   zatrzymuje kontener (widać go w `docker compose logs app`).
6. Załóż pierwsze konto (zostaje administratorem; kolejne konta dodaje się z panelu admina albo tą samą komendą):
   ```bash
   docker compose exec -it app node scripts/create-user.ts
   ```
7. Udostępnij aplikację w tailnecie (HTTPS z certyfikatem Tailscale, przekierowanie na port 7228):
   ```bash
   tailscale serve --bg 7228
   tailscale serve status
   ```
   Ustawienie przetrwa restart maszyny. Wyłączenie: `tailscale serve --https=443 off`.
8. Otwórz `https://marginalia.<tailnet>.ts.net` na urządzeniu w tym samym tailnecie i zaloguj się.

Limit prób logowania działa per login i adres IP. Za `tailscale serve` wszystkie żądania przychodzą z
`127.0.0.1`, więc w praktyce limit dotyczy loginu. Nie ustawiaj `ADDRESS_HEADER`: wejście bezpośrednio przez
`http://127.0.0.1:7228` (np. healthcheck) przestałoby działać.

### Aktualizacja
```bash
git pull
docker compose up -d --build
```
Migracje bazy wykonują się same przy starcie nowego kontenera. Przed większą aktualizacją zrób ręczny backup
(niżej).

### Backup
Skrypt robi spójną kopię działającej bazy do `data/backups/marginalia-RRRRMMDD-GGMM.db` i usuwa stare kopie:
zostaje najnowsza kopia z każdego z 14 ostatnich dni i z każdego z 12 ostatnich miesięcy. Inne pliki w katalogu
nie są ruszane. Ręcznie:

```bash
docker compose exec -T app node scripts/backup.ts
```

Codziennie o 03:30 na Linuksie lub macOS (`crontab -e`, ścieżkę dopasuj do swojego katalogu):

```cron
30 3 * * * cd /home/<user>/marginalia && docker compose exec -T app node scripts/backup.ts >> data/backups/backup.log 2>&1
```

Na Windows w Harmonogramie zadań (komenda w PowerShellu lub `cmd`, ścieżkę dopasuj do swojego katalogu):

```powershell
schtasks /Create /TN "Marginalia backup" /SC DAILY /ST 03:30 /TR "docker compose -f C:\marginalia\docker-compose.yml exec -T app node scripts/backup.ts"
```

Docker Desktop musi wtedy działać (zadanie uruchamia się tylko po zalogowaniu użytkownika, chyba że we
właściwościach zadania wybierzesz "Uruchom niezależnie od tego, czy użytkownik jest zalogowany"). Ręczne
uruchomienie zadania: `schtasks /Run /TN "Marginalia backup"`.

Kopie leżą na tym samym dysku co baza: warto synchronizować `data/backups` poza maszynę (NAS, dysk zewnętrzny,
chmura).

### Odtworzenie z backupu
```bash
docker compose stop app
cp data/marginalia.db data/marginalia-przed-odtworzeniem.db          # na wszelki wypadek
cp data/backups/marginalia-RRRRMMDD-GGMM.db data/marginalia.db
rm -f data/marginalia.db-wal data/marginalia.db-shm
docker compose start app
```
Pliki `-wal` i `-shm` należą do starej bazy i trzeba je usunąć, zanim aplikacja otworzy kopię. Na Linuksie plik
bazy musi należeć do uid 1000 (`sudo chown 1000:1000 data/marginalia.db`). Na Windows zamiast `cp` i `rm` użyj
`Copy-Item` i `Remove-Item` w PowerShellu. Przy starcie kontener zastosuje migracje, których kopia jeszcze nie ma.

### Przeprowadzka na inny host
1. Na starym hoście: `docker compose stop app`, a potem skopiuj cały katalog `data/` (baza z plikami `-wal` i
   `-shm`, jeśli są, oraz `backups/`) i plik `.env`.
2. Na nowym hoście: kroki 1 i 4-5 z instalacji, ale przed `docker compose up` wstaw skopiowane `data/` i `.env`
   do katalogu projektu. Konta i dane przechodzą razem z bazą, nie trzeba tworzyć admina.
3. W Tailscale: usuń starą maszynę albo zmień jej nazwę, a nowej nadaj starą nazwę (np. `marginalia`). Adres
   `*.ts.net` i `ORIGIN` zostają wtedy bez zmian. Na nowym hoście `tailscale serve --bg 7228`, na starym
   `tailscale serve --https=443 off` i `docker compose down`.
4. Przenieś też zadanie backupu (cron lub Harmonogram zadań).

Inna architektura nowego hosta (np. z PC na Raspberry Pi) nie przeszkadza: baza SQLite jest przenośna, a obraz
budujesz na nowym hoście (albo przez `buildx`, niżej).

### Obraz na różne architektury (amd64, arm64)
Najprościej zbudować obraz na tej maszynie, na której ma działać: `docker compose up -d --build` buduje go dla
architektury hosta (PC z Windows lub Linuksem to amd64, Mac z Apple Silicon i Raspberry Pi to arm64).
Moduł natywny `better-sqlite3` kompiluje się wtedy w kontenerze docelowej architektury.

Obraz dla innej maszyny (np. budowany na PC, uruchamiany na Raspberry Pi) albo dla obu naraz robi `buildx`:

```bash
# jednorazowo: builder z obsługą wielu platform (Docker Desktop ma go wbudowanego)
docker buildx create --name marginalia --use

# obraz dla jednej obcej architektury, załadowany do lokalnego Dockera
docker buildx build --platform linux/arm64 -t marginalia:latest --load .
docker save marginalia:latest | ssh pi@raspberrypi docker load

# obie architektury naraz (wynik trzeba wypchnąć do rejestru albo zapisać jako plik)
docker buildx build --platform linux/amd64,linux/arm64 -t <rejestr>/marginalia:latest --push .
```

Budowanie obcej architektury działa przez emulację (QEMU), więc trwa kilka razy dłużej niż natywne.
Obraz działa jako użytkownik `node` (nie root) i ma healthcheck na `/healthz` (`docker compose ps` pokazuje
`healthy`).

## Licencja
[MIT](LICENSE)
