#!/usr/bin/env bash
# Integration test (build machine, needs fish, podman, docker-compose and the image localhost/marginalia:prod)
# of the backup made on every stop (ADR-031): `marginalia stop` (fish), SKRYPTY/stop.sh container
# (production .env and the local profile .env.container), backup.sh with the app stopped (changed and
# unchanged database), a failed backup, a new empty volume (older copies on the host must stay),
# update.sh of a stopped app. Four independent parts run at the same time, each with its own project
# marginalia-stoptest-<part>, port 7392-7395 and image repo; everything is removed at the end.
# Usage: SKRYPTY/tests/backup-on-stop.test.sh [stop|failure|retention|local]
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PART="${1:-}"
if [ -z "$PART" ]; then
	logs="$(mktemp -d)"
	trap 'rm -rf "$logs"' EXIT
	for p in stop failure retention local; do
		{ "${BASH_SOURCE[0]}" "$p" >"$logs/$p" 2>&1 && : >"$logs/$p.ok"; } &
	done
	wait
	bad=0
	for p in stop failure retention local; do
		echo "== $p"
		cat "$logs/$p"
		[ -e "$logs/$p.ok" ] || bad=1
	done
	[ "$bad" = 0 ] || {
		echo "Nie wszystkie testy przeszly." >&2
		exit 1
	}
	echo "Wszystkie testy zaliczone."
	exit 0
fi
case "$PART" in stop) PORT=7392 ;; failure) PORT=7393 ;; retention) PORT=7394 ;; local) PORT=7395 ;; *)
	echo "Nieznana czesc: $PART" >&2
	exit 1
	;;
esac
WORK="$(mktemp -d)"
PROJECT="marginalia-stoptest-$PART"
TESTIMG="localhost/$PROJECT"
export NO_BROWSER=1
MIRROR="$WORK/mirror"

pass() { printf '[PASS] %s\n' "$*"; }
fail() {
	printf '[FAIL] %s\n' "$*" >&2
	exit 1
}
cleanup() {
	podman ps -a -q --filter "label=com.docker.compose.project=$PROJECT" | xargs -r podman rm -f -t 0 --depend >/dev/null 2>&1 || true
	podman volume rm "${PROJECT}_data" >/dev/null 2>&1 || true
	podman network rm "${PROJECT}_default" >/dev/null 2>&1 || true
	podman images --format '{{.Repository}}:{{.Tag}}' | grep "^$TESTIMG:" | xargs -r podman rmi >/dev/null 2>&1 || true
	chmod -R u+w "$WORK"
	rm -rf "$WORK"
}
trap cleanup EXIT

for c in fish podman docker-compose; do command -v "$c" >/dev/null || fail "brak $c"; done
podman image exists localhost/marginalia:prod || fail "brak obrazu (SKRYPTY/container/build-image.sh)"
podman tag localhost/marginalia:prod "$TESTIMG:prod"

PROD="$WORK/prod"
mkdir -p "$PROD" "$MIRROR"
git -C "$REPO" ls-files -z docker-compose.yml docker-compose.tailscale.yml docker-compose.localport.yml deploy SKRYPTY |
	(cd "$REPO" && xargs -0 tar -c) | tar -x -C "$PROD"
sed 's/{{"{{"}}/{{/g; s/{{"}}"}}/}}/g' "$REPO/deploy/pc/marginalia.fish.tmpl" >"$WORK/marginalia.fish"
env_file() { # FILE
	cat >"$1" <<ENV
COMPOSE_PROJECT_NAME=$PROJECT
COMPOSE_FILE=docker-compose.yml:docker-compose.localport.yml
MARGINALIA_IMAGE=$TESTIMG
MARGINALIA_IMAGE_TAG=prod
MARGINALIA_HOST_PORT=$PORT
ORIGIN=http://localhost:$PORT
COOKIE_SECURE=false
MARGINALIA_BACKUP_MIRROR=$MIRROR
ENV
	chmod 600 "$1"
}
env_file "$PROD/.env"

# m ARGS... - `marginalia ARGS` in fish; run CMD... - a script. Output in $WORK/out, code in $rc.
m() {
	set +e
	# shellcheck disable=SC2016 # $argv is expanded by fish
	fish -c 'source $argv[1]; set -g MARGINALIA_DIR $argv[2]; marginalia $argv[3..-1]' \
		"$WORK/marginalia.fish" "$PROD" "$@" >"$WORK/out" 2>&1 </dev/null
	rc=$?
	set -e
}
run() {
	set +e
	"$@" >"$WORK/out" 2>&1 </dev/null
	rc=$?
	set -e
}
expect() { # CODE REGEX DESCRIPTION
	if [ "$rc" != "$1" ] || ! grep -qE "$2" "$WORK/out"; then
		cat "$WORK/out" >&2
		fail "$3 (kod $rc, oczekiwany $1, wzorzec: $2)"
	fi
	pass "$3"
}
none_left() { [ -z "$(podman ps -a -q --filter "label=com.docker.compose.project=$PROJECT")" ] || fail "$1: kontenery zostaly"; }
# in_volume SHELL-COMMAND, mark NAME (row in tags), has_mark FILE NAME (0 = there).
in_volume() { podman run --rm --network none --no-healthcheck --entrypoint sh -v "${PROJECT}_data:/app/data" "$TESTIMG:prod" -c "$1"; }
mark() { in_volume "node -e \"new (require('better-sqlite3'))('/app/data/marginalia.db').prepare('INSERT INTO tags (name) VALUES (?)').run('$1')\""; }
has_mark() {
	[ "$(podman run --rm --network none --no-healthcheck --user 0 --entrypoint node -v "$1:/copy.db:ro" "$TESTIMG:prod" -e \
		"const d=new (require('better-sqlite3'))('/copy.db',{readonly:true});console.log(d.prepare('SELECT count(*) n FROM tags WHERE name=?').get('$2').n)")" = 1 ]
}
newest() { find "$MIRROR" -maxdepth 1 -name 'marginalia-*.db' | sort | tail -n 1; }
if [ "$PART" = stop ]; then
# 1. Stop of the running app: backup first, both places.
m start; expect 0 '^OK: start: app healthy' "start"
m stop --foo; expect 2 "^BŁĄD: stop: nieznany parametr '--foo'" "stop: zły parametr, kod 2"
podman exec "$PROJECT-app-1" node -e "new (require('better-sqlite3'))('/app/data/marginalia.db').prepare('INSERT INTO tags (name) VALUES (?)').run('stop-1')"
m stop; expect 0 "^OK: stop: kontenery usunięte.*kopia bazy: marginalia-[0-9]{8}-[0-9]{4}\.db \(w wolumenie i w $MIRROR\)" "stop robi kopię"
none_left stop
has_mark "$(newest)" stop-1 || fail "kopia bez ostatniej zmiany"
pass "kopia po stop zawiera ostatnią zmianę, kontenery usunięte"

# 2. Stopped app: the timer run succeeds; unchanged database = no new copy, changed = new copy.
run "$PROD/SKRYPTY/container/backup.sh"; expect 0 '^Backup (skipped|written)' "backup.sh przy zatrzymanej aplikacji"
run "$PROD/SKRYPTY/container/backup.sh"; expect 0 '^Backup skipped: no changes since marginalia-' "baza bez zmian: bez nowej kopii"
m backup; expect 0 '^OK: backup: bez zmian od marginalia-' "marginalia backup: bez zmian"
mark stop-2
m backup; expect 0 '^OK: backup: marginalia-' "marginalia backup przy zatrzymanej: baza zmieniona, nowa kopia"
has_mark "$(newest)" stop-2 || fail "kopia z wolumenu bez zmiany"
none_left "backup przy zatrzymanej"
[ -z "$(podman ps -a -q --filter "volume=${PROJECT}_data")" ] || fail "kontener pomocniczy zostal"
pass "kopia z wolumenu zawiera zmianę, kontener pomocniczy usunięty"

# 3. Containers left by a PC restart (exited): stop copies the database too.
m start; expect 0 '^OK: start' "ponowny start"
# (the copy of a moment ago becomes an old one, so that this stop has something new to copy)
in_volume "cd /app/data/backups && mv marginalia-*.db marginalia-20200101-0330.db && touch -d 2020-01-01 marginalia-20200101-0330.db"
rm -f "$MIRROR"/marginalia-*.db
podman kill "$PROJECT-app-1" "$PROJECT-net-1" >/dev/null
m stop; expect 0 '^OK: stop: .*kopia bazy: marginalia-' "stop kontenerów po restarcie PC: kopia z wolumenu"
none_left "stop po restarcie"
m stop; expect 0 '^OK: stop: bez zmian' "stop zatrzymanej: bez zmian"

fi

if [ "$PART" = failure ]; then
# 4. A failed backup does not keep the app running and is not silent; --no-backup.
m start; expect 0 '^OK: start' "start przed nieudaną kopią"
mv "$MIRROR" "$WORK/mirror.ok" && : >"$MIRROR"
m stop; expect 1 '^BŁĄD: stop: Marginalia zatrzymana, ale kopia bazy się nie udała' "nieudana kopia: zatrzymana, kod 1"
grep -q 'brak dostepu do .*kopia jest tylko w wolumenie' "$WORK/out" || fail "brak przyczyny"
none_left "stop z nieudaną kopią"
rm "$MIRROR" && mv "$WORK/mirror.ok" "$MIRROR"
run "$PROD/SKRYPTY/start.sh" container; expect 0 '.' "start.sh container"
before="$(in_volume 'ls -l --time-style=full-iso /app/data/backups')"
m stop --no-backup; expect 0 'kopia bazy: pominięta' "stop --no-backup"
[ "$before" = "$(in_volume 'ls -l --time-style=full-iso /app/data/backups')" ] || fail "--no-backup zrobil kopie"

# 5. SKRYPTY/stop.sh container: production .env.
run "$PROD/SKRYPTY/start.sh" container; expect 0 '.' "start.sh container"
run "$PROD/SKRYPTY/stop.sh" container --foo; expect 1 'Nieznany parametr' "stop.sh: zły parametr"
run "$PROD/SKRYPTY/stop.sh" container; expect 0 '^Backup written' "stop.sh container robi kopię"
none_left stop.sh
run "$PROD/SKRYPTY/stop.sh" container; expect 0 'nie dziala' "stop.sh zatrzymanej"

# 6. update.sh of a stopped app: with a backup (the automatic undo needs it).
mark stop-3
run "$PROD/SKRYPTY/container/update.sh" --yes; expect 0 '^Backup written' "update.sh zatrzymanej aplikacji robi kopię"
has_mark "$(newest)" stop-3 || fail "kopia przed aktualizacja bez zmiany"

fi

if [ "$PART" = retention ]; then
# 7. New, empty volume (lost data, another project name): older copies on the host stay.
for d in 20201101 20201102 20201103; do : >"$MIRROR/marginalia-$d-0330.db"; done
: >"$MIRROR/notatka.txt"
run "$PROD/SKRYPTY/container/backup.sh"; expect 1 "brak wolumenu ${PROJECT}_data" "bez wolumenu: błąd, wolumen nie powstaje"
podman volume exists "${PROJECT}_data" && fail "backup.sh utworzyl wolumen"
m start; expect 0 '^OK: start' "start z pustym wolumenem"
m stop; expect 0 '^OK: stop' "stop z pustym wolumenem"
for d in 20201101 20201102 20201103; do [ -f "$MIRROR/marginalia-$d-0330.db" ] || fail "stara kopia $d skasowana"; done
[ -f "$MIRROR/notatka.txt" ] || fail "cudzy plik skasowany"
pass "nowy pusty wolumen nie kasuje starszych kopii na hoście"

# 8. Retention on the host: 14 days and 12 months.
for i in $(seq -w 1 28); do : >"$MIRROR/marginalia-202011$i-0330.db"; done
for y in 2018 2019; do for i in $(seq -w 1 12); do : >"$MIRROR/marginalia-$y${i}15-0330.db"; done; done
mark stop-4
run "$PROD/SKRYPTY/container/backup.sh"; expect 0 'usuniete wg retencji: [1-9]' "retencja na hoście"
# Today + 13 days of November 2020 (28..16), then months: these two (already kept) and 10 of 2019.
n="$(find "$MIRROR" -name 'marginalia-*.db' | wc -l)"
[ "$n" = 24 ] || { ls "$MIRROR" >&2; fail "kopii na hoscie: $n, oczekiwane 24"; }
pass "retencja na hoście: 14 dni i 12 miesięcy"

fi

if [ "$PART" = local ]; then
# 9. Local profile (.env.container): backup.sh works on the project of that file.
mkdir "$WORK/local"
cp -R "$PROD/." "$WORK/local/"
rm "$WORK/local/.env"
env_file "$WORK/local/.env.container"
sed -i '/^MARGINALIA_BACKUP_MIRROR=/d' "$WORK/local/.env.container"
run "$WORK/local/SKRYPTY/start.sh" container; expect 0 '.' "profil lokalny: start"
run "$WORK/local/SKRYPTY/stop.sh" container; expect 0 '^Backup written' "profil lokalny: stop robi kopię"
compgen -G "$WORK/local/backups/marginalia-*.db" >/dev/null || fail "profil lokalny: brak kopii w backups/"
none_left "profil lokalny"
fi
