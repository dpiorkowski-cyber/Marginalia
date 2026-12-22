#!/usr/bin/env bash
# Marginalia - nightly backup as a systemd user timer (works with linger, without logging in).
# Usage (in the production directory): SKRYPTY/container/backup-timer.sh install|remove|status|run
#   install  writes ~/.config/systemd/user/marginalia-backup.{service,timer} and enables the timer
#            (daily at MARGINALIA_BACKUP_TIME, default 03:30; Persistent: a missed run happens after
#            start; the app does not have to run, backup.sh then copies straight from the volume)
#   remove   disables the timer and removes the units
#   status   timer state, last run and its log
#   run      runs the backup now through systemd (same as the timer)
set -euo pipefail
# shellcheck source=SKRYPTY/container/common.sh
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"

UNIT=marginalia-backup
UNIT_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
TIME="${MARGINALIA_BACKUP_TIME:-03:30}"
usage() { sed -n '2,9p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; }
need_cmd systemctl

case "${1:-}" in
	install)
		[[ "$TIME" =~ ^[0-2][0-9]:[0-5][0-9]$ ]] || die "MARGINALIA_BACKUP_TIME: GG:MM"
		mkdir -p "$UNIT_DIR"
		cat >"$UNIT_DIR/$UNIT.service" <<UNIT_EOF
[Unit]
Description=Marginalia - database backup ($ROOT)

[Service]
Type=oneshot
WorkingDirectory=$ROOT
ExecStart=$ROOT/SKRYPTY/container/backup.sh
UNIT_EOF
		cat >"$UNIT_DIR/$UNIT.timer" <<UNIT_EOF
[Unit]
Description=Marginalia - nightly database backup

[Timer]
OnCalendar=*-*-* $TIME:00
Persistent=true
RandomizedDelaySec=5min

[Install]
WantedBy=timers.target
UNIT_EOF
		systemctl --user daemon-reload
		systemctl --user enable --now "$UNIT.timer"
		ok "Timer wlaczony: codziennie o $TIME"
		systemctl --user list-timers "$UNIT.timer" --no-pager || true
		info "Test teraz: $0 run"
		;;
	remove)
		systemctl --user disable --now "$UNIT.timer" 2>/dev/null || true
		rm -f "$UNIT_DIR/$UNIT.service" "$UNIT_DIR/$UNIT.timer"
		systemctl --user daemon-reload
		ok "Timer usuniety (kopie zostaja)"
		;;
	status)
		systemctl --user list-timers "$UNIT.timer" --no-pager || true
		systemctl --user status "$UNIT.service" --no-pager || true
		;;
	run)
		if ! systemctl --user start "$UNIT.service"; then
			err "backup nie powiodl sie"
			journalctl --user -u "$UNIT.service" -n 20 --no-pager || true
			exit 1
		fi
		ok "Backup wykonany"
		;;
	-h | --help) usage ;;
	*)
		usage
		exit 1
		;;
esac
