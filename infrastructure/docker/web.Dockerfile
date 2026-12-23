# Build context: repository root.
FROM oven/bun:1.4.5-alpine AS build
WORKDIR /repo

# Manifests first, so dependencies stay cached until one of them changes.
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
COPY packages/database/package.json packages/database/
RUN bun install --frozen-lockfile --ignore-scripts --filter @fallas-fc/web

COPY tsconfig.base.json ./
COPY packages packages
COPY apps apps
RUN bun run --bun --filter @fallas-fc/web build

FROM oven/bun:1.4.5-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=5173
# The adapter bundles every dependency; package.json marks the output as ESM.
COPY --from=build /repo/apps/web/build build
COPY --from=build /repo/apps/web/package.json package.json
USER bun
EXPOSE 5173
CMD ["bun", "build/index.js"]
