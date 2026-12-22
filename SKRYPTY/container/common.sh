# Marginalia - shared helpers of the container scripts (build-image, run-vm, install, update,
# backup, restore). Sourced: . "$(dirname "${BASH_SOURCE[0]}")/common.sh"   (do not run directly)
# Production model: production directory = clone of the repo
# (~/apps/marginalia-prod), .env in it, docker-compose talking to the rootless Podman socket,
# image localhost/marginalia:prod loaded with `podman load`.
# shellcheck shell=bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ENV_FILE="${MARGINALIA_ENV_FILE:-$ROOT/.env}"
DEFAULT_PROJECT=marginalia-prod
IMAGE_REPO_DEFAULT=localhost/marginalia

if [ -t 1 ]; then
	C_B=$'\e[1m' C_G=$'\e[32m' C_Y=$'\e[33m' C_R=$'\e[31m' C_0=$'\e[0m'
else
	C_B='' C_G='' C_Y='' C_R='' C_0=''
fi
step() { printf '%s==> %s%s\n' "$C_B" "$*" "$C_0"; }
info() { printf '    %s\n' "$*"; }
ok() { printf '%s[ok]%s %s\n' "$C_G" "$C_0" "$*"; }
warn() { printf '%s[uwaga]%s %s\n' "$C_Y" "$C_0" "$*" >&2; }
err() { printf '%s[blad]%s %s\n' "$C_R" "$C_0" "$*" >&2; }
die() {
	err "$*"
	exit 1
}
need_cmd() { command -v "$1" >/dev/null 2>&1 || die "brak polecenia $1. ${2:-}"; }

# ask "pytanie" [domyslnie t|n] - 0 = tak. ASSUME_YES=1 -> zawsze wartosc domyslna.
ask() {
	local q="$1" def="${2:-n}" a
	if [ "${ASSUME_YES:-0}" = 1 ] || [ ! -t 0 ]; then
		[ "$def" = t ]
		return
	fi
	if [ "$def" = t ]; then q="$q [T/n] "; else q="$q [t/N] "; fi
	read -r -p "$q" a || a=''
	case "${a:-$def}" in t | T | tak | y | Y | yes) return 0 ;; *) return 1 ;; esac
}

# env_get KEY [file] - value of KEY from a KEY=value file (last one wins, quotes stripped).
env_get() {
	local key="$1" file="${2:-$ENV_FILE}" line val
	[ -f "$file" ] || return 1
	line="$(grep -E "^[[:space:]]*(export[[:space:]]+)?${key}=" "$file" | tail -n 1)" || return 1
	val="${line#*=}"
	val="${val%$'\r'}"
	case "$val" in \"*\") val="${val#\"}" val="${val%\"}" ;; \'*\') val="${val#\'}" val="${val%\'}" ;; esac
	printf '%s' "$val"
}

# env_set KEY VALUE [file] - replaces KEY=... in place or appends it.
env_set() {
	local key="$1" val="$2" file="${3:-$ENV_FILE}" tmp
	tmp="$(mktemp "$file.XXXXXX")"
	chmod 600 "$tmp"
	if [ -f "$file" ] && grep -qE "^[[:space:]]*(export[[:space:]]+)?${key}=" "$file"; then
		KEY="$key" VAL="$val" awk '
			BEGIN { k = ENVIRON["KEY"]; v = ENVIRON["VAL"] }
			$0 ~ "^[[:space:]]*(export[[:space:]]+)?" k "=" { print k "=" v; next }
			{ print }' "$file" >"$tmp"
	else
		{ [ -f "$file" ] && cat "$file"; printf '%s=%s\n' "$key" "$val"; } >"$tmp"
	fi
	mv -f "$tmp" "$file"
}

# Podman socket for docker-compose (DOCKER_HOST, as in the shell config from the README).
ensure_docker_host() {
	if [ -z "${DOCKER_HOST:-}" ]; then
		export DOCKER_HOST="unix://${XDG_RUNTIME_DIR:-/run/user/$(id -u)}/podman/podman.sock"
	fi
	case "$DOCKER_HOST" in unix://*) [ -S "${DOCKER_HOST#unix://}" ] || return 1 ;; esac
	return 0
}

# docker-compose (standalone) or the `docker compose` plugin.
COMPOSE_CMD=()
find_compose() {
	if command -v docker-compose >/dev/null 2>&1; then
		COMPOSE_CMD=(docker-compose)
	elif command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
		COMPOSE_CMD=(docker compose)
	elif command -v podman >/dev/null 2>&1 && podman compose version >/dev/null 2>&1; then
		COMPOSE_CMD=(podman compose)
	else
		return 1
	fi
}
# compose ... - always in the production directory: .env gives COMPOSE_PROJECT_NAME and COMPOSE_FILE
# (another env file: MARGINALIA_ENV_FILE, e.g. the local profile of SKRYPTY/start.sh container).
compose() {
	local opts=()
	[ -z "${MARGINALIA_ENV_FILE:-}" ] || opts=(--env-file "$ENV_FILE")
	(cd "$ROOT" && "${COMPOSE_CMD[@]}" "${opts[@]}" "$@")
}

project_name() {
	local p
	p="$(env_get COMPOSE_PROJECT_NAME 2>/dev/null)" || p=''
	printf '%s' "${p:-$DEFAULT_PROJECT}"
}
data_volume() { printf '%s_data' "$(project_name)"; }
image_ref() {
	local r t
	r="$(env_get MARGINALIA_IMAGE 2>/dev/null)" || r=''
	t="$(env_get MARGINALIA_IMAGE_TAG 2>/dev/null)" || t=''
	printf '%s:%s' "${r:-$IMAGE_REPO_DEFAULT}" "${t:-prod}"
}
image_id() { podman image inspect --format '{{.Id}}' "$1" 2>/dev/null; }
# Version from the image label (build-image.sh) or the short image id.
image_label() {
	local v
	v="$(podman image inspect --format '{{index .Labels "org.opencontainers.image.version"}}' "$1" 2>/dev/null)" || v=''
	case "$v" in '' | '<no value>') v="$(image_id "$1" | cut -c1-12)" ;; esac
	printf '%s' "$v"
}

# Id of the app container (also a stopped one).
app_container() { compose ps -a -q app 2>/dev/null | head -n 1; }
health_status() {
	podman inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$1" 2>/dev/null || echo missing
}
# wait_healthy CONTAINER [seconds] - 0 = healthy, 1 = error / timeout (log printed).
wait_healthy() {
	local id="$1" limit="${2:-120}" start=$SECONDS state
	while [ $((SECONDS - start)) -lt "$limit" ]; do
		if [ "$(podman inspect --format '{{.State.Running}}' "$id" 2>/dev/null)" != true ]; then
			err "kontener zakonczyl prace. Log:"
			podman logs --tail 40 "$id" >&2 || true
			return 1
		fi
		state="$(health_status "$id")"
		case "$state" in
			healthy) return 0 ;;
			# No healthcheck (e.g. OCI image): ask /healthz ourselves.
			none) podman exec "$id" node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" 2>/dev/null && return 0 ;;
			*) podman healthcheck run "$id" >/dev/null 2>&1 && return 0 ;;
		esac
		sleep 2
	done
	err "brak stanu healthy po ${limit} s. Log:"
	podman logs --tail 40 "$id" >&2 || true
	return 1
}

# ask_value "Question" default [silent] - answer or the default (ASSUME_YES / no terminal).
ask_value() {
	local q="$1" def="$2" silent="${3:-}" ans=''
	if [ "${ASSUME_YES:-0}" = 1 ] || [ ! -t 0 ]; then
		printf '%s' "$def"
		return
	fi
	if [ -n "$silent" ]; then
		printf '%s: ' "$q" >&2
		IFS= read -rs ans || true
		echo >&2
	elif [ -n "$def" ]; then
		printf '%s [%s]: ' "$q" "$def" >&2
		IFS= read -r ans || true
	else
		printf '%s: ' "$q" >&2
		IFS= read -r ans || true
	fi
	printf '%s' "${ans:-$def}"
}

# check_runtime - podman, docker-compose and the Podman socket (DOCKER_HOST); dies with a hint.
check_runtime() {
	need_cmd podman "Zainstaluj: podman passt aardvark-dns."
	find_compose || die "brak docker-compose. Zainstaluj pakiet docker-compose."
	ensure_docker_host || die "brak gniazda Podmana ($DOCKER_HOST). Wlacz: systemctl --user enable --now podman.socket"
}

# load_image SSH_HOST REF - copies the image from the build machine (this computer initiates the connection).
load_image() {
	local host="$1" ref="$2"
	need_cmd ssh
	step "Pobieram obraz: ssh $host podman save $ref | podman load"
	# shellcheck disable=SC2029 # $ref is meant to expand here, on this computer
	ssh "$host" podman save "$ref" | podman load || die "nie udalo sie pobrac obrazu z $host"
}

# stack_up [seconds] - (re)starts the whole stack: `down` (volumes stay), then `up` in stages:
# net + app, wait for healthy, then the rest (tailscale). Podman cannot recreate `net` while `app`
# and `tailscale` use its network namespace ("has dependent containers"), so `up -d` after an image
# or .env change would stop half-way; down + up always works (ADR-029). 0 = app healthy.
stack_up() {
	local limit="${1:-${MARGINALIA_HEALTH_TIMEOUT:-120}}" id
	if [ -n "$(compose ps -a -q 2>/dev/null)" ]; then
		compose down --remove-orphans || return 1
	fi
	compose up -d --no-build net app || return 1
	id="$(app_container)"
	[ -n "$id" ] || {
		err "brak kontenera aplikacji"
		return 1
	}
	wait_healthy "$id" "$limit" || return 1
	compose up -d --no-build || return 1
}

# backup_mirror - host directory for the backup mirror: MARGINALIA_BACKUP_MIRROR from the
# environment, else from .env (so the systemd timer sees it), else <production dir>/backups.
# Set but empty = no mirror.
backup_mirror() {
	local m
	if [ "${MARGINALIA_BACKUP_MIRROR+set}" = set ]; then
		printf '%s' "$MARGINALIA_BACKUP_MIRROR"
	elif m="$(env_get MARGINALIA_BACKUP_MIRROR 2>/dev/null)"; then
		printf '%s' "$m"
	else
		printf '%s' "$ROOT/backups"
	fi
}
