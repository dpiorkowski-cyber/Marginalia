#!/usr/bin/env bash
# Integration test (build machine, needs podman, docker-compose, the image localhost/marginalia:prod and
# network access for the Tailscale image): the app and the Tailscale sidecar must share one network
# namespace also after the app container alone restarts (crash, restart: unless-stopped, update).
# Uses a fake TS_AUTHKEY: the sidecar never joins a tailnet, the test only checks that it still
# reaches the app at 127.0.0.1:7228 (the address Tailscale Serve proxies to). Also update.sh to a
# rebuilt image (containers recreated) and to a broken image (automatic rollback). The :prod tag is
# put back at the end.
# Usage: SKRYPTY/tests/container-netns.test.sh
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
WORK="$(mktemp -d)"
PROJECT=marginalia-nstest
export ASSUME_YES=1 MARGINALIA_TAILSCALE=1 MARGINALIA_TS_AUTHKEY=tskey-auth-fake-INVALID \
	MARGINALIA_TAILNET=example.ts.net MARGINALIA_LOCALPORT=7292

pass() { printf '[PASS] %s\n' "$*"; }
fail() {
	printf '[FAIL] %s\n' "$*" >&2
	exit 1
}
cleanup() {
	(cd "$WORK" && bash -c '. SKRYPTY/container/common.sh; check_runtime; compose down -v' >/dev/null 2>&1) || true
	cd /
	rm -rf "$WORK"
}
trap cleanup EXIT

podman image exists localhost/marginalia:prod || fail "brak obrazu (SKRYPTY/container/build-image.sh)"
cp -R "$REPO/docker-compose.yml" "$REPO/docker-compose.tailscale.yml" "$REPO/docker-compose.localport.yml" \
	"$REPO/deploy" "$WORK/"
mkdir -p "$WORK/SKRYPTY"
cp -R "$REPO/SKRYPTY/container" "$WORK/SKRYPTY/"
sed -i "s/^COMPOSE_PROJECT_NAME=.*/COMPOSE_PROJECT_NAME=$PROJECT/" "$WORK/deploy/prod.env.example"
cd "$WORK"
SKRYPTY/container/install.sh >install.log 2>&1 || {
	cat install.log
	fail "install.sh"
}

app="$PROJECT-app-1"
ts="$PROJECT-tailscale-1"
# The sidecar with a fake key restarts in a loop, so its PID can be 0 for a moment: retry.
netns() {
	local i pid ns
	for ((i = 0; i < 40; i++)); do
		pid="$(podman inspect --format '{{.State.Pid}}' "$1" 2>/dev/null || echo 0)"
		if [ "${pid:-0}" -gt 0 ] && ns="$(readlink "/proc/$pid/ns/net" 2>/dev/null)"; then
			printf '%s' "$ns"
			return 0
		fi
		sleep 0.25
	done
	return 1
}
via_sidecar() { podman exec "$ts" wget -qO- -T 5 http://127.0.0.1:7228/healthz 2>/dev/null; }
wait_sidecar() {
	local i
	for ((i = 0; i < 60; i++)); do
		[ "$(podman inspect --format '{{.State.Running}}' "$ts" 2>/dev/null)" = true ] && via_sidecar >/dev/null && return 0
		sleep 1
	done
	return 1
}

wait_sidecar || fail "sidecar nie widzi aplikacji po instalacji"
[ "$(netns "$app")" = "$(netns "$ts")" ] || fail "rozne przestrzenie sieciowe po instalacji"
curl -sf http://127.0.0.1:7292/healthz >/dev/null || fail "port 127.0.0.1:7292 po instalacji"
pass "instalacja: wspolna przestrzen sieciowa $(netns "$app"), port lokalny dziala"

podman restart -t 5 "$app" >/dev/null
bash -c '. SKRYPTY/container/common.sh; wait_healthy '"$app"' 90' || fail "app nie wstala po restarcie"
[ "$(netns "$app")" = "$(netns "$ts")" ] || fail "po restarcie app: app $(netns "$app"), tailscale $(netns "$ts")"
wait_sidecar || fail "po restarcie app sidecar nie widzi aplikacji na 127.0.0.1:7228"
curl -sf http://127.0.0.1:7292/healthz >/dev/null || fail "port 127.0.0.1:7292 po restarcie app"
pass "restart samego app: ta sama przestrzen sieciowa, sidecar widzi aplikacje, port lokalny dziala"

# Crash: the main process is killed, restart: unless-stopped brings the container back.
podman kill "$app" >/dev/null
podman start "$app" >/dev/null 2>&1 || true
bash -c '. SKRYPTY/container/common.sh; wait_healthy '"$app"' 90' || fail "app nie wstala po awarii"
[ "$(netns "$app")" = "$(netns "$ts")" ] || fail "po awarii app: rozne przestrzenie sieciowe"
wait_sidecar || fail "po awarii app sidecar nie widzi aplikacji"
pass "awaria app (kill + start): sidecar nadal widzi aplikacje"

# A new image (different id): `up -d` alone would fail with "has dependent containers".
base_id="$(podman image inspect --format '{{.Id}}' localhost/marginalia:prod)"
restore_base() {
	podman tag "$base_id" localhost/marginalia:prod
	podman rmi localhost/marginalia:prod-prev >/dev/null 2>&1 || true
	for t in $(podman images --format '{{.Tag}}' localhost/marginalia | grep '^prod-failed-'); do
		podman rmi "localhost/marginalia:$t" >/dev/null 2>&1 || true
	done
}
trap 'cleanup; restore_base' EXIT
printf 'FROM %s\nLABEL test.rebuild=%s\n' "$base_id" "$(date +%s%N)" |
	podman build --format docker -q -t localhost/marginalia:prod - >/dev/null
new_id="$(podman image inspect --format '{{.Id}}' localhost/marginalia:prod)"
SKRYPTY/container/update.sh >update.log 2>&1 || {
	cat update.log
	fail "update.sh"
}
[ "$(podman inspect --format '{{.Image}}' "$app")" = "$new_id" ] || fail "app nie dziala na nowym obrazie"
podman image exists localhost/marginalia:prod-prev || fail "brak :prod-prev"
wait_sidecar || fail "po update.sh sidecar nie widzi aplikacji"
[ "$(netns "$app")" = "$(netns "$ts")" ] || fail "po update.sh rozne przestrzenie sieciowe"
pass "update.sh na nowy obraz: kontenery odtworzone, sidecar widzi aplikacje"

# A broken image: automatic rollback to the image that ran before, database from the backup.
podman exec "$app" node -e "new (require('better-sqlite3'))('/app/data/marginalia.db').prepare(\"INSERT INTO tags (name) VALUES ('before-broken-update')\").run()"
printf 'FROM %s\nENTRYPOINT ["sh", "-c", "echo broken; exit 1"]\n' "$new_id" |
	podman build --format docker -q -t localhost/marginalia:prod - >/dev/null
if SKRYPTY/container/update.sh >broken.log 2>&1; then
	cat broken.log
	fail "update.sh na zepsuty obraz zwrocil 0"
fi
grep -q 'aktualizacja wycofana' broken.log || {
	cat broken.log
	fail "brak wycofania"
}
[ "$(podman inspect --format '{{.Image}}' "$app")" = "$new_id" ] || fail "po wycofaniu app nie dziala na poprzednim obrazie"
[ "$(podman image inspect --format '{{.Id}}' localhost/marginalia:prod)" = "$new_id" ] || fail ":prod nie wrocil"
grep -q '^prod-failed-' <<<"$(podman images --format '{{.Tag}}' localhost/marginalia)" || fail "brak :prod-failed-*"
n="$(podman exec "$app" node -e "console.log(new (require('better-sqlite3'))('/app/data/marginalia.db').prepare(\"SELECT count(*) n FROM tags WHERE name='before-broken-update'\").get().n)")"
[ "$n" = 1 ] || { cat broken.log; fail "baza po wycofaniu bez danych sprzed aktualizacji (n=$n)"; }
wait_sidecar || fail "po wycofaniu sidecar nie widzi aplikacji"
pass "update.sh na zepsuty obraz: wycofanie obrazu, baza z kopii, sidecar widzi aplikacje"
echo "Wszystkie testy przeszly."
