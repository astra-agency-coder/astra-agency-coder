FROM node:22-alpine
WORKDIR /app
COPY server/package.json ./package.json
COPY server/src ./src
COPY web /app/public
RUN mkdir -p /app/data
ENV NODE_ENV=production
EXPOSE 8911
CMD ["node", "src/server.js"]
