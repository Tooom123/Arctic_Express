# Creemable.ai production image (option A: one long-lived Node server + a persistent volume mounted at /data).
# Build: docker build -t hindsight .
# Run:   docker run -p 3000:3000 -v hindsight-data:/data --env-file .env.prod hindsight
# State that must survive restarts (SQLite: billing, runs, cache; orchestrator run files) lives on /data.
# Versioned data (data/benchmarks, data/demo) ships inside the image, read-only.

FROM node:22-bookworm-slim AS deps
WORKDIR /app
# better-sqlite3 uses a prebuilt binary; the toolchain is only a fallback if none matches
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM deps AS build
WORKDIR /app
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:22-bookworm-slim AS run
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates tini && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 \
    DATABASE_PATH=/data/hindsight.sqlite HARNESS_RUNS_DIR=/data/runs
COPY --chown=node:node --from=build /app/package.json /app/package-lock.json ./
COPY --chown=node:node --from=build /app/node_modules ./node_modules
COPY --chown=node:node --from=build /app/.next ./.next
COPY --chown=node:node --from=build /app/src ./src
COPY --chown=node:node --from=build /app/scripts ./scripts
COPY --chown=node:node --from=build /app/data/benchmarks ./data/benchmarks
COPY --chown=node:node --from=build /app/data/demo ./data/demo
COPY --chown=node:node --from=build /app/tsconfig.json ./
RUN mkdir -p /data && chown node:node /data /app
USER node
VOLUME ["/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["sh", "-c", "mkdir -p /data/runs && exec npx next start -H 0.0.0.0 -p ${PORT}"]
