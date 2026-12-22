#!/usr/bin/env bash
# Marginalia - update production in rootless Podman to a new image.
#
# Usage (in the production directory, e.g. ~/apps/marginalia-prod):
#   SKRYPTY/container/update.sh [--load-from <ssh-host>] [--no-backup] [--yes]
#   SKRYPTY/container/update.sh --rollback
#   --load-from <host>  fetch the new image first: ssh <host> podman save | podman load
#                       (this computer initiates the connection)
#   --no-backup         skip the database backup before the update
#   --rollback          go back to the previous image (<tag>-prev, kept by the last update)
#
# Steps: backup (backup.sh: in the volume and mirrored on the host, also when the app is stopped) -> image of the RUNNING app
# container tagged <tag>-prev -> new image -> docker-compose down + up in stages (migrations on
# start) -> health. A failed start is undone automatically: the new image is kept as
# <tag>-failed-<time>, <tag> goes back to the previous image and the database is restored from the
# backup made just before (restore-backup.sh). --rollback only switches the image back.
set -euo pipefail
# shellcheck source=SKRYPTY/container/common.sh
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"

usage() { sed -n '2,16p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; }

load_from=''
backup=1
rollback=0
while [ $# -gt 0 ]; do
	case "$1" in
		--load-from)
			[ $# -ge 2 ] || die "--load-from wymaga nazwy hosta ssh"
			load_from="$2"
			shift
			;;
		--no-backup) backup=0 ;;
		--rollback) rollback=1 ;;
		--yes | -y) export ASSUME_YES=1 ;;
		-h | --help)
			usage
			exit 0
			;;
		*) die "nieznany parametr: $1 (--help)" ;;
	esac
	shift
done

check_runtime
[ -f "$ENV_FILE" ] || die "brak $ENV_FILE - najpierw SKRYPTY/container/install.sh"
ref="$(image_ref)"
prev="$ref-prev"

if [ "$rollback" = 1 ]; then
	podman image exists "$prev" || die "brak poprzedniego obrazu $prev"
	step "Wycofanie: $ref <- $prev ($(image_label "$prev"))"
	podman tag "$prev" "$ref"
	stack_up || die "po wycofaniu aplikacja nie wstala - przywroc backup: SKRYPTY/container/restore-backup.sh"
	ok "Wycofano do $(image_label "$ref")"
	warn "migracje nowszej wersji (jesli byly) zostaly w bazie; w razie bledow: restore-backup.sh z kopii sprzed aktualizacji"
	exit 0
fi

id="$(app_container)"
running=0
if [ -n "$id" ] && [ "$(podman inspect --format '{{.State.Running}}' "$id" 2>/dev/null)" = true ]; then running=1; fi

# The previous image is the one the app runs now (the :prod tag may already point elsewhere).
old_id=''
if [ -n "$id" ]; then old_id="$(podman inspect --format '{{.Image}}' "$id" 2>/dev/null || true)"; fi
[ -n "$old_id" ] || old_id="$(image_id "$ref" || true)"
if [ -n "$old_id" ]; then
	podman tag "$old_id" "$prev"
	info "Poprzedni obraz: $prev ($(image_label "$prev"))"
fi

backup_file=''
if [ "$backup" = 1 ]; then
	if [ "$running" = 1 ] || { podman volume exists "$(data_volume)" && podman image exists "$ref"; }; then
		step "Backup bazy przed aktualizacja"
		log="$(mktemp)"
		"$ROOT/SKRYPTY/container/backup.sh" | tee "$log" || die "backup nie powiodl sie - aktualizacja przerwana"
		# "skipped": the app is stopped and nothing changed since that copy (backup.sh).
		name="$(sed -n -e 's|^Backup written: .*/||p' -e 's|^Backup skipped: no changes since ||p' "$log" | tail -n 1)"
		rm -f "$log"
		mirror="$(backup_mirror)"
		if [ -n "$name" ] && [ -n "$mirror" ] && [ -f "$mirror/$name" ]; then
			backup_file="$mirror/$name"
		elif [ -n "$name" ]; then
			backup_file="$(mktemp --suffix=.db)"
			podman run --rm --network none --no-healthcheck --entrypoint cat -v "$(data_volume):/app/data" \
				"${old_id:-$ref}" "/app/data/backups/$name" >"$backup_file"
		fi
	else
		warn "aplikacja nie dziala, brak wolumenu z baza albo obrazu $ref - pomijam backup"
	fi
fi

[ -z "$load_from" ] || load_image "$load_from" "$ref"
podman image exists "$ref" || die "brak obrazu $ref (ssh build-host podman save $ref | podman load)"
new_id="$(image_id "$ref")"
if [ "$new_id" = "$old_id" ]; then
	warn "obraz $ref bez zmian ($(image_label "$ref"))"
	ask "Mimo to zrestartowac aplikacje?" n || exit 0
fi

step "Aktualizacja: $(image_label "$prev" 2>/dev/null || echo -) -> $(image_label "$ref")"
if ! stack_up; then
	err "nowa wersja nie wstala - wycofuje."
	if [ -n "$old_id" ] && [ "$new_id" != "$old_id" ]; then
		failed="$ref-failed-$(date +%Y%m%d-%H%M%S)"
		podman tag "$new_id" "$failed"
		podman tag "$old_id" "$ref"
		info "Nieudany obraz zachowany jako $failed"
	fi
	if [ -n "$backup_file" ]; then
		ASSUME_YES=1 "$ROOT/SKRYPTY/container/restore-backup.sh" "$backup_file" --yes ||
			die "wycofanie nie powiodlo sie - sprawdz: docker-compose logs app; kopia: $backup_file"
	else
		stack_up || die "poprzednia wersja tez nie wstala - sprawdz: docker-compose logs app"
	fi
	die "aktualizacja wycofana: dziala $(image_label "$ref")$([ -n "$backup_file" ] && echo ", baza z $backup_file")"
fi
ok "Marginalia zaktualizowana: $(image_label "$ref") - $(env_get ORIGIN)"
podman image prune -f >/dev/null 2>&1 || true
