FROM node:24-alpine
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
# Includes .env: next build bakes its NEXT_PUBLIC_* variables into the bundle
COPY . .

# Always the local API (the environment wins over .env)
ENV NEXT_PUBLIC_API_DOMAIN=http://localhost:3000
RUN pnpm build

EXPOSE 3001
CMD ["pnpm", "exec", "next", "start", "-p", "3001"]
