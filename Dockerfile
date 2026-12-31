# syntax=docker/dockerfile:1.7

FROM node:20-alpine AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund

FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ARG INTERNAL_API_URL="http://awasio-backend:4000/api"
ENV INTERNAL_API_URL=$INTERNAL_API_URL
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
# Node's default heap (~2 GB) ran out during next build once the city/locality listing pages were added.
ENV NODE_OPTIONS=--max-old-space-size=3584

# next build already type-checks; "npm run build" would run tsc a second time (~85s).
# Turbopack (Next's default bundler): ~3.5 min against ~9 min with --webpack on the 12-core VPS,
# and it reuses its filesystem cache in /app/.next/cache across builds.
# The country registry is generated from the backend; a hand-edited copy stops the build.
# The country guard stops new hard-coded country values (₹, en-IN, === "IN", +91 …).
# ...and the every-country tests (money, phone, labels for each country in the registry) must pass.
RUN npm run -s check:countries-all

RUN --mount=type=cache,target=/app/.next/cache \
    npx next build

FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
# Longer than nginx keeps idle connections (60 s). With Node's default of 5 s, requests hit closed connections.
ENV KEEP_ALIVE_TIMEOUT=70000
ENV NEXT_PUBLIC_API_URL="https://awasio.com/api"
ENV INTERNAL_API_URL="http://awasio-backend:4000/api"

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# route-cache: Next writes ISR results there at runtime; it fails with ENOENT if the folder is missing.
RUN mkdir -p /app/.next/cache /app/.next/server/route-cache && chown -R nextjs:nodejs /app/.next

USER nextjs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://127.0.0.1:3000', r => process.exit(r.statusCode === 200 ? 0 : 1))" || exit 1

CMD ["node", "server.js"]
