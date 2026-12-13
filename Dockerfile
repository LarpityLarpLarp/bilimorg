FROM node:20-alpine

WORKDIR /app

# Install production dependencies first for better Docker layer caching
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi

# Copy application files
COPY server.js ./
COPY lib ./lib
COPY scripts ./scripts
COPY index.html hub.html academics.html campus.html ./
COPY css ./css
COPY js ./js
COPY assets ./assets

ENV NODE_ENV=production
ENV PORT=3000

# Run as non-root user
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/bilimclass/health || exit 1

CMD ["node", "server.js"]
