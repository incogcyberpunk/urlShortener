# Snipurl

<p align="center">
  <img src="assets/url-shorten.svg" alt="Demo: a long URL being snipped into a short snipurl.app link" width="680" />
</p>

A URL shortener built as a monorepo: an Express + Bun API backed by PostgreSQL and Redis, and a React frontend. Short codes are generated on the fly (or set manually), redirects are served from a Redis cache with the database as the source of truth, and hit counts are buffered in Redis and flushed to Postgres in the background to keep the redirect path fast.

## Repository layout

```
.
├── backend/    Express API (Bun runtime), Postgres + Redis
└── frontend/   React app (Vite, Tailwind, shadcn/ui)
```

## How it works

- Creating a link generates a random short code (or accepts a custom one up to 15 characters) and stores the mapping in Postgres. Links default to a 14-day expiry.
- Following a short link checks Redis first; on a miss it reads Postgres, repopulates the cache, and issues a 302 redirect.
- Each redirect increments a counter in Redis. A timer flushes those counters to Postgres every 150 seconds so the hot path never blocks on a write.

## Requirements

- [Bun](https://bun.sh) 1.x
- PostgreSQL 16+
- Redis 7+

Docker and Docker Compose are optional but recommended for spinning up Postgres and Redis locally.

## Quick start

The backend ships a `compose.yaml` that runs the API, Postgres, Redis, and a Dozzle log viewer together. This is the fastest way to get a working stack.

```sh
cd backend
docker compose up
```

The API will be available on `http://localhost:8000`, Postgres on `5454`, Redis on `6379`, and Dozzle on `http://localhost:8080`. Migrations run automatically on container start.

To run the frontend against it:

```sh
cd frontend
bun install
bun run dev
```

The app is served on `http://localhost:3000`.

## Running locally without Docker

You still need Postgres and Redis reachable from your machine. If you only want the data stores in containers, start them with `docker compose up postgres redis` from `backend/` and run the API on the host.

### Backend

```sh
cd backend
bun install
```

Create a `.env` file in `backend/`:

```sh
DB_USER="postgres"
DB_PASSWORD="postgres"
DB_HOST="localhost"
DB_PORT="5432"
DB_NAME="url_shortener"
DB_TABLE="urls"

REDIS_HOST="localhost"
REDIS_PORT="6379"

FRONTEND_URL="http://localhost:3000"
PORT="8000"
```

`FRONTEND_URL` is used for CORS, so it must match the origin the frontend is served from. When running against the Compose stack, `DB_HOST`/`REDIS_HOST` are the service names (`postgres`/`redis`) rather than `localhost`.

Apply the schema, then start the API:

```sh
bun run migrate
bun run start
```

`migrate` applies every `.sql` file in `backend/migrations` in order. `start` runs the server with file watching enabled.

### Frontend

```sh
cd frontend
bun install
bun run dev
```

By default the frontend talks to `http://localhost:8000`. To point it elsewhere, create `frontend/.env`:

```sh
VITE_API_BASE_URL="http://localhost:8000"
```

## API

| Method | Path          | Body                        | Description                                  |
| ------ | ------------- | --------------------------- | -------------------------------------------- |
| POST   | `/shorten`    | `{ "longUrl": "..." }`      | Create a short link with a generated code.   |
| POST   | `/custom`     | `{ "longUrl", "customCode" }` | Create a short link with a custom code.     |
| GET    | `/:shortCode` | —                           | Redirect (302) to the original URL.          |
| POST   | `/delete`     | `{ "shortCode": "..." }`    | Delete a short link.                         |

`/shorten` and `/custom` return the full short URL as plain text. URLs must start with `http://` or `https://`; custom codes are limited to 15 characters and must be unique.

Example:

```sh
curl -X POST http://localhost:8000/shorten \
  -H "Content-Type: application/json" \
  -d '{"longUrl": "https://example.com/some/very/long/path"}'
```

## Scripts

Backend (`backend/`):

| Command          | Description                          |
| ---------------- | ------------------------------------ |
| `bun run start`  | Start the API with file watching.    |
| `bun run migrate`| Apply pending SQL migrations.        |

Frontend (`frontend/`):

| Command           | Description                          |
| ----------------- | ------------------------------------ |
| `bun run dev`     | Start the Vite dev server.           |
| `bun run build`   | Build for production.                |
| `bun run preview` | Preview the production build.        |
| `bun run check`   | Type-check with `tsc`.               |
| `bun run format`  | Format the codebase with Prettier.   |

## Building the backend image

```sh
cd backend
docker build -t snipurl-api .
```

The image installs production dependencies with a frozen lockfile, runs migrations through `entrypoint.sh`, and starts the server as PID 1.

## License

This project is licensed under the GNU General Public License v3.0. See [LICENSE](LICENSE) for the full text.
