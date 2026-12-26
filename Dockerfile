# Один файл на оба образа: docker build --target api | web
FROM oven/bun:1.4.5-alpine AS manifests
WORKDIR /app
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY packages/translit/package.json packages/translit/

FROM manifests AS api-deps
# --omit=peer: Better Auth предлагает как необязательные next, react и prisma, это лишние 400 МБ.
RUN bun install --frozen-lockfile --production --omit=peer --filter @oxu/api

FROM oven/bun:1.4.5-alpine AS api
ENV NODE_ENV=production UPLOAD_DIR=/uploads
WORKDIR /app
COPY --from=api-deps /app ./
COPY tsconfig.base.json ./
COPY packages packages
COPY apps/api apps/api
COPY data data
# docs: сюда импорт таймингов пишет отчёт.
RUN mkdir -p /uploads docs && chown bun:bun /uploads docs
USER bun
WORKDIR /app/apps/api
EXPOSE 4000
CMD ["bun", "src/index.ts"]

FROM manifests AS web-deps
# Без --filter: сборке нужен TypeScript из корневого package.json.
RUN bun install --frozen-lockfile

FROM node:22-alpine AS web-build
# next build записывает адрес API в сборку.
ARG API_INTERNAL_URL=http://api:4000
ENV API_INTERNAL_URL=$API_INTERNAL_URL NEXT_OUTPUT=standalone NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=web-deps /app ./
COPY tsconfig.base.json ./
COPY packages packages
COPY apps/web apps/web
WORKDIR /app/apps/web
RUN node node_modules/next/dist/bin/next build

FROM node:22-alpine AS web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /app
COPY --from=web-build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=web-build --chown=node:node /app/apps/web/.next/static apps/web/.next/static
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
