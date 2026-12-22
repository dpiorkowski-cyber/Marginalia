# Marginalia - production image (rootless Podman or Docker).
# Built on the build machine with SKRYPTY/container/build-image.sh (`podman build --format docker`, because the
# OCI format drops HEALTHCHECK). The production host only loads it:
#   ssh build-host podman save localhost/marginalia:prod | podman load
# Data: /app/data is a named volume (SQLite database and backups). Configuration: environment
# variables only (compose `environment:`), the image contains no .env.

ARG NODE_IMAGE=docker.io/library/node:24-trixie-slim

# ---- build: dependencies (cached until the lockfile changes) and the app ----
FROM ${NODE_IMAGE} AS build
WORKDIR /app
ENV PNPM_HOME=/pnpm \
	COREPACK_ENABLE_DOWNLOAD_PROMPT=0
# better-sqlite3 and @node-rs/argon2 ship prebuilt binaries for linux x64/arm64 (glibc), so the
# build needs no compiler toolchain.
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=marginalia-pnpm-store,target=/pnpm/store \
	pnpm config set store-dir /pnpm/store \
	&& pnpm install --frozen-lockfile

COPY . .
RUN --mount=type=cache,id=marginalia-pnpm-store,target=/pnpm/store \
	pnpm build && pnpm prune --prod

# ---- runtime: only the build output and production dependencies ----
FROM ${NODE_IMAGE} AS runtime
# tini = PID 1: forwards signals to node and reaps zombies.
RUN apt-get update \
	&& apt-get install -y --no-install-recommends tini \
	&& rm -rf /var/lib/apt/lists/*
WORKDIR /app

ENV NODE_ENV=production \
	HOST=0.0.0.0 \
	PORT=7228 \
	DATABASE_PATH=/app/data/marginalia.db \
	BACKUP_DIR=/app/data/backups

COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/build ./build
# Migrations and the TypeScript sources of the CLIs (migrate, seed, create-user, backup):
# Node 24 runs .ts files directly, so they need no separate build (ADR-024).
COPY --from=build --chown=node:node /app/drizzle ./drizzle
COPY --from=build --chown=node:node /app/src ./src
COPY --from=build --chown=node:node /app/scripts ./scripts
COPY --chmod=755 SKRYPTY/container/entrypoint.sh /usr/local/bin/marginalia-entrypoint
# An empty named volume takes this owner (node, uid 1000) on first mount.
RUN mkdir -p /app/data && chown node:node /app/data

ARG VERSION=dev
ARG REVISION=unknown
LABEL org.opencontainers.image.title="Marginalia" \
	org.opencontainers.image.version="${VERSION}" \
	org.opencontainers.image.revision="${REVISION}" \
	org.opencontainers.image.licenses="MIT"
ENV MARGINALIA_VERSION=${VERSION}

USER node
EXPOSE 7228
# No VOLUME instruction: compose and the scripts mount the named volume <project>_data, and the `net`
# container (same image, no mounts) would get a new anonymous volume on every start (ADR-029).

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
	CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/healthz').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

# Every start: apply pending migrations, upsert the starter catalog (idempotent), then the
# server. A failed migration stops the container instead of serving an old schema.
ENTRYPOINT ["/usr/bin/tini", "--", "/usr/local/bin/marginalia-entrypoint"]
