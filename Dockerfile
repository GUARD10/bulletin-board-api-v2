FROM node:22-bookworm-slim AS base

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

FROM base AS build

COPY package*.json ./
COPY prisma/schema.prisma ./prisma/schema.prisma
RUN npm ci

COPY tsconfig.json app.ts ./
COPY prisma/client.ts ./prisma/client.ts
COPY src ./src
RUN npm run build && npm prune --omit=dev --ignore-scripts

FROM base

ENV NODE_ENV=production \
    DATABASE_URL=file:/data/bulletin.db \
    PORT=3000

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY prisma/schema.prisma ./prisma/schema.prisma
COPY prisma/migrations ./prisma/migrations

RUN mkdir /data /app/uploads && chown node:node /data /app/uploads
USER node
EXPOSE 3000

CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy && exec node dist/app.js"]
