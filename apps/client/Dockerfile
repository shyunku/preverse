FROM node:22-alpine AS builder
WORKDIR /app
ARG VITE_KAKAO_MAP_API_KEY=""
ENV VITE_KAKAO_MAP_API_KEY=$VITE_KAKAO_MAP_API_KEY
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/client/package.json ./apps/client/package.json
COPY apps/server/package.json ./apps/server/package.json
RUN pnpm install --frozen-lockfile
COPY apps/client ./apps/client
RUN pnpm --filter @deadline-first/client build

FROM nginx:1.27-alpine
COPY apps/client/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/client/dist /usr/share/nginx/html
EXPOSE 80
