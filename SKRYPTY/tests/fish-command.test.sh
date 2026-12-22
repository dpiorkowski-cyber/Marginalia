#!/usr/bin/env bash
# Integration test (build machine, needs fish, podman, docker-compose, the image localhost/marginalia:prod
# and the image docker.io/tailscale/tailscale:stable) of the `marginalia` fish function
# (deploy/pc/marginalia.fish.tmpl). The template is rendered with chezmoi (or by replacing the
# escapes with sed when chezmoi is missing), checked with `fish -n` and run against a throwaway
# production directory (own project name, port 7391, own image repo localhost/marginalia-fishtest,
# no tailnet login). Checks messages and exit codes: start from stopped, start when running (no
# restart), restart of one service and of all, restart policy, status, url, backup, restore,
# update --local, rollback, stop, error paths. Containers, volumes and test images are removed.
# Usage: SKRYPTY/tests/fish-command.test.sh
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
WORK="$(mktemp -d)"
PROJECT=marginalia-fishtest
TESTIMG=localhost/marginalia-fishtest
PORT=7391

pass() { printf '[PASS] %s\n' "$*"; }
fail() {
	printf '[FAIL] %s\n' "$*" >&2
	exit 1
}
cleanup() {
	podman ps -a -q --filter "label=com.docker.compose.project=$PROJECT" | xargs -r podman rm -f --depend >/dev/null 2>&1 || true
	podman volume rm "${PROJECT}_data" "${PROJECT}_tailscale-state" >/dev/null 2>&1 || true
	podman network rm "${PROJECT}_default" >/dev/null 2>&1 || true
	podman images --format '{{.Repository}}:{{.Tag}}' | grep "^$TESTIMG:" | xargs -r podman rmi >/dev/null 2>&1 || true
	rm -rf "$WORK"
}
trap cleanup EXIT

for c in fish podman docker-compose; do command -v "$c" >/dev/null || fail "brak $c"; done
podman image exists localhost/marginalia:prod || fail "brak obrazu (SKRYPTY/container/build-image.sh)"

# 1. Render + syntax.
if command -v chezmoi >/dev/null; then
	chezmoi execute-template <"$REPO/deploy/pc/marginalia.fish.tmpl" >"$WORK/marginalia.fish"
else
	sed 's/{{"{{"}}/{{/g; s/{{"}}"}}/}}/g' "$REPO/deploy/pc/marginalia.fish.tmpl" >"$WORK/marginalia.fish"
fi
grep -q '{{"' "$WORK/marginalia.fish" && fail "nierozwinięte ucieczki chezmoi"
fish -n "$WORK/marginalia.fish" || fail "fish -n"
pass "szablon: render i fish -n"

# 2. Throwaway production directory (extracted repo + .env).
PROD="$WORK/prod"
mkdir -p "$PROD"
git -C "$REPO" ls-files -z docker-compose.yml docker-compose.tailscale.yml docker-compose.localport.yml deploy SKRYPTY |
	(cd "$REPO" && xargs -0 tar -c) | tar -x -C "$PROD"
podman tag localhost/marginalia:prod "$TESTIMG:prod"
cat >"$PROD/.env" <<EOF
COMPOSE_PROJECT_NAME=$PROJECT
COMPOSE_FILE=docker-compose.yml:docker-compose.tailscale.yml:docker-compose.localport.yml
MARGINALIA_IMAGE=$TESTIMG
MARGINALIA_IMAGE_TAG=prod
MARGINALIA_HOST_PORT=$PORT
ORIGIN=http://localhost:$PORT
COOKIE_SECURE=false
TS_AUTHKEY=
TS_HOSTNAME=$PROJECT
MARGINALIA_BACKUP_MIRROR=$WORK/mirror
EOF
chmod 600 "$PROD/.env"

# m ARGS... - runs `marginalia ARGS` in fish; output in $WORK/out, exit code in $rc.
m() {
	set +e
	# shellcheck disable=SC2016 # $argv is expanded by fish
	fish -c 'source $argv[1]; set -g MARGINALIA_DIR $argv[2]; set -g MARGINALIA_HEALTH_TIMEOUT 120; marginalia $argv[3..-1]' \
		"$WORK/marginalia.fish" "$PROD" "$@" >"$WORK/out" 2>&1 </dev/null
	rc=$?
	set -e
}
# expect CODE REGEX DESCRIPTION
expect() {
	if [ "$rc" != "$1" ] || ! grep -qE "$2" "$WORK/out"; then
		cat "$WORK/out" >&2
		fail "$3 (kod $rc, oczekiwany $1, wzorzec: $2)"
	fi
	pass "$3"
}

m help && expect 0 'marginalia start' "help"
m foo; expect 2 '^BŁĄD: marginalia: nieznane polecenie' "nieznane polecenie: kod 2"
m status; expect 1 '^BŁĄD: status: Marginalia nie działa' "status zatrzymanej: kod 1"
m stop; expect 0 '^OK: stop: bez zmian' "stop zatrzymanej: bez zmian"
m start; expect 0 '^OK: start: app healthy' "start z zatrzymanego"
curl -fsS "http://127.0.0.1:$PORT/healthz" >/dev/null || fail "healthz na 127.0.0.1:$PORT"
for c in net app tailscale; do
	[ "$(podman inspect -f '{{.HostConfig.RestartPolicy.Name}}' "$PROJECT-$c-1")" = on-failure ] || fail "polityka $c"
done
pass "polityka restartu on-failure na wszystkich kontenerach"
id1="$(podman inspect -f '{{.Id}}' "$PROJECT-app-1")"
m start; expect 0 '^OK: start: bez zmian, już działała' "start działającej: bez zmian"
[ "$id1" = "$(podman inspect -f '{{.Id}}' "$PROJECT-app-1")" ] || fail "start działającej odtworzył app"
m status; expect 0 '^OK: status: działa' "status działającej"
m url; expect 1 '^BŁĄD: url:' "url bez logowania do tailnetu: kod 1"
m logs foo; expect 2 '^BŁĄD: logs: nieznana usługa' "logs: zła usługa"
m restart foo; expect 2 '^BŁĄD: restart: nieznana usługa' "restart: zła usługa"
m restart app; expect 0 '^OK: restart: app healthy' "restart app"
m backup; expect 0 '^OK: backup: marginalia-.*\.db' "backup"
ls "$WORK/mirror"/marginalia-*.db >/dev/null || fail "brak kopii w lustrze"
m restore; expect 2 'Najnowsza: marginalia restore' "restore bez pliku: lista kopii"
m restore "$WORK/brak.db"; expect 1 '^BŁĄD: restore: brak pliku' "restore: brak pliku"
# shellcheck disable=SC2012 # file names are marginalia-YYYYMMDD-HHmm.db
m restore "$(ls -t "$WORK/mirror"/marginalia-*.db | head -n 1)" --yes; expect 0 '^OK: restore: baza z' "restore"
# "New version": the same image with another version label (no network, a few seconds).
printf 'FROM localhost/marginalia:prod\nLABEL org.opencontainers.image.version=fishtest-2\n' |
	podman build --format docker -q -t "$TESTIMG:prod" -f - "$WORK" >/dev/null
m update --local --yes; expect 0 '^OK: update: wersja fishtest-2 \(przed: ' "update --local na nową wersję"
m rollback; expect 0 '^OK: rollback: wersja .* \(przed: fishtest-2\)' "rollback"
[ "$(podman inspect -f '{{.HostConfig.RestartPolicy.Name}}' "$PROJECT-app-1")" = on-failure ] || fail "polityka po rollback"
pass "polityka po update/rollback"
# A service removed from COMPOSE_FILE stays in the namespace of net: down must still work.
sed -i 's/^COMPOSE_FILE=.*/COMPOSE_FILE=docker-compose.yml:docker-compose.localport.yml/' "$PROD/.env"
m url; expect 0 "^http://localhost:$PORT\$" "url bez sidecara = ORIGIN"
m restart; expect 0 '^OK: restart: app healthy' "restart całości po zmianie COMPOSE_FILE"
m stop; expect 0 '^OK: stop: kontenery usunięte' "stop"
[ -z "$(podman ps -a -q --filter "label=com.docker.compose.project=$PROJECT")" ] || fail "kontenery po stop"
podman volume exists "${PROJECT}_data" || fail "stop usunął wolumen danych"
pass "po stop: brak kontenerów, wolumen danych został"
podman rmi "$TESTIMG:prod" >/dev/null
m start; expect 1 '^BŁĄD: start: brak obrazu' "start bez obrazu: kod 1"
echo "Wszystkie testy zaliczone."
