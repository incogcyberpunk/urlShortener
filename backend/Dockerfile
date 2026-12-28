FROM dhi.io/bun:1-alpine3.22-dev

WORKDIR /app

# Production by default: the API refuses to start without PUBLIC_BASE_URL and FRONTEND_URL.
ENV NODE_ENV=production

COPY package.json bun.lock ./

RUN bun install --frozen-lockfile --production 

COPY . .

# The -dev variant of the hardened Bun image runs as root; drop to its unprivileged user.
USER 65532:65532

EXPOSE 8000

CMD ["./entrypoint.sh"]
