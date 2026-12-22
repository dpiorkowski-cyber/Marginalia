#!/bin/sh
# Marginalia - container entrypoint (PID 1 is tini).
# 1) checks the data directory (production: named volume <project>_data at /app/data),
# 2) applies pending migrations, 3) upserts the starter catalog (idempotent seed),
# 4) exec node build (node gets signals directly).
# Optional arguments are run instead of the server, e.g. `node scripts/create-user.ts`.
set -eu

cd /app
log() { printf '[entrypoint] %s\n' "$*"; }
die() {
	printf '[entrypoint] BLAD: %s\n' "$*" >&2
	exit 1
}

data_dir="$(dirname "${DATABASE_PATH:-/app/data/marginalia.db}")"
log "Marginalia ${MARGINALIA_VERSION:-dev} (uid $(id -u), gid $(id -g))"

if [ "$#" -gt 0 ]; then
	exec "$@"
fi

if [ "$data_dir" = /app/data ] && ! grep -qs ' /app/data ' /proc/self/mountinfo; then
	log "UWAGA: /app/data nie jest wolumenem - dane znikna razem z kontenerem."
fi
mkdir -p "$data_dir" || die "nie moge utworzyc $data_dir (wlasciciel wolumenu?)"
if ! { touch "$data_dir/.write-test" && rm -f "$data_dir/.write-test"; } 2>/dev/null; then
	die "$data_dir nie jest zapisywalny dla uid $(id -u) (wlasciciel wolumenu / :Z przy SELinux?)"
fi
[ -n "${ORIGIN:-}" ] || log "UWAGA: ORIGIN puste - formularze (CSRF) odrzuca zapytania z adresu publicznego."

node src/lib/server/db/migrate.ts || die "migracja bazy nie powiodla sie (log powyzej)"
node src/lib/server/db/seed.ts || die "seed nie powiodl sie (log powyzej)"

log "serwer: ${HOST:-0.0.0.0}:${PORT:-7228}, ORIGIN=${ORIGIN:-}"
exec node build
