# Node runs the TypeScript sources directly, as `pnpm dev` does
FROM node:24-alpine
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod
COPY src ./src

EXPOSE 3000
# The environment comes from compose.yaml, not from --env-file
CMD ["node", "src/dev.ts"]
