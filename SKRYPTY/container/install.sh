#!/usr/bin/env bash
# Marginalia - production install in rootless Podman (docker-compose through the Podman socket).
#
# Usage (in a clone of the repo, e.g. ~/apps/marginalia-prod):
#   SKRYPTY/container/install.sh [--load-from <ssh-host>] [--yes]
#   --load-from <host>  copy the image from the build machine first: ssh <host> podman save | podman load
#                       (this computer initiates the connection; the build machine never connects here)
#   --yes               no questions (defaults or MARGINALIA_* variables; for tests and automation)
#   -h, --help          this help
#
# Steps: podman / docker-compose / socket / linger -> .env (if missing: from deploy/prod.env.example,
# Tailscale and ORIGIN; an existing .env stays) -> image localhost/marginalia:prod -> docker-compose
# down + up in stages (empty database: migrations and seed on start) -> health -> next steps.
# Running it again is safe (.env and data stay).
#
# Variables for --yes: MARGINALIA_TAILSCALE (0 = no sidecar), MARGINALIA_TS_AUTHKEY,
# MARGINALIA_TS_HOSTNAME, MARGINALIA_TS_TAG, MARGINALIA_TAILNET, MARGINALIA_LOCALPORT (port on
# 127.0.0.1, empty = none), MARGINALIA_HEALTH_TIMEOUT (s, default 120). MARGINALIA_IMAGE_TAG (also
# without --yes) is written to a new .env, e.g. arm64.
set -euo pipefail
# shellcheck source=SKRYPTY/container/common.sh
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"

usage() { sed -n '2,19p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; }

load_from=''
while [ $# -gt 0 ]; do
	case "$1" in
		--load-from)
			[ $# -ge 2 ] || die "--load-from wymaga nazwy hosta ssh"
			load_from="$2"
			shift
			;;
		--yes | -y) export ASSUME_YES=1 ;;
		-h | --help)
			usage
			exit 0
			;;
		*) die "nieznany parametr: $1 (--help)" ;;
	esac
	shift
done
HEALTH_TIMEOUT="${MARGINALIA_HEALTH_TIMEOUT:-120}"

# --- 1. environment ---------------------------------------------------------------------------
step "Kontrola srodowiska"
check_runtime
info "podman $(podman version --format '{{.Client.Version}}'), ${COMPOSE_CMD[*]}, DOCKER_HOST=$DOCKER_HOST"
[ -f "$ROOT/docker-compose.yml" ] || die "brak docker-compose.yml w $ROOT (uruchom z klonu repo)"
if command -v loginctl >/dev/null 2>&1 &&
	[ "$(loginctl show-user "$USER" -p Linger --value 2>/dev/null || echo no)" != yes ]; then
	warn "linger wylaczony: kontenery nie wystartuja po restarcie komputera bez logowania."
	if ask "Wlaczyc: loginctl enable-linger $USER?" t; then
		loginctl enable-linger "$USER" || warn "nie udalo sie - uruchom recznie: loginctl enable-linger $USER"
	fi
fi
if command -v systemctl >/dev/null 2>&1 &&
	[ "$(systemctl --user is-enabled podman-restart.service 2>/dev/null || true)" != enabled ]; then
	warn "podman-restart.service wylaczony: restart: unless-stopped nie podniesie kontenerow po restarcie."
	if ask "Wlaczyc: systemctl --user enable podman-restart.service?" t; then
		systemctl --user enable podman-restart.service || warn "nie udalo sie - wlacz recznie"
	fi
fi

# --- 2. .env -----------------------------------------------------------------------------------
if [ -f "$ENV_FILE" ]; then
	step ".env istnieje - zostaje bez zmian"
	grep -q $'\r' "$ENV_FILE" && die ".env ma konce linii CRLF. Popraw: sed -i 's/\\r\$//' $ENV_FILE"
else
	step "Tworze .env (z deploy/prod.env.example)"
	umask 077
	sed 's/\r$//' "$ROOT/deploy/prod.env.example" >"$ENV_FILE"
	chmod 600 "$ENV_FILE"
	# E.g. MARGINALIA_IMAGE_TAG=arm64 for an image built with build-image.sh --arch arm64 --tag arm64.
	[ -z "${MARGINALIA_IMAGE_TAG:-}" ] || env_set MARGINALIA_IMAGE_TAG "$MARGINALIA_IMAGE_TAG"

	use_ts="${MARGINALIA_TAILSCALE:-1}"
	if [ "${ASSUME_YES:-0}" != 1 ]; then
		if ask "Dostep przez Tailscale (kontener z wlasnym urzadzeniem w tailnecie)?" t; then use_ts=1; else use_ts=0; fi
	fi
	files='docker-compose.yml'
	origin=''
	if [ "$use_ts" = 1 ]; then
		files="$files:docker-compose.tailscale.yml"
		authkey="$(ask_value "TS_AUTHKEY (klucz auth z panelu Tailscale, nie jest pokazywany)" "${MARGINALIA_TS_AUTHKEY:-}" silent)"
		[ -n "$authkey" ] || die "TS_AUTHKEY jest wymagany dla Tailscale (usun $ENV_FILE i uruchom ponownie)"
		env_set TS_AUTHKEY "$authkey"
		tshost="$(ask_value "Nazwa urzadzenia w tailnecie (TS_HOSTNAME)" "${MARGINALIA_TS_HOSTNAME:-marginalia}")"
		env_set TS_HOSTNAME "$tshost"
		tstag="$(ask_value "Tag urzadzenia (puste = tag z klucza auth)" "${MARGINALIA_TS_TAG-tag:marginalia}")"
		env_set TS_EXTRA_ARGS "${tstag:+--advertise-tags=$tstag}"
		# Tailnet domain from the host's Tailscale (MagicDNS), when it runs.
		tailnet="${MARGINALIA_TAILNET:-}"
		if [ -z "$tailnet" ] && command -v tailscale >/dev/null 2>&1; then
			tailnet="$(tailscale status --json 2>/dev/null | sed -n 's/.*"MagicDNSSuffix": *"\([^"]*\)".*/\1/p' | head -n 1 || true)"
		fi
		tailnet="$(ask_value "Domena tailnetu (np. tail1234.ts.net)" "$tailnet")"
		[ -n "$tailnet" ] || die "bez domeny tailnetu nie ustale ORIGIN (usun $ENV_FILE i uruchom ponownie)"
		origin="https://$tshost.$tailnet"
		env_set COOKIE_SECURE true
	else
		env_set TS_AUTHKEY ''
	fi
	hp="${MARGINALIA_LOCALPORT-}"
	if [ "${ASSUME_YES:-0}" != 1 ]; then
		def=n
		[ "$use_ts" = 1 ] || def=t
		if ask "Udostepnic aplikacje na 127.0.0.1 tego komputera?" "$def"; then
			hp="$(ask_value "Port na 127.0.0.1" 7228)"
		else
			hp=''
		fi
	fi
	if [ -n "$hp" ]; then
		[[ "$hp" =~ ^[0-9]+$ ]] || die "port musi byc liczba"
		files="$files:docker-compose.localport.yml"
		env_set MARGINALIA_HOST_PORT "$hp"
		if [ -z "$origin" ]; then
			origin="http://localhost:$hp"
			env_set COOKIE_SECURE false
		fi
	fi
	[ -n "$origin" ] || die "brak wejscia: wybierz Tailscale albo port na 127.0.0.1"
	env_set ORIGIN "$origin"
	env_set COMPOSE_FILE "$files"
fi
chmod 600 "$ENV_FILE"
info "Projekt: $(project_name), pliki: $(env_get COMPOSE_FILE), ORIGIN: $(env_get ORIGIN)"

# --- 3. image ----------------------------------------------------------------------------------
ref="$(image_ref)"
[ -z "$load_from" ] || load_image "$load_from" "$ref"
step "Obraz $ref"
if ! podman image exists "$ref"; then
	err "brak obrazu $ref. Zaladuj go z maszyny budujacej (polaczenie inicjuje ten komputer):"
	info "  ssh build-host podman save $ref | podman load"
	info "albo: $0 --load-from build-host"
	exit 1
fi
info "wersja: $(image_label "$ref")"
compose config --quiet || die "blad konfiguracji docker-compose (sprawdz .env)"

# --- 4. start ----------------------------------------------------------------------------------
podman volume exists "$(data_volume)" || info "Nowy wolumen $(data_volume): pusta baza, migracje i seed przy starcie."
step "Start: docker-compose down + up (net, app, potem tailscale)"
stack_up "$HEALTH_TIMEOUT" || die "aplikacja nie wystartowala (log powyzej; pelny: docker-compose logs app)"
id="$(app_container)"
ok "Marginalia dziala (projekt $(project_name), obraz $(image_label "$ref"))."
info "Adres: $(env_get ORIGIN)"
if [[ "$(env_get COMPOSE_FILE)" == *tailscale* ]]; then
	info "Tailscale: docker-compose logs tailscale (pierwsze logowanie urzadzenia, certyfikat HTTPS przy 1. wejsciu)."
	info "Uwaga: jesli w tailnecie byl stary wpis '$(env_get TS_HOSTNAME)', urzadzenie dostanie nazwe z sufiksem (-1)"
	info "       i ORIGIN nie bedzie pasowac - usun stary wpis w panelu Tailscale i zrestartuj sidecar."
fi
echo
info "Pierwsze konto (admin):  podman exec -it $(podman inspect --format "{{.Name}}" "$id") node scripts/create-user.ts"
info "Backup co noc:           SKRYPTY/container/backup-timer.sh install"
info "Aktualizacja:            SKRYPTY/container/update.sh --load-from build-host"
