FROM node:20-alpine AS builder

WORKDIR /app

# Install build dependencies for native modules (sharp, potrace)
RUN apk add --no-cache python3 make g++ libc6-compat

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src

RUN npm run build

# Production image
FROM node:20-alpine

WORKDIR /app

# Install runtime dependencies for sharp and potrace
RUN apk add --no-cache libc6-compat

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

COPY package*.json ./
RUN npm ci --only=production && npm cache clean --force

COPY --from=builder /app/dist ./dist

# Create temp directory
RUN mkdir -p /tmp/vectorizer && chown nodejs:nodejs /tmp/vectorizer

USER nodejs

EXPOSE 3000

CMD ["node", "dist/server.js"]
