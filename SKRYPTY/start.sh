#!/usr/bin/env bash
# Starts Marginalia (Linux counterpart of start.bat).
#   SKRYPTY/start.sh             - dev server (pnpm dev) on port 7227, all interfaces (LAN), in the background
#   SKRYPTY/start.sh container   - compose stack: .env with COMPOSE_FILE (production directory), else
#                                  the local profile .env.container (created, http://localhost:7228)
# The dev server uses data/marginalia.db, the container its own named volume, so both may run.
# Dev server log and PID: ${XDG_STATE_HOME:-~/.local/state}/marginalia/dev.log, dev.pid.
# Stop with SKRYPTY/stop.sh [container]. NO_BROWSER=1 skips opening the browser.
set -euo pipefail

# shellcheck source=SKRYPTY/lib.sh
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

usage() { info 'Uzycie: SKRYPTY/start.sh [container]'; }

start_container() {
	local url envf image
	envf="$(container_env_file)"
	url="$(container_url)"
	image="$(sed -n 's/^MARGINALIA_IMAGE=//p' "$envf" | tail -n 1):$(sed -n 's/^MARGINALIA_IMAGE_TAG=//p' "$envf" | tail -n 1)"
	if [ "$image" != ':' ] && command -v podman >/dev/null 2>&1 && ! podman image exists "$image"; then
		info "Brak obrazu $image - buduje (SKRYPTY/container/build-image.sh)..."
		"$ROOT/SKRYPTY/container/build-image.sh" || die 'budowa obrazu nie powiodla sie.'
	fi
	info "Uruchamiam kontenery Marginalii ($(basename "$envf"): compose down + up -d --no-build)..."
	# down first: Podman cannot recreate the `net` container while others share its network (ADR-029).
	container_compose down || die 'compose down nie powiodlo sie.'
	container_compose up -d --no-build || die 'compose up nie powiodlo sie.'
	ok 'Kontenery Marginalii uruchomione.'
	info "  Adres: ${url:-ORIGIN z $envf}"
	info '  Pierwsze konto: podman exec -it <projekt>-app-1 node scripts/create-user.ts'
	info '  Zatrzymanie: SKRYPTY/stop.sh container'
	[ -z "$url" ] || open_browser "$url"
}

start_dev() {
	local url="http://localhost:$DEV_PORT" pid ip started=0 i

	if is_listening "$DEV_PORT"; then
		# Visible listeners all outside the project = another program holds the port.
		local mine=0 other=''
		while read -r pid; do
			[ -n "$pid" ] || continue
			if in_root "$pid"; then mine=1; else other="$pid"; fi
		done < <(listener_pids "$DEV_PORT")
		if [ "$mine" = 0 ] && [ -n "$other" ]; then
			err "Port $DEV_PORT jest zajety przez inny program (PID $other, katalog $(proc_cwd "$other"))."
			exit 1
		fi
		info "Marginalia juz dziala na porcie $DEV_PORT: $url"
		open_browser "$url"
		exit 0
	fi
	need_cmd pnpm 'Zainstaluj pnpm (corepack enable albo pakiet pnpm).'
	need_cmd setsid 'Brak setsid (pakiet util-linux).'
	cd "$ROOT"

	if [ ! -d node_modules ]; then
		info 'Brak node_modules - uruchamiam pnpm install...'
		pnpm install || die 'pnpm install nie powiodlo sie.'
	fi

	mkdir -p "$STATE_DIR"
	info 'Uruchamiam serwer deweloperski Marginalii...'
	# setsid: own session (leader PID = session ID), detached from this terminal; stop.sh stops the
	# whole session. The port comes from vite.config.ts (7227, strictPort).
	setsid pnpm dev --host 0.0.0.0 >"$DEV_LOG" 2>&1 </dev/null &
	pid=$!
	printf '%s\n' "$pid" >"$DEV_PID_FILE"

	# Wait up to 60 s for the port; a server that died ends the wait at once.
	for ((i = 0; i < 120; i++)); do
		if is_listening "$DEV_PORT"; then
			started=1
			break
		fi
		kill -0 "$pid" 2>/dev/null || break
		sleep 0.5
	done

	if [ "$started" != 1 ]; then
		if kill -0 "$pid" 2>/dev/null; then
			err "Serwer nie wystartowal w ciagu 60 s (proces $pid nadal dziala, zatrzymaj: SKRYPTY/stop.sh)."
		else
			err 'Serwer zakonczyl dzialanie przed otwarciem portu.'
			rm -f "$DEV_PID_FILE"
		fi
		info "Koniec logu ($DEV_LOG):"
		tail -n 20 "$DEV_LOG" >&2 || true
		exit 1
	fi

	ok "Marginalia dziala: $url"
	while IFS= read -r ip; do
		[ -n "$ip" ] && info "  W sieci: http://$ip:$DEV_PORT"
	done < <(lan_ips)
	info "  Log: $DEV_LOG"
	info '  Zatrzymanie: SKRYPTY/stop.sh'
	open_browser "$url"
}

case "${1:-}" in
'') start_dev ;;
container | docker) start_container ;;
-h | --help)
	sed -n '2,8p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
	exit 0
	;;
*)
	err "Nieznany tryb: $1."
	usage
	exit 1
	;;
esac
