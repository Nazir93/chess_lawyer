FROM node:24-bookworm-slim
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.32.1 --activate
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/server/package.json apps/server/
COPY packages/contracts/package.json packages/contracts/
COPY packages/config/package.json packages/config/
COPY packages/i18n/package.json packages/i18n/
COPY packages/ui/package.json packages/ui/
RUN pnpm install --filter @lcc/server... --frozen-lockfile
COPY packages/contracts/dist packages/contracts/dist
COPY packages/contracts/package.json packages/contracts/package.json
COPY apps/server/dist apps/server/dist
COPY apps/server/drizzle apps/server/drizzle
WORKDIR /app/apps/server
ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "dist/main.api.js"]
