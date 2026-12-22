# Marginalia

[English](README.md) | **Polski**

Domowy pamiętnik kultury: gry, filmy, filmiki, książki, wiersze i inne.
Wspólny katalog dzieł, prywatne oceny i notatki każdego domownika, raporty miesięczne i roczne, wyszukiwanie.

Samodzielnie hostowana w kontenerze (rootless Podman lub Docker), dostępna przez Tailscale.

> Interfejs po polsku i po angielsku (przełącznik PL / EN w menu).

## Dokumentacja
- [Specyfikacja](docs/SPEC.md)
- [Model danych](docs/DATA_MODEL.md)
- [Architektura](docs/ARCHITECTURE.md)

Wzmianki takie jak `ADR-028` czy `ROADMAP` w komentarzach i dokumentach dotyczą wewnętrznych notatek autora, które nie są
publikowane.

## Szybki start (deweloperski)
```bash
cp .env.example .env
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm user:create   # pierwsze konto = admin
pnpm dev
```

Skrypty startu i zatrzymania: `SKRYPTY/start.sh` i `SKRYPTY/stop.sh` na Linuksie, `SKRYPTY\start.bat` i
`SKRYPTY\stop.bat` na Windows. Bez argumentu uruchamiają serwer deweloperski na porcie 7227 (wszystkie
interfejsy, w tle), z argumentem `container` (Linux) lub `docker` (Windows) uruchamiają albo zatrzymują kontenery
compose. Używają `.env`, gdy ma `COMPOSE_FILE` (katalog produkcji), a w przeciwnym razie lokalnego profilu
`.env.container` tworzonego przy pierwszym użyciu: aplikacja tylko pod `http://localhost:7228` tego komputera, bez
Tailscale, z własnym wolumenem; deweloperski `.env` zostaje nietknięty. `start.sh container` buduje obraz, gdy go
brakuje, `start.bat docker` buduje go zawsze (`docker compose build app`); potem `down` + `up -d`.

## Uruchomienie produkcyjne
Aplikacja działa w kontenerze na jednej maszynie w domu. Główna ścieżka to Linux z rootless Podmanem:
`docker-compose` rozmawia z gniazdem Podmana, obraz powstaje na osobnej maszynie budującej (np. maszyna wirtualna
`build-host`) i jest tylko ładowany na host produkcyjny. Ten sam zestaw plików compose działa też z Dockerem
(wariant niżej).

- Domownicy wchodzą przez Tailscale pod adresem `https://marginalia.<tailnet>.ts.net`. Wejście zapewnia kontener
  Tailscale obok aplikacji (sidecar z własnym urządzeniem w tailnecie i `tailscale serve`), więc Tailscale na
  hoście nie jest potrzebny.
- Kontener nie wystawia żadnych portów na hoście. Port na `127.0.0.1` jest opcjonalny (niżej).
- Baza i kopie zapasowe leżą w wolumenie nazwanym `<projekt>_data` (domyślnie `marginalia-prod_data`), a
  tożsamość urządzenia w tailnecie w wolumenie `<projekt>_tailscale-state`. Żadnego z nich nie usuwaj.
- Każdy start kontenera sam stosuje nowe migracje i uzupełnia kategorie oraz tagi startowe. Błąd migracji
  zatrzymuje kontener (widać go w `docker-compose logs app`).

### Wymagania
Host produkcyjny (Linux, nazwy pakietów z Arch / CachyOS): `git`, `podman`, `docker-compose`, `passt`,
`aardvark-dns`, a do tego:

```bash
systemctl --user enable --now podman.socket
export DOCKER_HOST=unix://$XDG_RUNTIME_DIR/podman/podman.sock   # na stałe w konfiguracji powłoki
loginctl enable-linger $USER    # kontenery i timer backupu działają bez zalogowania
```

Skrypty z `SKRYPTY/container/` same ustawiają `DOCKER_HOST`, ale ręczne komendy `docker-compose` go potrzebują.
Host produkcyjny musi mieć dostęp przez `ssh` do maszyny budującej (połączenie zawsze inicjuje host produkcyjny,
maszyna budująca nigdy nie łączy się z nim).

Maszyna budująca: `git` i `podman`.

W panelu administracyjnym Tailscale:
1. DNS: włączone MagicDNS i HTTPS Certificates.
2. Access controls: tag `tag:marginalia` w `tagOwners` i reguła wpuszczająca urządzenia domowników na port 443
   urządzeń z tym tagiem.
3. Settings, Keys: klucz auth z tagiem `tag:marginalia` (wystarczy jednorazowy; po pierwszym logowaniu
   tożsamość zostaje w wolumenie `<projekt>_tailscale-state`).

### Budowa obrazu (maszyna budująca)
```bash
git clone <adres-repozytorium> marginalia
cd marginalia
SKRYPTY/container/build-image.sh       # tagi localhost/marginalia:<wersja>, :latest i :prod
SKRYPTY/container/run-vm.sh            # opcjonalnie: test obrazu na http://localhost:7228
SKRYPTY/container/run-vm.sh --stop
```

Wersja obrazu to data i skrót commita (`RRRRMMDD-GGMM-<sha>`, z `-dirty`, gdy są niezacommitowane zmiany).
`run-vm.sh` używa `--network=host` i służy tylko do testów na maszynie budującej. Opcje: `--help` w każdym
skrypcie.

### Instalacja od zera (host produkcyjny)
1. Pobierz kod do katalogu produkcji (potrzebne są z niego pliki compose, `deploy/` i `SKRYPTY/`):
   ```bash
   git clone <adres-repozytorium> ~/apps/marginalia-prod
   cd ~/apps/marginalia-prod
   ```
2. Jeśli w tailnecie jest już urządzenie o nazwie `marginalia` (np. z wcześniejszej instalacji), usuń je w
   panelu Tailscale. Inaczej nowe dostanie nazwę z sufiksem (`marginalia-1`) i adres nie zgodzi się z `ORIGIN`.
3. Uruchom instalator, który pobierze obraz z maszyny budującej:
   ```bash
   SKRYPTY/container/install.sh --load-from build-host
   ```
   Instalator sprawdza `podman`, `docker-compose`, gniazdo Podmana, linger i `podman-restart.service` (bez niego
   kontenery nie wstaną po restarcie komputera). Potem tworzy `.env` z `deploy/prod.env.example` (prawa 600) i
   pyta o: Tailscale (tak), klucz auth (nie jest pokazywany), nazwę urządzenia (`marginalia`), tag
   (`tag:marginalia`), domenę tailnetu (np. `tailnet-xyz.ts.net`, z niej `ORIGIN`) i opcjonalny port na
   `127.0.0.1`. Na koniec ładuje obraz (`ssh build-host podman save localhost/marginalia:prod | podman load`),
   uruchamia `docker-compose down` + `up` etapami (`net` i `app`, potem `tailscale`) i czeka na stan `healthy`. Ponowne uruchomienie jest bezpieczne:
   istniejący `.env` i dane zostają.
4. Sprawdź:
   ```bash
   docker-compose ps                 # app: healthy, tailscale: Up
   docker-compose logs app           # "Migrations applied", "Seed", potem start serwera
   docker-compose logs tailscale     # logowanie urządzenia do tailnetu
   ```
5. Załóż pierwsze konto (zostaje administratorem; kolejne konta dodaje się z panelu admina albo tą samą komendą).
   Potrzebny jest terminal (`-it`), a dokładną nazwę kontenera wypisuje instalator:
   ```bash
   podman exec -it marginalia-prod-app-1 node scripts/create-user.ts
   ```
6. Otwórz `https://marginalia.<tailnet>.ts.net` na urządzeniu w tym samym tailnecie i zaloguj się. Pierwsze
   wejście może potrwać kilka sekund (wystawienie certyfikatu HTTPS).
7. Włącz nocny backup: `SKRYPTY/container/backup-timer.sh install` (niżej).

### Plik `.env`
`docker-compose` czyta go z katalogu produkcji. Wartości bez cudzysłowów i bez komentarzy na końcu linii. Po
zmianie: `docker-compose up -d`.

- `COMPOSE_PROJECT_NAME` (`marginalia-prod`): nazwa projektu, przedrostek kontenerów i wolumenów.
- `COMPOSE_FILE`: wybór plików compose, rozdzielonych dwukropkiem. Produkcja:
  `docker-compose.yml:docker-compose.tailscale.yml`, a z portem lokalnym dodatkowo `:docker-compose.localport.yml`.
- `MARGINALIA_IMAGE`, `MARGINALIA_IMAGE_TAG` (`localhost/marginalia`, `prod`): obraz aplikacji.
- `MARGINALIA_HOST_PORT` (`7228`): port na `127.0.0.1`, tylko z `docker-compose.localport.yml`.
- `ORIGIN`: publiczny adres aplikacji, np. `https://marginalia.tailnet-xyz.ts.net`. Musi się zgadzać co do znaku
  z adresem w przeglądarce (bez ukośnika na końcu), inaczej formularze zwracają błąd 403 (ochrona CSRF).
- `COOKIE_SECURE` (`true`), `TZ` (`Europe/Warsaw`).
- `TS_AUTHKEY` (sekret, potrzebny tylko przy pierwszym starcie; gdy urządzenie pojawi się w tailnecie, wyczyść go:
  `TS_AUTHKEY=`, tożsamość zostaje w wolumenie `tailscale-state`), `TS_HOSTNAME` (`marginalia`), `TS_EXTRA_ARGS` (np. `--advertise-tags=tag:marginalia`),
  opcjonalnie `TS_IMAGE` (domyślnie `docker.io/tailscale/tailscale:stable`).

### Tailscale w kontenerze albo port lokalny
Kontener `tailscale` (`docker-compose.tailscale.yml`) dzieli sieć z aplikacją (oba dołączają do kontenera `net`: `network_mode: service:net`, więc restart samej aplikacji nie odcina Serve),
działa w trybie userspace (bez urządzenia TUN, rootless) i przez `tailscale serve`
(`deploy/tailscale/serve.json`) przekazuje HTTPS z portu 443 na `127.0.0.1:7228`. Serve ustawia nagłówek
`X-Forwarded-For` na adres klienta w tailnecie, a nakładka włącza `ADDRESS_HEADER`, więc limit prób logowania
działa per login i prawdziwy adres IP.

`docker-compose.localport.yml` wystawia aplikację tylko na `127.0.0.1:${MARGINALIA_HOST_PORT}` hosta (nie w
sieci lokalnej, bez zmian w zaporze). Zastosowania:
- przeglądarka na tym samym komputerze: `ORIGIN=http://localhost:7228`, `COOKIE_SECURE=false`;
- Tailscale na hoście zamiast kontenera: `COMPOSE_FILE=docker-compose.yml:docker-compose.localport.yml`,
  `ORIGIN` z adresem `*.ts.net` hosta, a na hoście `tailscale serve --bg 7228` (wyłączenie:
  `tailscale serve --https=443 off`). Wszystkie żądania przychodzą wtedy z jednego adresu, więc limit prób
  logowania działa w praktyce per login.

Z kontenerem Tailscale i `ORIGIN` na `*.ts.net` formularze otwarte przez `localhost` nie przejdą kontroli CSRF.

### Polecenie `marginalia` (fish)
Na hoście z fishem codzienną obsługę zbiera funkcja `deploy/pc/marginalia.fish.tmpl` (szablon chezmoi; bez chezmoi
zamień `{{"{{"}}` na `{{` i `{{"}}"}}` na `}}` i zapisz jako `~/.config/fish/functions/marginalia.fish`):
```fish
marginalia start              # uruchamia; gdy działa, nic nie restartuje; czeka na healthy
marginalia stop               # kopia bazy, potem docker-compose down (wolumeny zostają; --no-backup: bez kopii)
marginalia restart [app]      # całość (down + up) albo wybrane usługi
marginalia status             # wersja, kontenery, polityka restartu; kod 0 = działa i healthy
marginalia url                # adres z kontenera Tailscale (albo ORIGIN)
marginalia logs [app]         # logi na żywo
marginalia backup             # SKRYPTY/container/backup.sh (działa też przy zatrzymanej aplikacji)
marginalia update             # SKRYPTY/container/update.sh --load-from build-host (--local: obraz już załadowany)
marginalia rollback           # SKRYPTY/container/update.sh --rollback
marginalia restore PLIK       # SKRYPTY/container/restore-backup.sh (bez PLIKU: lista ostatnich kopii)
```
Katalog produkcji: `MARGINALIA_DIR` (domyślnie `~/apps/marginalia-prod`), host ssh z obrazami:
`MARGINALIA_IMAGE_HOST` (domyślnie `build-host`). Po każdym starcie funkcja ustawia
kontenerom `restart: on-failure` (`MARGINALIA_RESTART_POLICY`, pusta wartość = jak w compose): po awarii wstają same,
po restarcie komputera nie (wtedy `marginalia start`). Każde polecenie kończy się linią `OK: ...` albo `BŁĄD: ...`
z podpowiedzią; kody wyjścia 0 / 1 / 2 (złe użycie). Test: `SKRYPTY/tests/fish-command.test.sh`.

### Aktualizacja
Na maszynie budującej:
```bash
git pull
SKRYPTY/container/build-image.sh
```
Na hoście produkcyjnym, w katalogu produkcji:
```bash
git pull
SKRYPTY/container/update.sh --load-from build-host
```
`update.sh` robi backup bazy (także przy zatrzymanej aplikacji), oznacza obecny obraz jako `:prod-prev`, ładuje nowy,
uruchamia `docker-compose down` + `up` etapami (migracje przy starcie) i czeka na `healthy`; gdy nowa wersja nie wstanie, sam wraca do poprzedniego obrazu i odtwarza bazę z kopii sprzed aktualizacji. Powrót do poprzedniego
obrazu: `SKRYPTY/container/update.sh --rollback`. Migracji, która już przeszła, `--rollback` nie cofa: wtedy
przywróć kopię zrobioną przed aktualizacją (niżej). Pominięcie backupu: `--no-backup`.

### Backup
`SKRYPTY/container/backup.sh` uruchamia w kontenerze `node scripts/backup.ts`, który robi spójną kopię
działającej bazy do `/app/data/backups/marginalia-RRRRMMDD-GGMM.db` w wolumenie i usuwa stare kopie: zostaje
najnowsza kopia z każdego z 14 ostatnich dni i z każdego z 12 ostatnich miesięcy. Potem kopiuje nowe pliki do
katalogu `backups/` w katalogu produkcji na hoście (inne miejsce: `MARGINALIA_BACKUP_MIRROR` w `.env` albo w środowisku, pusta wartość
wyłącza kopię). Kopia na hoście ma tę samą retencję, ale liczoną osobno, więc start z nowym, pustym wolumenem nie
kasuje starszych kopii; innych plików skrypt nie rusza.

Aplikacja nie musi działać: przy zatrzymanej skrypt kopiuje bazę prosto z wolumenu (kontener pomocniczy bez sieci).
Gdy od najnowszej kopii nic się nie zmieniło, nowej nie robi (`Backup skipped`), więc aplikacja wyłączona na dłużej nie
wypełnia retencji jednakowymi kopiami.

Kopia powstaje też przy każdym zatrzymaniu: `marginalia stop` i `SKRYPTY/stop.sh container` (na Windows
`SKRYPTY\stop.bat docker`, tylko do wolumenu) najpierw kopiują bazę, a potem usuwają kontenery. Gdy kopia się nie uda,
aplikacja i tak zostaje zatrzymana, ale polecenie kończy się błędem i kodem 1; kopię ponawia
`SKRYPTY/container/backup.sh`. Zatrzymanie bez kopii: `--no-backup`.

Codziennie o 03:30 przez timer systemd użytkownika (działa bez zalogowania, gdy włączony jest linger):
```bash
SKRYPTY/container/backup-timer.sh install    # inna godzina: MARGINALIA_BACKUP_TIME=04:15
SKRYPTY/container/backup-timer.sh status     # stan timera, ostatnie uruchomienie i log
SKRYPTY/container/backup-timer.sh run        # backup teraz, tak jak timer
SKRYPTY/container/backup-timer.sh remove
```
Pominięte uruchomienie (komputer wyłączony o 03:30) wykona się po starcie, nawet gdy aplikacja jeszcze nie działa. Kopie leżą na tym samym dysku co
baza: warto synchronizować `backups/` poza maszynę (NAS, dysk zewnętrzny, chmura).

### Odtworzenie z backupu
```bash
SKRYPTY/container/restore-backup.sh backups/marginalia-RRRRMMDD-GGMM.db
```
Skrypt sprawdza plik (`integrity_check`; uszkodzony plik nic nie zmienia), pyta o potwierdzenie, zatrzymuje
aplikację, przenosi obecną bazę do `/app/data/backups/pre-restore-<czas>/` w wolumenie, wstawia kopię i
uruchamia aplikację (migracje uzupełnią starszą kopię). Cofnięcie: skopiuj poprzednią bazę z kontenera i
przywróć ją tak samo:
```bash
podman cp marginalia-prod-app-1:/app/data/backups/pre-restore-<czas>/marginalia.db ./przed-odtworzeniem.db
SKRYPTY/container/restore-backup.sh ./przed-odtworzeniem.db
```

### Przeprowadzka na inny host
1. Na starym hoście: `SKRYPTY/container/backup.sh`, potem skopiuj najnowszy plik `backups/marginalia-*.db` na
   nowy host. Zatrzymaj aplikację (`docker-compose down`, bez `-v`, wolumeny zostają do czasu sprawdzenia nowego
   hosta) i wyłącz backup (`SKRYPTY/container/backup-timer.sh remove`).
2. W panelu Tailscale usuń stare urządzenie `marginalia`. Jego tożsamość została w wolumenie
   `<projekt>_tailscale-state` starego hosta, a nowy host zaloguje się jako nowe urządzenie. Bez usunięcia
   dostałoby nazwę `marginalia-1` i adres niezgodny z `ORIGIN`.
3. Na nowym hoście: wymagania, kroki 1, 3 i 4 z instalacji (z tą samą nazwą urządzenia i domeną tailnetu, więc
   `ORIGIN` zostaje bez zmian), a potem:
   ```bash
   SKRYPTY/container/restore-backup.sh <ścieżka-do-kopii>.db
   SKRYPTY/container/backup-timer.sh install
   ```
   Konta i dane przechodzą razem z bazą, nie trzeba tworzyć admina.

### Inna architektura (amd64, arm64)
Baza SQLite jest przenośna, więc przeprowadzka np. z PC na Raspberry Pi nie wymaga nic poza obrazem dla nowej
architektury. Najprościej zbudować go na samym hoście (`SKRYPTY/container/build-image.sh` w katalogu produkcji,
potem `install.sh` bez `--load-from`). Maszyna budująca amd64 zbuduje obraz arm64 przez emulację (pakiet
`qemu-user-static`, kilka razy wolniej niż natywnie):
```bash
SKRYPTY/container/build-image.sh --arch arm64 --tag arm64    # tagi :<wersja>-arm64 i :arm64, nigdy :prod
```
Na hoście arm64 ustaw w `.env` `MARGINALIA_IMAGE_TAG=arm64` przed instalacją (utwórz go sam przez
`cp deploy/prod.env.example .env` i `chmod 600 .env`, uzupełnij wartości; instalator zostawi ten plik). Wtedy
`install.sh` i `update.sh` z `--load-from build-host` pobiorą właściwy obraz. Obraz działa jako użytkownik `node` (nie root) i ma healthcheck
na `/healthz`.

### Wariant: Docker (Docker Desktop na Windows i macOS, Docker na Linuksie)
Te same pliki compose i ten sam szablon `.env`. Obraz buduje się na miejscu z sekcji `build`:
```bash
git clone <adres-repozytorium> marginalia
cd marginalia
cp deploy/prod.env.example .env    # uzupełnij ORIGIN, TS_AUTHKEY, TS_HOSTNAME, TS_EXTRA_ARGS
docker compose up -d --build
docker compose ps                  # app: healthy
docker compose exec -it app node scripts/create-user.ts
```
Na Windows Docker Compose rozdziela `COMPOSE_FILE` średnikiem: dopisz do `.env` `COMPOSE_PATH_SEPARATOR=:` albo
zamień dwukropki w `COMPOSE_FILE` na `;`. Skrypty z `SKRYPTY/container/` używają `podman`, więc z Dockerem
działają odpowiedniki niżej. Aktualizacja: backup, potem `git pull` i `docker compose up -d --build`.

Backup trafia do wolumenu (`/app/data/backups`), a `docker compose cp` kopiuje go na hosta:
```bash
docker compose exec -T app node scripts/backup.ts
docker compose cp app:/app/data/backups ./backups
```
Codziennie o 03:30 w Harmonogramie zadań Windows (komenda w PowerShellu lub `cmd`, ścieżkę dopasuj do swojego
katalogu):
```powershell
schtasks /Create /TN "Marginalia backup" /SC DAILY /ST 03:30 /TR "cmd /c cd /d C:\marginalia && docker compose exec -T app node scripts/backup.ts"
```
Docker Desktop musi wtedy działać. Na Linuksie i macOS to samo robi wpis w `crontab -e`
(`30 3 * * * cd /ścieżka/marginalia && docker compose exec -T app node scripts/backup.ts`).

Odtworzenie z kopii (pełna ścieżka do pliku kopii; obecna baza trafia do `backups/pre-restore.db`):
```bash
docker compose stop
docker compose run --rm --no-deps --user 0 --entrypoint sh -v "/pełna/ścieżka/kopia.db:/restore/backup.db:ro" app -c "cd /app/data && mkdir -p backups && { [ ! -e marginalia.db ] || cp marginalia.db backups/pre-restore.db; } && rm -f marginalia.db-wal marginalia.db-shm && cp /restore/backup.db marginalia.db && chown -R 1000:1000 marginalia.db backups"
docker compose up -d
```

## Licencja
[MIT](LICENSE)
