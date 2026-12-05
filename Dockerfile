FROM node:22-alpine
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile --dangerously-allow-all-builds
COPY . .
EXPOSE 3000
CMD ["pnpm","start"]
