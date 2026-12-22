#!/usr/bin/env bash
# Marginalia - test the production image on the build machine (--network=host; NOT for production).
# Usage:
#   SKRYPTY/container/run-vm.sh [--port N] [--image REF] [--origin URL] [--fresh]
#   SKRYPTY/container/run-vm.sh --stop [--purge]
#   --port     port in the VM (default 7228; the native dev server uses 7227)
#   --image    default localhost/marginalia:latest
#   --origin   ORIGIN of the app (default http://localhost:<port>; forms only work from this address)
#   --fresh    new, empty data volume (otherwise the previous one is kept)
#   --stop     stops and removes the container; --purge also removes the volume
# Data: named volume marginalia-vm_data (like <project>_data in production). COOKIE_SECURE=false (http).
set -euo pipefail
# shellcheck source=SKRYPTY/container/common.sh
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"

NAME=marginalia-vm
VOLUME=marginalia-vm_data
port=7228
image=localhost/marginalia:latest
origin=''
fresh=0
action=run
purge=0

usage() { sed -n '2,11p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; }

while [ $# -gt 0 ]; do
	case "$1" in
		--port | --image | --origin)
			[ $# -ge 2 ] || die "$1 wymaga wartosci"
			case "$1" in --port) port="$2" ;; --image) image="$2" ;; --origin) origin="$2" ;; esac
			shift
			;;
		--fresh) fresh=1 ;;
		--stop) action=stop ;;
		--purge) purge=1 ;;
		-h | --help)
			usage
			exit 0
			;;
		*) die "nieznany parametr: $1 (--help)" ;;
	esac
	shift
done
case "$port" in '' | *[!0-9]*) die "--port: liczba" ;; esac
need_cmd podman "Zainstaluj podman."

remove_container() {
	if podman container exists "$NAME"; then
		step "Zatrzymuje kontener $NAME"
		podman stop -t 10 "$NAME" >/dev/null 2>&1 || true
		podman rm -f "$NAME" >/dev/null 2>&1 || true
	fi
}

if [ "$action" = stop ]; then
	remove_container
	if [ "$purge" = 1 ]; then
		podman volume rm -f "$VOLUME" >/dev/null 2>&1 || true
		ok "Usunieto wolumen $VOLUME"
	fi
	exit 0
fi

podman image exists "$image" || die "brak obrazu $image (zbuduj: SKRYPTY/container/build-image.sh)"
remove_container
if [ -n "$(ss -ltnH "sport = :$port" 2>/dev/null)" ]; then die "port $port zajety (inny: --port N)"; fi
if [ "$fresh" = 1 ]; then podman volume rm -f "$VOLUME" >/dev/null 2>&1 || true; fi
origin="${origin:-http://localhost:$port}"

step "Start $NAME ($image, $(image_label "$image"), port $port)"
podman run -d --name "$NAME" \
	--network=host \
	-e "PORT=$port" \
	-e "ORIGIN=$origin" \
	-e COOKIE_SECURE=false \
	-v "$VOLUME:/app/data" \
	"$image" >/dev/null

wait_healthy "$NAME" 90 || exit 1
ok "Marginalia w kontenerze dziala: $origin"
info "Pierwsze konto:  podman exec -it $NAME node scripts/create-user.ts"
info "Backup:          podman exec $NAME node scripts/backup.ts"
info "Log:             podman logs -f $NAME"
info "Stop:            $0 --stop   (--purge = takze wolumen $VOLUME)"
