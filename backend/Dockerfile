FROM node:22-alpine
WORKDIR /app/backend

COPY backend/package*.json ./
RUN npm ci --omit=dev

COPY backend/ ./
COPY *.html /app/
COPY web/ /app/web/
COPY vendor/ /app/vendor/
COPY resources/ /app/resources/
RUN mkdir -p uploads logs && chown -R node:node uploads logs
USER node

EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost:5000/api/health || exit 1
CMD ["node", "server.js"]
