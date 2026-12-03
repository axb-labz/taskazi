# Taskazi in one container: the API and the built web app on port 4179, with the board kept in /data.
# Stage 1 builds the web app with every dependency. Stage 2 keeps only what the server needs to run.

FROM node:25-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:25-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=4179 \
    TASKAZI_DB=/data/taskazi.sqlite \
    TASKAZI_WEB_DIR=/app/dist/web

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY apps/server apps/server
COPY packages/domain packages/domain
COPY --from=build /app/dist/web dist/web
RUN mkdir -p /data && chown node:node /data

VOLUME ["/data"]
EXPOSE 4179
LABEL org.opencontainers.image.title="Taskazi" \
      org.opencontainers.image.description="A local board for people and coding agents" \
      org.opencontainers.image.licenses="AGPL-3.0-only"
USER node

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD node -e "fetch('http://127.0.0.1:4179/api/version').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node_modules/.bin/tsx", "apps/server/src/index.ts"]
