# Marginalia

**English** | [Polski](README.pl.md)

A self-hosted culture journal for a household: games, films, videos, books, poems and more.
Everyone shares one catalog of works and keeps their own private ratings, tags and dated notes. Marginalia builds
monthly and yearly reports and lets you search your own history ("horror films", "fantasy books").

It runs in Docker on one machine at home and is reached over the local network or Tailscale.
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
Chart.js, Vitest and Playwright. Docker images for amd64 and arm64.

## Documentation
Project documentation is written in Polish:
- [Specification](docs/SPEC.md)
- [Data model](docs/DATA_MODEL.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Roadmap](docs/ROADMAP.md)
- [Decision log](docs/DECISIONS.md)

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

## Production setup
The app runs in Docker on one machine at home (PC, Mac mini, Raspberry Pi) and listens only on `127.0.0.1:7228`.
Household members open it through Tailscale at `https://<machine>.<tailnet>.ts.net`, also on the local network.
The database and its backups live in the `data/` directory next to `docker-compose.yml`.

You need Git, Docker with `docker compose` (Docker Desktop on Windows and macOS) and Tailscale on the host.
MagicDNS and HTTPS Certificates must be enabled in the Tailscale admin console (DNS).

### Installing from scratch
1. Get the code:
   ```bash
   git clone <repository-url> marginalia
   cd marginalia
   ```
2. Choose the app's address. It helps to rename the machine to `marginalia` in your tailnet (Tailscale admin
   console, Machines, Edit machine name). The full address is shown next to the machine in the admin console and,
   after step 7, in `tailscale serve status`.
3. Create a `.env` file in the project directory (Docker Compose reads variables from it):
   ```bash
   ORIGIN=https://marginalia.<tailnet>.ts.net
   COOKIE_SECURE=true
   ```
   `ORIGIN` must match the address in the browser exactly (no trailing slash), otherwise forms fail with 403
   (CSRF protection).
4. Linux only: the container runs as the `node` user (uid 1000), so it needs write access to `data/`:
   ```bash
   mkdir -p data && sudo chown 1000:1000 data
   ```
5. Build the image and start the app:
   ```bash
   docker compose up -d --build
   docker compose logs app     # "Migrations applied", "Seed", then the server starts
   docker compose ps           # after a moment STATUS: healthy
   curl http://127.0.0.1:7228/healthz
   ```
   Every container start applies new migrations and adds the starter categories and tags. A failed migration
   stops the container (see `docker compose logs app`).
6. Create the first account (it becomes the administrator; add more accounts in the admin panel or with the same
   command):
   ```bash
   docker compose exec -it app node scripts/create-user.ts
   ```
   The account creation prompts are in Polish: login, display name, password, password again.
7. Share the app in your tailnet (HTTPS with a Tailscale certificate, forwarded to port 7228):
   ```bash
   tailscale serve --bg 7228
   tailscale serve status
   ```
   The setting survives a reboot. To turn it off: `tailscale serve --https=443 off`.
8. Open `https://marginalia.<tailnet>.ts.net` on a device in the same tailnet and sign in.

Login attempts are rate-limited per username and IP address. Behind `tailscale serve` every request comes from
`127.0.0.1`, so in practice the limit applies per username. Do not set `ADDRESS_HEADER`: direct access through
`http://127.0.0.1:7228` (for example the health check) would stop working.

### Updating
```bash
git pull
docker compose up -d --build
```
Database migrations run on their own when the new container starts. Make a manual backup (below) before a larger
update.

### Backup
The script makes a consistent copy of the running database to `data/backups/marginalia-YYYYMMDD-HHmm.db` and
removes old copies: it keeps the newest copy from each of the last 14 days and from each of the last 12 months.
Other files in the directory are left alone. Manually:

```bash
docker compose exec -T app node scripts/backup.ts
```

Every day at 03:30 on Linux or macOS (`crontab -e`, adjust the path to your directory):

```cron
30 3 * * * cd /home/<user>/marginalia && docker compose exec -T app node scripts/backup.ts >> data/backups/backup.log 2>&1
```

On Windows with Task Scheduler (run in PowerShell or `cmd`, adjust the path to your directory):

```powershell
schtasks /Create /TN "Marginalia backup" /SC DAILY /ST 03:30 /TR "docker compose -f C:\marginalia\docker-compose.yml exec -T app node scripts/backup.ts"
```

Docker Desktop has to be running then (the task only runs while the user is signed in, unless you choose "Run
whether user is logged on or not" in the task properties). To run the task by hand:
`schtasks /Run /TN "Marginalia backup"`.

The backups sit on the same disk as the database: sync `data/backups` somewhere else (NAS, external drive,
cloud).

### Restoring a backup
```bash
docker compose stop app
cp data/marginalia.db data/marginalia-before-restore.db          # just in case
cp data/backups/marginalia-YYYYMMDD-HHmm.db data/marginalia.db
rm -f data/marginalia.db-wal data/marginalia.db-shm
docker compose start app
```
The `-wal` and `-shm` files belong to the old database and must be removed before the app opens the copy. On
Linux the database file must belong to uid 1000 (`sudo chown 1000:1000 data/marginalia.db`). On Windows use
`Copy-Item` and `Remove-Item` in PowerShell instead of `cp` and `rm`. On start the container applies any
migrations the copy does not have yet.

### Moving to another host
1. On the old host: `docker compose stop app`, then copy the whole `data/` directory (the database with its
   `-wal` and `-shm` files, if present, and `backups/`) and the `.env` file.
2. On the new host: steps 1 and 4-5 of the installation, but put the copied `data/` and `.env` into the project
   directory before `docker compose up`. Accounts and data come with the database; there is no need to create an
   admin.
3. In Tailscale: remove or rename the old machine and give the new one the old name (e.g. `marginalia`). The
   `*.ts.net` address and `ORIGIN` then stay the same. Run `tailscale serve --bg 7228` on the new host and
   `tailscale serve --https=443 off` and `docker compose down` on the old one.
4. Move the backup task too (cron or Task Scheduler).

A different architecture on the new host (e.g. from a PC to a Raspberry Pi) is fine: the SQLite database is
portable and you build the image on the new host (or with `buildx`, below).

### Images for other architectures (amd64, arm64)
The simplest way is to build the image on the machine that will run it: `docker compose up -d --build` builds it
for the host's architecture (a Windows or Linux PC is amd64, an Apple Silicon Mac and a Raspberry Pi are arm64).
The native module `better-sqlite3` is then compiled in a container of the target architecture.

`buildx` builds an image for another machine (e.g. built on a PC, run on a Raspberry Pi) or for both at once:

```bash
# once: a builder with multi-platform support (Docker Desktop has one built in)
docker buildx create --name marginalia --use

# an image for one foreign architecture, loaded into the local Docker
docker buildx build --platform linux/arm64 -t marginalia:latest --load .
docker save marginalia:latest | ssh pi@raspberrypi docker load

# both architectures at once (push the result to a registry or save it to a file)
docker buildx build --platform linux/amd64,linux/arm64 -t <registry>/marginalia:latest --push .
```

Building for a foreign architecture uses emulation (QEMU), so it takes several times longer than a native build.
The image runs as the `node` user (not root) and has a health check on `/healthz` (`docker compose ps` shows
`healthy`).

## License
[MIT](LICENSE)
