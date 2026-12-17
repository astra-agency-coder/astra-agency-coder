FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY tests ./tests
ENV NODE_ENV=production
EXPOSE 8950
HEALTHCHECK --interval=30s CMD node -e "fetch('http://127.0.0.1:8950/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server.js"]
