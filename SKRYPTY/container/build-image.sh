#!/usr/bin/env bash
# Marginalia - build the production image (on the build machine).
# Usage: SKRYPTY/container/build-image.sh [--no-cache] [--tag <extra>] [--arch amd64|arm64]
# Tags: localhost/marginalia:<YYYYmmdd-HHMM>-<sha>[-dirty], :latest and :prod.
# --arch arm64 builds for Mac mini / Raspberry Pi (needs qemu-user-static) and tags only
# :<version>-arm64 (never :prod).
# Moving to the production host (it initiates, the build machine never connects to it):
#   ssh build-host podman save localhost/marginalia:prod | podman load
set -euo pipefail
# shellcheck source=SKRYPTY/container/common.sh
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"

IMAGE_REPO="${MARGINALIA_IMAGE:-$IMAGE_REPO_DEFAULT}"
no_cache=()
extra_tags=()
arch=''

usage() { sed -n '2,8p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; }

while [ $# -gt 0 ]; do
	case "$1" in
		--no-cache) no_cache=(--no-cache) ;;
		--tag)
			[ $# -ge 2 ] || die "--tag wymaga wartosci"
			extra_tags+=("$2")
			shift
			;;
		--arch)
			[ $# -ge 2 ] || die "--arch wymaga wartosci"
			arch="$2"
			shift
			;;
		-h | --help)
			usage
			exit 0
			;;
		*) die "nieznany parametr: $1 (--help)" ;;
	esac
	shift
done

need_cmd podman "Zainstaluj podman."
need_cmd git
cd "$ROOT"
[ -f Containerfile ] || die "brak Containerfile w $ROOT"

sha="$(git rev-parse --short HEAD)"
revision="$(git rev-parse HEAD)"
version="$(date +%Y%m%d-%H%M)-$sha"
# The build context is the working tree, not the commit: changes and new files = -dirty.
if [ -n "$(git status --porcelain)" ]; then
	version="$version-dirty"
	warn "niezacommitowane zmiany - wersja $version (obraz zawiera stan roboczy)"
fi

platform=()
if [ -n "$arch" ]; then
	case "$arch" in amd64 | arm64) ;; *) die "--arch: amd64 albo arm64" ;; esac
	platform=(--platform "linux/$arch")
	tags=("$IMAGE_REPO:$version-$arch")
else
	tags=("$IMAGE_REPO:$version" "$IMAGE_REPO:latest" "$IMAGE_REPO:prod")
fi
for t in "${extra_tags[@]}"; do tags+=("$IMAGE_REPO:$t"); done
tag_args=()
for t in "${tags[@]}"; do tag_args+=(-t "$t"); done

step "podman build ${tags[0]}"
# --format docker: the OCI format drops HEALTHCHECK.
podman build --format docker "${no_cache[@]}" "${platform[@]}" \
	--build-arg "VERSION=$version" --build-arg "REVISION=$revision" \
	-f Containerfile "${tag_args[@]}" .

size="$(podman image inspect --format '{{.Size}}' "${tags[0]}")"
ok "Obraz gotowy: ${tags[0]} ($((size / 1024 / 1024)) MB)"
info "Tagi: ${tags[*]}"
echo
info "Test na tej maszynie:  SKRYPTY/container/run-vm.sh"
info "Na hoscie produkcyjnym (przeniesienie obrazu, inicjuje host produkcyjny):"
info "  ssh build-host podman save $IMAGE_REPO:prod | podman load"
info "  albo w katalogu produkcji: SKRYPTY/container/update.sh"
info "  (oczekiwana wersja: $version)"
