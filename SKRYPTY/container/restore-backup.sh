#!/usr/bin/env bash
# Marginalia - restore the production database from a backup file (into the named volume).
#
# Usage (in the production directory):
#   SKRYPTY/container/restore-backup.sh <backup.db> [--yes]
#   <backup.db>  a backup file (backups/marginalia-YYYYMMDD-HHmm.db on the host, or any copy of
#                marginalia.db made with the app stopped)
#   --yes        no question
#
# Steps: integrity_check of the file in a helper container (error = stop, nothing changed) ->
# stop the stack -> current database (with -wal/-shm) moved to /app/data/backups/pre-restore-<time>/
# -> file written as /app/data/marginalia.db (owner uid 1000) -> start (migrations bring an older
# backup up to date) -> health. Undo: restore the pre-restore copy the same way
# (podman cp <container>:/app/data/backups/pre-restore-<time>/marginalia.db .).
set -euo pipefail
# shellcheck source=SKRYPTY/container/common.sh
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"

usage() { sed -n '2,14p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; }

src=''
while [ $# -gt 0 ]; do
	case "$1" in
		--yes | -y) export ASSUME_YES=1 ;;
		-h | --help)
			usage
			exit 0
			;;
		-*) die "nieznany parametr: $1 (--help)" ;;
		*)
			[ -z "$src" ] || die "podaj jeden plik kopii"
			src="$1"
			;;
	esac
	shift
done
[ -n "$src" ] || {
	usage
	exit 1
}
[ -f "$src" ] || die "brak pliku $src"
src="$(cd "$(dirname "$src")" && pwd)/$(basename "$src")"

check_runtime
[ -f "$ENV_FILE" ] || die "brak $ENV_FILE (katalog produkcji?)"
ref="$(image_ref)"
podman image exists "$ref" || die "brak obrazu $ref"
volume="$(data_volume)"

# Helper container: the production image as root (reads the host file whatever its owner, then
# hands the database to uid 1000), without the app entrypoint.
helper() {
	podman run --rm --user 0 --entrypoint sh -e "STAMP=${STAMP:-}" \
		-v "$volume:/app/data" -v "$src:/restore/backup.db:ro" "$ref" -c "$1"
}

step "Sprawdzam kopie: $src"
helper 'cd /app && node -e "
const Database = require(\"better-sqlite3\");
const db = new Database(\"/restore/backup.db\", { readonly: true, fileMustExist: true });
const r = db.pragma(\"integrity_check\", { simple: true });
if (r !== \"ok\") { console.error(\"integrity_check: \" + r); process.exit(1); }
const users = db.prepare(\"SELECT count(*) AS n FROM users\").get().n;
const works = db.prepare(\"SELECT count(*) AS n FROM works\").get().n;
const entries = db.prepare(\"SELECT count(*) AS n FROM journal_entries\").get().n;
console.log(\"    integrity_check ok; konta: \" + users + \", dziela: \" + works + \", wpisy: \" + entries);
"' || die "plik nie jest poprawna baza Marginalii - nic nie zmieniono"

[ "${ASSUME_YES:-0}" = 1 ] || ask "Zastapic baze w wolumenie $volume ta kopia? Obecna trafi do backups/pre-restore-*." n ||
	die "przerwane - nic nie zmieniono"

step "Zatrzymuje aplikacje"
compose stop
STAMP="$(date +%Y%m%d-%H%M%S)"
export STAMP
step "Podmieniam baze (obecna -> backups/pre-restore-$STAMP/)"
# shellcheck disable=SC2016 # expanded by sh inside the helper container
helper 'set -e
d=/app/data; keep="$d/backups/pre-restore-$STAMP"
mkdir -p "$keep"
for f in marginalia.db marginalia.db-wal marginalia.db-shm; do
	[ -e "$d/$f" ] && mv "$d/$f" "$keep/"
done
cp /restore/backup.db "$d/marginalia.db.partial"
mv "$d/marginalia.db.partial" "$d/marginalia.db"
chown -R 1000:1000 "$d/marginalia.db" "$d/backups"
ls -1 "$keep"' || die "podmiana nie powiodla sie - stan: zob. backups/pre-restore-$STAMP w wolumenie"

step "Start"
stack_up || die "aplikacja nie wstala po przywroceniu"
ok "Przywrocono z $(basename "$src"). Poprzednia baza: /app/data/backups/pre-restore-$STAMP/"
