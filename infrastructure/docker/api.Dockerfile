# Build context: repository root.
FROM oven/bun:1.4.5-alpine AS build
WORKDIR /repo

# Manifests first, so dependencies stay cached until one of them changes.
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
COPY packages/database/package.json packages/database/
RUN bun install --frozen-lockfile --ignore-scripts --filter @fallas-fc/api

COPY tsconfig.base.json ./
COPY packages packages
COPY apps/api apps/api
RUN bun run --filter @fallas-fc/api build

FROM oven/bun:1.4.5-alpine
WORKDIR /app
ENV NODE_ENV=production API_PORT=3000 RECEIPTS_DIR=/data/receipts
COPY --from=build /repo/apps/api/dist dist
COPY --from=build /repo/packages/database/migrations migrations
# Owned by the runtime user, so that a new volume is writable.
RUN mkdir -p /data/receipts && chown bun:bun /data/receipts
USER bun
EXPOSE 3000
CMD ["bun", "dist/server.js"]
