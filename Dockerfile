# syntax=docker/dockerfile:1

# ---- build: compile native modules (better-sqlite3) and the app ----
FROM node:24-bookworm-slim AS build
WORKDIR /app

# Toolchain for node-gyp (better-sqlite3 is compiled for the target architecture).
RUN apt-get update \
	&& apt-get install -y --no-install-recommends python3 make g++ \
	&& rm -rf /var/lib/apt/lists/*
# Use the headers bundled with the image instead of downloading them from nodejs.org.
ENV npm_config_nodedir=/usr/local

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile

COPY . .
RUN pnpm build && pnpm prune --prod

# ---- runtime: only the build output and production dependencies ----
FROM node:24-bookworm-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production \
	HOST=0.0.0.0 \
	PORT=7228 \
	DATABASE_PATH=/app/data/marginalia.db

COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/build ./build
# Migrations and the TypeScript sources of the CLIs (migrate, seed, create-user, backup):
# Node 24 runs .ts files directly, so they need no separate build (ADR-024).
COPY --from=build --chown=node:node /app/drizzle ./drizzle
COPY --from=build --chown=node:node /app/src ./src
COPY --from=build --chown=node:node /app/scripts ./scripts
RUN mkdir -p /app/data && chown node:node /app/data

USER node
EXPOSE 7228
VOLUME ["/app/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
	CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/healthz').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

# Every start: apply pending migrations, upsert the starter catalog (idempotent), then the
# server. A failed migration stops the container instead of serving an old schema.
CMD ["sh", "-c", "node src/lib/server/db/migrate.ts && node src/lib/server/db/seed.ts && exec node build"]
