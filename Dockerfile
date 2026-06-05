FROM dhi.io/bun:1-alpine3.22-dev

WORKDIR /app

COPY package.json bun.lock ./

RUN bun install --frozen-lockfile --production

COPY . .

EXPOSE 3000

CMD ["bun", "run", "server.js"]

