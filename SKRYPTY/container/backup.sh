#!/usr/bin/env bash
# Marginalia - database backup of the production container (systemd timer, `marginalia stop`, by hand).
# Usage (in the production directory): SKRYPTY/container/backup.sh
# 1) node scripts/backup.ts: consistent copy in the volume (/app/data/backups, retention
#    14 daily / 12 monthly, ADR-025). App running: in its container. App stopped: in a helper
#    container of the same image on the same volume, without network; when the database has not
#    changed since the newest copy, no new copy is made ("Backup skipped", ADR-031),
# 2) mirror of that directory on the host, outside Podman: MARGINALIA_BACKUP_MIRROR
#    in the environment or .env (default <production dir>/backups; empty = no mirror). The same
#    retention applied to the mirror itself: a new, empty volume never wipes older copies from it.
#    Only files marginalia-YYYYMMDD-HHmm.db are ever removed.
# Exit code 1 on failure (the timer shows it in `systemctl --user status marginalia-backup`).
set -euo pipefail
# shellcheck source=SKRYPTY/container/common.sh
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"

case "${1:-}" in -h | --help)
	sed -n '2,12p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
	exit 0
	;;
esac

check_runtime
[ -f "$ENV_FILE" ] || die "brak $ENV_FILE (katalog produkcji?)"
id="$(app_container)"
unchanged=''
if [ -z "$id" ] || [ "$(podman inspect --format '{{.State.Running}}' "$id" 2>/dev/null)" != true ]; then
	ref="$(image_ref)"
	volume="$(data_volume)"
	podman volume exists "$volume" || die "brak wolumenu $volume - nie ma czego kopiowac"
	podman image exists "$ref" || die "aplikacja nie dziala i brak obrazu $ref - backup niemozliwy"
	info "Aplikacja nie dziala - kopia z wolumenu $volume (kontener pomocniczy)"
	# It ends by itself after 10 minutes, should this script be killed before the trap.
	id="$(podman run -d --rm --network none --no-healthcheck --entrypoint sleep -v "$volume:/app/data" "$ref" 600)" ||
		die "kontener pomocniczy nie wystartowal - backup niemozliwy"
	trap 'podman rm -f -t 0 "$id" >/dev/null 2>&1 || true' EXIT
	# Newest copy, when neither the database nor its write-ahead log is newer. Without this check the
	# timer would push the older days out of the retention with identical copies.
	# shellcheck disable=SC2016 # expanded by sh inside the helper container
	unchanged="$(podman exec "$id" sh -c 'cd /app/data || exit 0
		last="$(ls -1 backups | grep -E "^marginalia-[0-9]{8}-[0-9]{4}\.db$" | sort | tail -n 1)"
		[ -n "$last" ] && [ -f marginalia.db ] || exit 0
		[ marginalia.db -nt "backups/$last" ] && exit 0
		[ -s marginalia.db-wal ] && [ marginalia.db-wal -nt "backups/$last" ] && exit 0
		echo "$last"' 2>/dev/null)" || unchanged=''
fi

fresh=''
if [ -n "$unchanged" ]; then
	printf 'Backup skipped: no changes since %s\n' "$unchanged"
else
	out="$(podman exec "$id" node scripts/backup.ts)" || die "backup w kontenerze nie powiodl sie"
	printf '%s\n' "$out"
	# The file just written; a second backup in the same minute replaces the file of that name.
	fresh="$(printf '%s\n' "$out" | sed -n 's|^Backup written: .*/||p' | tail -n 1)"
fi

mirror="$(backup_mirror)"
[ -n "$mirror" ] || exit 0
{ mkdir -p "$mirror" && chmod 700 "$mirror"; } ||
	die "brak dostepu do $mirror (dysk zamontowany?) - kopia jest tylko w wolumenie"
mapfile -t inside < <(podman exec "$id" sh -c 'cd /app/data/backups && ls -1 marginalia-*.db 2>/dev/null' || true)
outside=()
for path in "$mirror"/marginalia-*.db; do
	[ -e "$path" ] && outside+=("${path##*/}")
done
# Retention of the mirror: the rule of the app (selectBackupsToDelete) over the copies from both places.
drop="$(printf '%s\n' "${inside[@]}" "${outside[@]}" | sort -u |
	podman exec -i "$id" node --input-type=module -e '
		import { readFileSync } from "node:fs";
		import { selectBackupsToDelete } from "/app/src/lib/server/backup.ts";
		const names = readFileSync(0, "utf8").split("\n").filter(Boolean);
		for (const name of selectBackupsToDelete(names)) console.log(name);
	')" || {
	warn "nie udalo sie ustalic retencji - stare kopie w $mirror zostaja"
	drop=''
}
dropped() { grep -qxF -- "$1" <<<"$drop"; }
copied=0
for f in "${inside[@]}"; do
	dropped "$f" && continue
	[ -f "$mirror/$f" ] && [ "$f" != "$fresh" ] && continue
	podman cp "$id:/app/data/backups/$f" "$mirror/$f.partial" ||
		die "nie udalo sie skopiowac $f do $mirror - kopia jest tylko w wolumenie"
	mv -f "$mirror/$f.partial" "$mirror/$f"
	chmod 600 "$mirror/$f"
	copied=$((copied + 1))
done
removed=0
for f in "${outside[@]}"; do
	dropped "$f" || continue
	rm -f "$mirror/$f"
	removed=$((removed + 1))
done
mapfile -t outside < <(find "$mirror" -maxdepth 1 -name 'marginalia-*.db')
ok "Kopia na hoscie: $mirror (nowe: $copied, usuniete wg retencji: $removed, razem: ${#outside[@]})"
