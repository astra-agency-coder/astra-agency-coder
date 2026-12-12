// AYZR backend — multi-stage production image (Node 22 Alpine, non-root user)
# syntax=docker/dockerfile:1

FROM node:22-alpine AS build
WORKDIR /app
ENV NPM_CONFIG_UPDATE_NOTIFIER=false

COPY package*.json ./
RUN npm ci --no-audit --no-fund

COPY prisma ./prisma
RUN npx prisma generate

COPY tsconfig*.json nest-cli.json ./
COPY src ./src
COPY assets ./assets
RUN npm run build && cp -r assets dist/assets
# Ship the compiled seed for first-boot provisioning (no ts-node in prod).
RUN npx tsc prisma/seed.ts --outDir dist/prisma \
      --esModuleInterop --skipLibCheck --module commonjs --target ES2021 \
      --experimentalDecorators --emitDecoratorMetadata

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
RUN apk add --no-cache tini && addgroup -S ayzr && adduser -S ayzr -G ayzr

COPY package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY prisma ./prisma
RUN npx prisma generate

COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
RUN chown -R ayzr:ayzr /app

USER ayzr
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "dist/main.js"]
