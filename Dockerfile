FROM docker.io/library/node:24.18.0-bookworm-slim AS build
WORKDIR /game
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/server/package.json ./apps/server/
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/
RUN npm install --global "$(node -p 'require("./package.json").packageManager')" && pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

FROM docker.io/library/node:24.18.0-bookworm-slim
WORKDIR /game
ENV NODE_ENV=production HOST=0.0.0.0 PORT=10000
COPY --from=build /game/apps/server/dist/main.mjs ./apps/server/dist/main.mjs
COPY --from=build /game/apps/web/dist ./apps/web/dist
USER node
EXPOSE 10000
CMD ["node", "apps/server/dist/main.mjs", "--web"]
