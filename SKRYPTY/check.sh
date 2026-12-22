#!/usr/bin/env bash
# Full check, the same locally and in CI. The last line is OK or BŁĄD.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
trap 'echo "BŁĄD: check: nie przeszło" >&2' ERR
# Project state files (HANDOFF, TESTS-*, project.yml) first, then the code.
if [[ -f .claude/tools/project.py ]]; then python3 .claude/tools/project.py check; fi
pnpm check
pnpm lint
pnpm test
echo "OK: check: wszystko przeszło"
