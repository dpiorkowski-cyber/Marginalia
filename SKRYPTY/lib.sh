# Marginalia - shared helpers for the Linux scripts (start.sh, stop.sh).
# Sourced, not executed: . "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
# User-facing messages are Polish without diacritics, like the .bat scripts.
# shellcheck shell=bash

# Project root = parent of SKRYPTY/ (resolved, so it can be compared with /proc/<pid>/cwd).
# The constants below are used by the scripts that source this file (hence SC2034 disables).
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
# shellcheck disable=SC2034
DEV_PORT=7227

# Runtime files of the dev server live outside the repo on purpose: data/ belongs to the app
# (the dev database) and must not collect script artefacts. The state
# dir (XDG Base Directory spec) survives reboots, unlike /tmp, so the last log stays readable.
STATE_DIR="${XDG_STATE_HOME:-$HOME/.local/state}/marginalia"
# shellcheck disable=SC2034
DEV_LOG="$STATE_DIR/dev.log"
# shellcheck disable=SC2034
DEV_PID_FILE="$STATE_DIR/dev.pid"

# --- messages ----------------------------------------------------------------------------
if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
	_C_RED=$'\e[31m'
	_C_GREEN=$'\e[32m'
	_C_YELLOW=$'\e[33m'
	_C_OFF=$'\e[0m'
else
	_C_RED=''
	_C_GREEN=''
	_C_YELLOW=''
	_C_OFF=''
fi
info() { printf '%s\n' "$*"; }
ok() { printf '%s%s%s\n' "$_C_GREEN" "$*" "$_C_OFF"; }
warn() { printf '%sUWAGA: %s%s\n' "$_C_YELLOW" "$*" "$_C_OFF" >&2; }
err() { printf '%sBLAD: %s%s\n' "$_C_RED" "$*" "$_C_OFF" >&2; }
die() {
	err "$*"
	exit 1
}

need_cmd() { command -v "$1" >/dev/null 2>&1 || die "brak polecenia '$1'. ${2:-}"; }

# --- ports and processes -----------------------------------------------------------------
# is_listening PORT - true if something listens on the TCP port. Uses ss (iproute2); without it
# falls back to a connection attempt via bash /dev/tcp (only sees listeners reachable on 127.0.0.1).
is_listening() {
	if command -v ss >/dev/null 2>&1; then
		ss -Hltn "sport = :$1" 2>/dev/null | grep -q .
	else
		(exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null
	fi
}

# listener_pids PORT - PIDs listening on the port, one per line (empty if none or not visible:
# ss shows owners only for processes of the current user).
listener_pids() {
	command -v ss >/dev/null 2>&1 || return 0
	ss -Hltnp "sport = :$1" 2>/dev/null | grep -o 'pid=[0-9]*' | cut -d= -f2 | sort -u || true
}

proc_cwd() { readlink "/proc/$1/cwd" 2>/dev/null || true; }

# in_root PID - true if the process works in this project directory (or a subdirectory of it,
# except git worktrees under .claude/worktrees, which are separate checkouts).
in_root() {
	local cwd
	cwd="$(proc_cwd "$1")"
	[ "$cwd" = "$ROOT" ] && return 0
	[[ "$cwd" == "$ROOT"/* ]] && [[ "$cwd" != "$ROOT"/.claude/worktrees/* ]]
}

proc_field() { awk -v k="$2:" '$1 == k { print $2 }' "/proc/$1/status" 2>/dev/null || true; }
proc_sid() { ps -o sid= -p "$1" 2>/dev/null | tr -d ' ' || true; }
proc_pgid() { ps -o pgid= -p "$1" 2>/dev/null | tr -d ' ' || true; }
proc_cmdline() { tr '\0\n' '  ' <"/proc/$1/cmdline" 2>/dev/null | tr -s ' ' || true; }
proc_cmd() { proc_cmdline "$1" | cut -c1-80; } # shortened, for messages
proc_argv0() { head -z -n 1 "/proc/$1/cmdline" 2>/dev/null | tr -d '\0' || true; }

# lan_ips - IPv4 addresses of this machine (without loopback and link-local), one per line.
lan_ips() {
	ip -4 -o addr show scope global 2>/dev/null | awk '{ print $4 }' | cut -d/ -f1 | grep -v '^169\.254\.' || true
}

# open_browser URL - opens the URL in a graphical session (like start.bat); NO_BROWSER=1 disables it.
open_browser() {
	[ -z "${NO_BROWSER:-}" ] || return 0
	[ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ] || return 0
	command -v xdg-open >/dev/null 2>&1 || return 0
	xdg-open "$1" >/dev/null 2>&1 &
	disown 2>/dev/null || true
}

# --- compose -----------------------------------------------------------------------------
# compose ARGS... - docker-compose talking to the rootless Podman socket (DOCKER_HOST), or
# `podman compose` when docker-compose is not installed. Runs in the project root.
compose() {
	local sock="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}/podman/podman.sock"
	if command -v docker-compose >/dev/null 2>&1; then
		if [ -z "${DOCKER_HOST:-}" ] && [ -S "$sock" ]; then
			export DOCKER_HOST="unix://$sock"
		fi
		(cd "$ROOT" && docker-compose "$@")
	elif command -v podman >/dev/null 2>&1; then
		(cd "$ROOT" && podman compose "$@")
	else
		die 'brak docker-compose i podman. Zainstaluj pakiet docker-compose albo podman.'
	fi
}

# --- container profile ---------------------------------------------------------------------
# container_env_file - prints the env file for compose in container mode (same rule as start.bat):
#   .env with COMPOSE_FILE (a production directory, SKRYPTY/container/install.sh) -> .env;
#   otherwise .env.container, a local profile created on first use: the app only on
#   http://localhost:7228 (127.0.0.1), no Tailscale, own project and volume. The dev .env stays untouched.
container_env_file() {
	local f="$ROOT/.env.container"
	if [ -f "$ROOT/.env" ] && grep -q '^COMPOSE_FILE=' "$ROOT/.env"; then
		printf '%s' "$ROOT/.env"
		return
	fi
	if [ ! -f "$f" ]; then
		(
			umask 077
			cat >"$f" <<'ENV_EOF'
# Marginalia - local container profile (SKRYPTY/start.sh container, start.bat docker).
# Only http://localhost:7228 on this computer; production with Tailscale: SKRYPTY/container/install.sh.
COMPOSE_PROJECT_NAME=marginalia-local
COMPOSE_FILE=docker-compose.yml:docker-compose.localport.yml
MARGINALIA_IMAGE=localhost/marginalia
MARGINALIA_IMAGE_TAG=prod
MARGINALIA_HOST_PORT=7228
ORIGIN=http://localhost:7228
COOKIE_SECURE=false
TZ=Europe/Warsaw
TS_AUTHKEY=
ENV_EOF
		)
		info "Utworzono lokalny profil kontenera: $f (http://localhost:7228)" >&2
	fi
	printf '%s' "$f"
}

# container_compose ARGS... - compose with the env file chosen above.
container_compose() {
	local envf
	envf="$(container_env_file)"
	compose --env-file "$envf" "$@"
}

# container_url - ORIGIN from the chosen env file.
container_url() { sed -n 's/^ORIGIN=//p' "$(container_env_file)" | tail -n 1; }
