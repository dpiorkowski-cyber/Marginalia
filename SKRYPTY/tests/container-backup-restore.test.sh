#!/usr/bin/env bash
# Integration test (build machine, needs podman, docker-compose and the image localhost/marginalia:prod):
# install.sh --yes into a temporary production directory (project marginalia-test, port
# 127.0.0.1:7294), backup.sh with the host mirror, a marker row added after the backup,
# restore-backup.sh of a damaged file (must be refused) and of the backup (marker gone, app healthy,
# previous database kept in pre-restore-*), update.sh with backup, the systemd backup timer
# (install, run, remove - replaces a marginalia-backup timer of this user!), then cleanup (down -v).
# Usage: SKRYPTY/tests/container-backup-restore.test.sh
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
WORK="$(mktemp -d)"
PROJECT=marginalia-test
export ASSUME_YES=1 MARGINALIA_TAILSCALE=0 MARGINALIA_LOCALPORT=7294

pass() { printf '[PASS] %s\n' "$*"; }
fail() {
	printf '[FAIL] %s\n' "$*" >&2
	exit 1
}
cleanup() {
	(cd "$WORK" && bash -c '. SKRYPTY/container/common.sh; check_runtime; compose down -v' >/dev/null 2>&1) || true
	podman rmi "localhost/marginalia:prod-prev" >/dev/null 2>&1 || true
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
curl -sf http://127.0.0.1:7294/healthz >/dev/null || fail "healthz po instalacji"
pass "instalacja od pustej bazy"

app="$PROJECT-app-1"
SKRYPTY/container/backup.sh >backup.log 2>&1 || {
	cat backup.log
	fail "backup.sh"
}
mapfile -t copies < <(ls backups/marginalia-*.db 2>/dev/null)
[ "${#copies[@]}" -eq 1 ] || fail "oczekiwano 1 kopii na hoscie, jest ${#copies[@]}"
pass "backup + kopia na hoscie (${copies[0]})"

sql() { podman exec "$app" node -e "const db=new (require('better-sqlite3'))('/app/data/marginalia.db');$1"; }
sql "db.prepare(\"INSERT INTO tags (name) VALUES ('restore-marker')\").run()"
[ "$(sql "console.log(db.prepare(\"SELECT count(*) n FROM tags WHERE name='restore-marker'\").get().n)")" = 1 ] ||
	fail "znacznik nie zapisany"

printf 'not a database' >broken.db
if SKRYPTY/container/restore-backup.sh broken.db >broken.log 2>&1; then fail "uszkodzony plik przyjety"; fi
[ "$(sql "console.log(db.prepare(\"SELECT count(*) n FROM tags WHERE name='restore-marker'\").get().n)")" = 1 ] ||
	fail "baza zmieniona mimo odrzucenia"
pass "uszkodzony plik odrzucony, baza bez zmian"

SKRYPTY/container/restore-backup.sh "${copies[0]}" >restore.log 2>&1 || {
	cat restore.log
	fail "restore-backup.sh"
}
[ "$(sql "console.log(db.prepare(\"SELECT count(*) n FROM tags WHERE name='restore-marker'\").get().n)")" = 0 ] ||
	fail "znacznik po przywroceniu"
podman exec "$app" sh -c 'ls /app/data/backups/pre-restore-*/marginalia.db' >/dev/null || fail "brak pre-restore"
[ "$(podman exec "$app" stat -c %u /app/data/marginalia.db)" = 1000 ] || fail "wlasciciel bazy != 1000"
curl -sf http://127.0.0.1:7294/healthz >/dev/null || fail "healthz po przywroceniu"
pass "przywrocenie kopii (znacznik zniknal, pre-restore zachowany, uid 1000, healthy)"

SKRYPTY/container/update.sh >update.log 2>&1 || {
	cat update.log
	fail "update.sh"
}
grep -q 'Backup written' update.log || fail "update bez backupu"
pass "update.sh (backup przed aktualizacja)"

if systemctl --user is-system-running >/dev/null 2>&1 || systemctl --user list-units >/dev/null 2>&1; then
	# The timer does not inherit this shell's environment: the mirror directory comes from .env.
	bash -c '. SKRYPTY/container/common.sh; env_set MARGINALIA_BACKUP_MIRROR "$1"' _ "$WORK/mirror-from-env"
	SKRYPTY/container/backup-timer.sh install >timer.log 2>&1 || {
		cat timer.log
		fail "backup-timer.sh install"
	}
	systemctl --user is-enabled marginalia-backup.timer >/dev/null || fail "timer nie wlaczony"
	SKRYPTY/container/backup-timer.sh run >>timer.log 2>&1 || {
		cat timer.log
		fail "backup-timer.sh run"
	}
	compgen -G "$WORK/mirror-from-env/marginalia-*.db" >/dev/null || fail "timer nie uzyl MARGINALIA_BACKUP_MIRROR z .env"
	SKRYPTY/container/backup-timer.sh remove >>timer.log 2>&1
	[ ! -e "${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user/marginalia-backup.timer" ] || fail "timer nie usuniety"
	pass "timer systemd: install, run (kopia w katalogu z .env), remove"
else
	echo "[SKIP] timer systemd (brak systemd --user)"
fi
echo "Wszystkie testy przeszly."
