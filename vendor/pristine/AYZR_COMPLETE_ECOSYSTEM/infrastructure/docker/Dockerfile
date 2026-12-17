# AYZR Central Backend — قوالب النشر (Docker)
# استخدم docker-compose للإنتاج مع وحدة تخزين دائمة لـ./data وTLS أمام الخدمة (Nginx/Caddy/Traefik).

FROM node:20-alpine AS runtime
WORKDIR /app
# صفر اعتماديات: لا npm install ولا build — نسخ وتشغيل
COPY package.json ./
COPY src ./src
COPY migrations ./migrations
ENV NODE_ENV=production
RUN addgroup -S ayzr && adduser -S ayzr -G ayzr && mkdir -p /app/data && chown -R ayzr:ayzr /app
USER ayzr
EXPOSE 8950
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:8950/health || exit 1
CMD ["node", "src/server.js"]
