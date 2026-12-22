# Marginalia

**English** | [Polski](README.pl.md)

A self-hosted culture journal for a household: games, films, videos, books, poems and more.
Everyone shares one catalog of works and keeps their own private ratings, tags and dated notes. Marginalia builds
monthly and yearly reports and lets you search your own history ("horror films", "fantasy books").

It runs in a container (rootless Podman or Docker) on one machine at home and is reached through Tailscale.
The interface is available in Polish and English (PL / EN switch in the menu).

## Features
- Shared catalog of works with category-specific fields, shared tags, change history and duplicate warnings.
- Personal "experiences" of a work: status, rating 1-10, start and finish dates, personal tags and a journal of
  Markdown notes. Private by default, optionally shared with the household.
- Lists with filters and sorting, full-text search (SQLite FTS5, prefix and diacritic-insensitive), a timeline.
- Monthly and yearly reports with charts, exportable to Markdown.
- Export of all your data to JSON, a database backup script with retention.
- Forms work without JavaScript; the layout works from 360 px wide.

## Stack
Node.js 24, TypeScript, SvelteKit with Svelte 5, SQLite (`better-sqlite3`, Drizzle ORM, FTS5), Tailwind CSS,
Chart.js, Vitest and Playwright. Container images (Podman or Docker) for amd64 and arm64.

## Documentation
Project documentation is written in Polish:
- [Specification](docs/SPEC.md)
- [Data model](docs/DATA_MODEL.md)
- [Architecture](docs/ARCHITECTURE.md)

Mentions such as `ADR-028` or `ROADMAP` in comments and documents refer to the author's internal notes, which are not
published.

## Quick start (development)
Requires Node.js 24 and pnpm.

```bash
cp .env.example .env
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm user:create   # the first account becomes an admin
pnpm dev
```

Checks: `pnpm check && pnpm lint && pnpm test`, end-to-end tests: `pnpm test:e2e`.

Start and stop scripts: `SKRYPTY/start.sh` and `SKRYPTY/stop.sh` on Linux, `SKRYPTY\start.bat` and
`SKRYPTY\stop.bat` on Windows. Without an argument they run the dev server on port 7227 (all interfaces, in the
background); with `container` (Linux) or `docker` (Windows) they start or stop the compose containers. They use
`.env` when it has `COMPOSE_FILE` (a production directory), otherwise a local profile `.env.container` created on
first use: the app only on `http://localhost:7228` of this computer, no Tailscale, its own volume; the dev `.env`
stays untouched. `start.sh container` builds the image if it is missing, `start.bat docker` always builds it
(`docker compose build app`); then `down` + `up -d`.

## Production setup
The app runs in a container on one machine at home. The main path is Linux with rootless Podman:
`docker-compose` talks to the Podman socket, the image is built on a separate build machine (e.g. a virtual
machine `build-host`) and only loaded on the production host. The same set of compose files also works with
Docker (variant below).

- Household members open the app through Tailscale at `https://marginalia.<tailnet>.ts.net`. Entry is handled by
  a Tailscale container next to the app (a sidecar with its own device in the tailnet and `tailscale serve`), so
  Tailscale on the host is not needed.
- The container publishes no ports on the host. A port on `127.0.0.1` is optional (below).
- The database and its backups live in the named volume `<project>_data` (by default `marginalia-prod_data`),
  and the device identity in the tailnet in the volume `<project>_tailscale-state`. Do not delete either of them.
- Every container start applies new migrations and adds the starter categories and tags. A failed migration
  stops the container (see `docker-compose logs app`).

### Requirements
Production host (Linux, package names from Arch / CachyOS): `git`, `podman`, `docker-compose`, `passt`,
`aardvark-dns`, and then:

```bash
systemctl --user enable --now podman.socket
export DOCKER_HOST=unix://$XDG_RUNTIME_DIR/podman/podman.sock   # permanently in your shell config
loginctl enable-linger $USER    # containers and the backup timer run without a login
```

The scripts in `SKRYPTY/container/` set `DOCKER_HOST` themselves, but manual `docker-compose` commands need it.
The production host needs `ssh` access to the build machine (the production host always initiates the
connection; the build machine never connects to it).

Build machine: `git` and `podman`.

In the Tailscale admin console:
1. DNS: MagicDNS and HTTPS Certificates enabled.
2. Access controls: the tag `tag:marginalia` in `tagOwners` and a rule that lets household devices reach port 443
   of devices with this tag.
3. Settings, Keys: an auth key tagged `tag:marginalia` (a one-off key is enough; after the first login the
   identity stays in the volume `<project>_tailscale-state`).

### Building the image (build machine)
```bash
git clone <repository-url> marginalia
cd marginalia
SKRYPTY/container/build-image.sh       # tags localhost/marginalia:<version>, :latest and :prod
SKRYPTY/container/run-vm.sh            # optional: test the image at http://localhost:7228
SKRYPTY/container/run-vm.sh --stop
```

The image version is the date and the short commit hash (`YYYYmmdd-HHMM-<sha>`, with `-dirty` when there are
uncommitted changes). `run-vm.sh` uses `--network=host` and is only meant for tests on the build machine. Options:
`--help` in every script.

### Installing from scratch (production host)
1. Get the code into the production directory (it needs the compose files, `deploy/` and `SKRYPTY/`):
   ```bash
   git clone <repository-url> ~/apps/marginalia-prod
   cd ~/apps/marginalia-prod
   ```
2. If the tailnet already has a device named `marginalia` (e.g. from an earlier installation), remove it in the
   Tailscale admin console. Otherwise the new one gets a suffixed name (`marginalia-1`) and its address will not
   match `ORIGIN`.
3. Run the installer, which fetches the image from the build machine:
   ```bash
   SKRYPTY/container/install.sh --load-from build-host
   ```
   The installer checks `podman`, `docker-compose`, the Podman socket, linger and `podman-restart.service`
   (without it the containers do not come back after a reboot). It then creates `.env` from
   `deploy/prod.env.example` (mode 600) and asks for: Tailscale (yes), the auth key (not shown), the device name
   (`marginalia`), the tag (`tag:marginalia`), the tailnet domain (e.g. `tailnet-xyz.ts.net`, used for `ORIGIN`)
   and an optional port on `127.0.0.1`. Finally it loads the image
   (`ssh build-host podman save localhost/marginalia:prod | podman load`), runs `docker-compose down` + `up` in stages (`net` and `app`, then `tailscale`)
   and waits for the `healthy` state. Running it again is safe: an existing `.env` and the data stay.
4. Check:
   ```bash
   docker-compose ps                 # app: healthy, tailscale: Up
   docker-compose logs app           # "Migrations applied", "Seed", then the server starts
   docker-compose logs tailscale     # the device logging in to the tailnet
   ```
5. Create the first account (it becomes the administrator; add more accounts in the admin panel or with the same
   command). It needs a terminal (`-it`); the installer prints the exact container name:
   ```bash
   podman exec -it marginalia-prod-app-1 node scripts/create-user.ts
   ```
   The account creation prompts are in Polish: login, display name, password, password again.
6. Open `https://marginalia.<tailnet>.ts.net` on a device in the same tailnet and sign in. The first visit can
   take a few seconds (the HTTPS certificate is issued).
7. Turn on the nightly backup: `SKRYPTY/container/backup-timer.sh install` (below).

### The `.env` file
`docker-compose` reads it from the production directory. Values without quotes and without comments at the end of
a line. After a change: `docker-compose up -d`.

- `COMPOSE_PROJECT_NAME` (`marginalia-prod`): project name, prefix of the containers and volumes.
- `COMPOSE_FILE`: the compose files to use, separated by colons. Production:
  `docker-compose.yml:docker-compose.tailscale.yml`, with a local port add `:docker-compose.localport.yml`.
- `MARGINALIA_IMAGE`, `MARGINALIA_IMAGE_TAG` (`localhost/marginalia`, `prod`): the app image.
- `MARGINALIA_HOST_PORT` (`7228`): the port on `127.0.0.1`, only with `docker-compose.localport.yml`.
- `ORIGIN`: the public address of the app, e.g. `https://marginalia.tailnet-xyz.ts.net`. It must match the
  address in the browser exactly (no trailing slash), otherwise forms fail with 403 (CSRF protection).
- `COOKIE_SECURE` (`true`), `TZ` (`Europe/Warsaw`).
- `TS_AUTHKEY` (secret, needed only for the first start; once the device shows up in the tailnet, clear it:
  `TS_AUTHKEY=`, the identity stays in the `tailscale-state` volume), `TS_HOSTNAME` (`marginalia`), `TS_EXTRA_ARGS` (e.g. `--advertise-tags=tag:marginalia`),
  optionally `TS_IMAGE` (default `docker.io/tailscale/tailscale:stable`).

### Tailscale in a container or a local port
The `tailscale` container (`docker-compose.tailscale.yml`) shares the network with the app
(both join the `net` container, `network_mode: service:net`, so a restart of the app alone does not cut Serve off), runs in userspace mode (no TUN device, rootless) and uses `tailscale serve`
(`deploy/tailscale/serve.json`) to forward HTTPS from port 443 to `127.0.0.1:7228`. Serve sets the
`X-Forwarded-For` header to the client's tailnet address and the overlay turns on `ADDRESS_HEADER`, so login
attempts are rate-limited per username and real IP address.

`docker-compose.localport.yml` publishes the app only on the host's `127.0.0.1:${MARGINALIA_HOST_PORT}` (not on
the local network, no firewall changes). Use cases:
- a browser on the same computer: `ORIGIN=http://localhost:7228`, `COOKIE_SECURE=false`;
- Tailscale on the host instead of the container: `COMPOSE_FILE=docker-compose.yml:docker-compose.localport.yml`,
  `ORIGIN` with the host's `*.ts.net` address, and `tailscale serve --bg 7228` on the host (to turn it off:
  `tailscale serve --https=443 off`). All requests then come from one address, so in practice the login limit
  applies per username.

With the Tailscale container and `ORIGIN` on `*.ts.net`, forms opened through `localhost` fail the CSRF check.

### The `marginalia` command (fish)
On a host with fish, day-to-day operation is wrapped in the function `deploy/pc/marginalia.fish.tmpl` (a chezmoi
template; without chezmoi replace `{{"{{"}}` with `{{` and `{{"}}"}}` with `}}` and save it as
`~/.config/fish/functions/marginalia.fish`):
```fish
marginalia start              # starts; when running, restarts nothing; waits for healthy
marginalia stop               # database backup, then docker-compose down (volumes stay; --no-backup: no copy)
marginalia restart [app]      # everything (down + up) or selected services
marginalia status             # version, containers, restart policy; exit 0 = running and healthy
marginalia url                # address from the Tailscale container (or ORIGIN)
marginalia logs [app]         # live logs
marginalia backup             # SKRYPTY/container/backup.sh (works with the app stopped too)
marginalia update             # SKRYPTY/container/update.sh --load-from build-host (--local: image already loaded)
marginalia rollback           # SKRYPTY/container/update.sh --rollback
marginalia restore FILE       # SKRYPTY/container/restore-backup.sh (no FILE: list of recent backups)
```
Production directory: `MARGINALIA_DIR` (default `~/apps/marginalia-prod`), ssh host with the images:
`MARGINALIA_IMAGE_HOST` (default `build-host`). After every start the function sets
`restart: on-failure` on the containers (`MARGINALIA_RESTART_POLICY`, empty = as in compose): they come back after a
crash, but not after a reboot (then `marginalia start`). Messages are in Polish; every command ends with `OK: ...` or
`BŁĄD: ...` (error) plus a hint; exit codes 0 / 1 / 2 (wrong usage). Test: `SKRYPTY/tests/fish-command.test.sh`.

### Updating
On the build machine:
```bash
git pull
SKRYPTY/container/build-image.sh
```
On the production host, in the production directory:
```bash
git pull
SKRYPTY/container/update.sh --load-from build-host
```
`update.sh` backs up the database (also when the app is stopped), tags the current image as `:prod-prev`, loads the new
one, runs `docker-compose down` + `up` in stages (migrations on start) and waits for `healthy`; if the new version does not come up, it switches back to the previous image and restores the database from the backup made just before. To go back to the
previous image: `SKRYPTY/container/update.sh --rollback`. `--rollback` does not undo a migration that already
ran: restore the backup made before the update then (below). To skip the backup: `--no-backup`.

### Backup
`SKRYPTY/container/backup.sh` runs `node scripts/backup.ts` in the container, which makes a consistent copy of the
running database to `/app/data/backups/marginalia-YYYYMMDD-HHmm.db` in the volume and removes old copies: it
keeps the newest copy from each of the last 14 days and from each of the last 12 months. It then copies new files
to `backups/` in the production directory on the host (another place: `MARGINALIA_BACKUP_MIRROR` in `.env` or the environment, an empty value
turns the copy off). The same retention applies to the host copy on its own, so starting with a new, empty volume
never wipes the older copies there; other files are left alone.

The app does not have to run: with the app stopped the script copies the database straight from the volume (a helper
container without network). When nothing has changed since the newest copy, it makes no new one (`Backup skipped`), so
an app that is off for weeks does not fill the retention with identical copies.

A backup is also made on every stop: `marginalia stop` and `SKRYPTY/stop.sh container` (`SKRYPTY\stop.bat docker` on
Windows, into the volume only) copy the database first and then remove the containers. If the copy fails, the app is
stopped anyway, but the command ends with an error and exit code 1; repeat it with `SKRYPTY/container/backup.sh`. To
stop without a copy: `--no-backup`.

Every day at 03:30 with a systemd user timer (runs without a login when linger is enabled):
```bash
SKRYPTY/container/backup-timer.sh install    # another time: MARGINALIA_BACKUP_TIME=04:15
SKRYPTY/container/backup-timer.sh status     # timer state, last run and its log
SKRYPTY/container/backup-timer.sh run        # back up now, the same way as the timer
SKRYPTY/container/backup-timer.sh remove
```
A missed run (computer off at 03:30) happens after the next start, even if the app has not been started yet. The backups sit on the same disk as the
database: sync `backups/` somewhere else (NAS, external drive, cloud).

### Restoring a backup
```bash
SKRYPTY/container/restore-backup.sh backups/marginalia-YYYYMMDD-HHmm.db
```
The script checks the file (`integrity_check`; a damaged file changes nothing), asks for confirmation, stops the
app, moves the current database to `/app/data/backups/pre-restore-<time>/` in the volume, puts the copy in place
and starts the app (migrations bring an older copy up to date). To undo it, copy the previous database out of the
container and restore it the same way:
```bash
podman cp marginalia-prod-app-1:/app/data/backups/pre-restore-<time>/marginalia.db ./before-restore.db
SKRYPTY/container/restore-backup.sh ./before-restore.db
```

### Moving to another host
1. On the old host: `SKRYPTY/container/backup.sh`, then copy the newest `backups/marginalia-*.db` file to the new
   host. Stop the app (`docker-compose down`, without `-v`: keep the volumes until the new host works) and turn
   off the backup (`SKRYPTY/container/backup-timer.sh remove`).
2. Remove the old `marginalia` device in the Tailscale admin console. Its identity stays in the old host's volume
   `<project>_tailscale-state` and the new host logs in as a new device. Without the removal it would be named
   `marginalia-1`, with an address that does not match `ORIGIN`.
3. On the new host: the requirements, installation steps 1, 3 and 4 (with the same device name and tailnet
   domain, so `ORIGIN` stays the same), then:
   ```bash
   SKRYPTY/container/restore-backup.sh <path-to-backup>.db
   SKRYPTY/container/backup-timer.sh install
   ```
   Accounts and data come with the database; there is no need to create an admin.

### Other architectures (amd64, arm64)
The SQLite database is portable, so moving e.g. from a PC to a Raspberry Pi only needs an image for the new
architecture. The simplest way is to build it on the host itself (`SKRYPTY/container/build-image.sh` in the
production directory, then `install.sh` without `--load-from`). An amd64 build machine builds an arm64 image with
emulation (package `qemu-user-static`, several times slower than a native build):
```bash
SKRYPTY/container/build-image.sh --arch arm64 --tag arm64    # tags :<version>-arm64 and :arm64, never :prod
```
On the arm64 host set `MARGINALIA_IMAGE_TAG=arm64` in `.env` before the installation (create it yourself with
`cp deploy/prod.env.example .env` and `chmod 600 .env`, fill in the values; the installer keeps this file). Then
`install.sh` and `update.sh` with `--load-from build-host` fetch the right image. The image runs as the `node` user (not root) and has a health
check on `/healthz`.

### Variant: Docker (Docker Desktop on Windows and macOS, Docker on Linux)
The same compose files and the same `.env` template. The image is built in place from the `build` section:
```bash
git clone <repository-url> marginalia
cd marginalia
cp deploy/prod.env.example .env    # fill in ORIGIN, TS_AUTHKEY, TS_HOSTNAME, TS_EXTRA_ARGS
docker compose up -d --build
docker compose ps                  # app: healthy
docker compose exec -it app node scripts/create-user.ts
```
On Windows Docker Compose separates `COMPOSE_FILE` with semicolons: add `COMPOSE_PATH_SEPARATOR=:` to `.env` or
replace the colons in `COMPOSE_FILE` with `;`. The scripts in `SKRYPTY/container/` call `podman`, so with Docker
use the equivalents below. Updating: back up, then `git pull` and `docker compose up -d --build`.

The backup goes to the volume (`/app/data/backups`), and `docker compose cp` copies it to the host:
```bash
docker compose exec -T app node scripts/backup.ts
docker compose cp app:/app/data/backups ./backups
```
Every day at 03:30 with Windows Task Scheduler (run in PowerShell or `cmd`, adjust the path to your directory):
```powershell
schtasks /Create /TN "Marginalia backup" /SC DAILY /ST 03:30 /TR "cmd /c cd /d C:\marginalia && docker compose exec -T app node scripts/backup.ts"
```
Docker Desktop has to be running then. On Linux and macOS a `crontab -e` entry does the same
(`30 3 * * * cd /path/to/marginalia && docker compose exec -T app node scripts/backup.ts`).

Restoring a backup (full path to the backup file; the current database goes to `backups/pre-restore.db`):
```bash
docker compose stop
docker compose run --rm --no-deps --user 0 --entrypoint sh -v "/full/path/backup.db:/restore/backup.db:ro" app -c "cd /app/data && mkdir -p backups && { [ ! -e marginalia.db ] || cp marginalia.db backups/pre-restore.db; } && rm -f marginalia.db-wal marginalia.db-shm && cp /restore/backup.db marginalia.db && chown -R 1000:1000 marginalia.db backups"
docker compose up -d
```

## License
[MIT](LICENSE)
