#!/usr/bin/env bash
# Stops Marginalia (Linux counterpart of stop.bat).
#   SKRYPTY/stop.sh             - stops the dev server on port 7227 (with its child processes)
#   SKRYPTY/stop.sh container [--no-backup]
#                               - database backup (container/backup.sh), then compose down (same env
#                                 file as start.sh container; volumes stay). A failed backup does not
#                                 keep the app running, but the exit code is 1 (ADR-031)
# Dev mode touches only processes working in this project directory: the session started by
# start.sh and the process group of whatever listens on 7227. Other programs are never stopped.
# SIGTERM, up to 10 s of waiting, then SIGKILL.
set -euo pipefail

# shellcheck source=SKRYPTY/lib.sh
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

stop_container() {
	local envf ids backup=1 failed=0
	case "${1:-}" in
	'') ;;
	--no-backup) backup=0 ;;
	*)
		err "Nieznany parametr: $1."
		info 'Uzycie: SKRYPTY/stop.sh container [--no-backup]'
		exit 1
		;;
	esac
	envf="$(container_env_file)"
	ids="$(container_compose ps -a -q)" || die 'docker-compose nie odpowiada (gniazdo Podmana?).'
	if [ -z "$ids" ]; then
		ok 'Marginalia nie dziala (brak kontenerow).'
		return
	fi
	if [ "$backup" = 1 ]; then
		info 'Kopia bazy przed zatrzymaniem...'
		MARGINALIA_ENV_FILE="$envf" "$ROOT/SKRYPTY/container/backup.sh" || failed=1
	fi
	info "Zatrzymuje kontenery Marginalii ($(basename "$envf"): compose down, dane zostaja)..."
	container_compose down || die 'compose down nie powiodlo sie.'
	if [ "$failed" = 1 ]; then
		err 'Marginalia zatrzymana, ale kopia bazy sie nie udala (szczegoly wyzej).'
		info "Ponow kopie (dziala tez przy zatrzymanej aplikacji): MARGINALIA_ENV_FILE=$envf SKRYPTY/container/backup.sh"
		exit 1
	fi
	ok 'Marginalia zatrzymana.'
}

stop_dev() {
	local -A targets=() ancestors=()
	local a pid sid pgid leader cmd foreign='' alive i

	# Never stop this script or its parents (e.g. a shell started from the project directory).
	a=$$
	while [[ "$a" =~ ^[0-9]+$ ]] && [ "$a" -gt 1 ]; do
		ancestors[$a]=1
		a="$(proc_field "$a" PPid)"
	done

	add() {
		local p="$1"
		[ -n "${ancestors[$p]:-}" ] && return 0
		[ -d "/proc/$p" ] || return 0
		in_root "$p" || return 0
		targets[$p]=1
	}
	add_all() {
		local p
		while read -r p; do
			[ -n "$p" ] && add "$p"
		done < <(pgrep "$1" "$2" 2>/dev/null || true)
	}

	# 1. Session started by start.sh (its leader is the session ID). The leader must still work in
	#    this project, otherwise the PID was reused by an unrelated program.
	if [ -f "$DEV_PID_FILE" ]; then
		leader="$(cat "$DEV_PID_FILE" 2>/dev/null || true)"
		if [[ "$leader" =~ ^[0-9]+$ ]] && [ "$leader" -gt 1 ] && in_root "$leader" &&
			[ "$(proc_sid "$leader")" = "$leader" ]; then
			add_all -s "$leader"
		fi
	fi

	# 2. Whatever listens on the dev port: its process group (pnpm dev started by hand in a terminal
	#    has its own job group; the terminal shell is in another group and stays untouched).
	while read -r pid; do
		[ -n "$pid" ] || continue
		if ! in_root "$pid"; then
			foreign="$pid"
			continue
		fi
		sid="$(proc_sid "$pid")"
		pgid="$(proc_pgid "$pid")"
		if [ -n "$sid" ] && [ "$sid" = "$pgid" ] && in_root "$sid"; then
			add_all -s "$sid"
		elif [ -n "$pgid" ] && [ "$pgid" != "$(proc_pgid $$)" ]; then
			add_all -g "$pgid"
		fi
		add "$pid"
		# pnpm parents of the listener (pnpm dev -> node vite), up to the first process that is not
		# a pnpm/node program (e.g. the terminal shell, which is never stopped).
		a="$(proc_field "$pid" PPid)"
		while [[ "$a" =~ ^[0-9]+$ ]] && [ "$a" -gt 1 ] && in_root "$a" &&
			[[ "$(proc_argv0 "$a")" =~ (^|/)(pnpm|pnpm\.c?js|node|nodejs)$ ]] &&
			[[ "$(proc_cmdline "$a")" =~ (^|[ /])(pnpm|vite)([ .]|$) ]]; do
			add "$a"
			a="$(proc_field "$a" PPid)"
		done
	done < <(listener_pids "$DEV_PORT")

	if [ "${#targets[@]}" -eq 0 ]; then
		rm -f "$DEV_PID_FILE"
		if [ -n "$foreign" ] || is_listening "$DEV_PORT"; then
			err "Port $DEV_PORT jest zajety przez proces spoza katalogu projektu${foreign:+ (PID $foreign, katalog $(proc_cwd "$foreign"))}."
			info 'Tego procesu stop.sh nie zatrzymuje. Sprawdz: ss -ltnp'
			exit 1
		fi
		info "Marginalia nie dziala (port $DEV_PORT wolny)."
		exit 0
	fi

	for pid in "${!targets[@]}"; do
		cmd="$(proc_cmd "$pid")"
		# A child may already be gone after its parent got SIGTERM; report only real kills.
		if kill -TERM "$pid" 2>/dev/null; then
			info "Zatrzymuje proces $pid: $cmd"
		fi
	done

	for ((i = 0; i < 20; i++)); do
		alive=0
		for pid in "${!targets[@]}"; do
			if kill -0 "$pid" 2>/dev/null; then
				alive=1
				break
			fi
		done
		[ "$alive" = 0 ] && break
		sleep 0.5
	done
	for pid in "${!targets[@]}"; do
		if kill -0 "$pid" 2>/dev/null; then
			kill -KILL "$pid" 2>/dev/null && warn "Proces $pid nie zakonczyl sie w 10 s - SIGKILL."
		fi
	done
	rm -f "$DEV_PID_FILE"

	# The port is released shortly after the process dies.
	for ((i = 0; i < 10; i++)); do
		is_listening "$DEV_PORT" || break
		sleep 0.5
	done
	if is_listening "$DEV_PORT"; then
		err "Port $DEV_PORT nadal zajety. Sprawdz: ss -ltnp"
		exit 1
	fi
	ok 'Marginalia zatrzymana.'
}

case "${1:-}" in
'') stop_dev ;;
container | docker) stop_container "${2:-}" ;;
-h | --help)
	sed -n '2,10p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
	exit 0
	;;
*)
	err "Nieznany tryb: $1."
	info 'Uzycie: SKRYPTY/stop.sh [container [--no-backup]]'
	exit 1
	;;
esac
