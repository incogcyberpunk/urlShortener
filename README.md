# Snipurl

<p align="center">
  <img src="assets/url-shorten.svg" alt="Demo: a long URL being snipped into a short snipurl.app link" width="680" />
</p>

An anonymous URL shortener built as a monorepo: an Express + Bun API backed by PostgreSQL and Redis, and a React frontend. Short codes are generated on the fly (or set manually), redirects are served from a Redis cache with the database as the source of truth, and hit counts are buffered in Redis and flushed to Postgres in the background to keep the redirect path fast. There are no accounts: whoever creates a link gets a management token that is the only way to delete it.

## Repository layout

```
.
├── backend/    Express API (Bun runtime), Postgres + Redis
├── bench/      Load-test plan (not run yet)
└── frontend/   React app (Vite, Tailwind, shadcn/ui)
```

## Architecture

```
 frontend (Cloudflare Pages)
        │ HTTPS
        ▼
 TLS proxy ──► API (Bun + Express) ──► PostgreSQL   source of truth: links, expiry,
                │                                   token digests, hit totals
                │
                └──────────────────► Redis        optional accelerator:
                                                   long_url:<code>   cached redirects
                                                   hit_count:<code>  buffered hits
                                                   rate:*            rate-limit counters
```

PostgreSQL decides everything that must be correct: whether a code exists, who may delete it, and when it expires. Redis only makes redirects cheaper. If Redis is lost, redirects still work from PostgreSQL.

### Creating a link

1. `POST /shorten` or `POST /custom` passes the per-IP rate limit and validation.
2. The API generates a management token (32 random bytes) and computes its SHA-256 digest.
3. `INSERT ... ON CONFLICT (short_code) DO NOTHING RETURNING expires_at` stores the link. The UNIQUE constraint on `short_code` is the only uniqueness check, so concurrent requests for the same code cannot both succeed.
4. For a generated code, a conflict means a collision, and the API retries with a new random code up to 5 times. For a custom code, a conflict is a `409`.
5. The response is `201` with the short URL, the code, the expiry, and the raw token. This is the only time the token is ever returned.

Expiry is set by the column default (`NOW() + 14 days`), so it is defined in one place.

### Redirecting on a warm cache

1. `GET /:shortCode` reads `long_url:<code>` from Redis and finds it.
2. The API increments `hit_count:<code>` in Redis.
3. It responds `302` with the long URL. PostgreSQL is not touched.

### Redirecting on a cold cache

1. Redis has no `long_url:<code>` (or Redis is unreachable).
2. The API reads the row from PostgreSQL, filtered by `expires_at > NOW()`. No row means `404`.
3. It caches the URL with `SET ... EX <seconds until expiry> NX`, so the cache entry expires with the link.
4. It counts the hit and responds `302`.

### Deleting a link

`POST /delete` takes `{ "shortCode": "..." }` and requires `Authorization: Bearer <management token>`.

1. A missing or malformed header gets `401`. An unknown code gets `404`. A token whose digest does not match the stored digest gets `403`.
2. The API overwrites `long_url:<code>` in Redis with an empty tombstone that lasts 60 seconds. Cache fills use `SET NX`, so a redirect that read the row just before the delete cannot put the old URL back. If Redis is unreachable at this point, the API answers `503` and deletes nothing, because a cached URL left behind would keep redirecting after the row was gone.
3. It deletes the row (`WHERE short_code = ... AND management_token_hash = ...`).
4. It removes `hit_count:<code>`.

### Management token design

- Generated with `crypto.randomBytes(32)` and encoded as base64url (43 characters).
- Returned once, in the creation response, which is sent with `Cache-Control: no-store`.
- Stored only as a SHA-256 hex digest in `urls.management_token_hash`. The token has 256 bits of entropy, so a fast unsalted hash is enough: there is nothing to brute-force, unlike a password.
- Sent back only in the `Authorization` header. It never appears in the short URL, a query string, the logs, or Redis. A test checks the logs, Redis, and PostgreSQL for the raw token.
- The frontend keeps the token in memory for the current page, so the Delete button works until the page is reloaded. API clients can store it and delete later.
- Links created before migration `02` have no digest and cannot be deleted through the API.

### Hit counts

Hit counts are approximate. Under normal operation, and when PostgreSQL fails, they are exact. They are not exactly-once in every failure case.

- Each redirect runs `INCR hit_count:<code>` in Redis. Every 150 seconds, and once more during graceful shutdown, the flush job scans the counters page by page. It claims each counter with `GETDEL` and applies a page in one `UPDATE ... FROM unnest(...)`.
- If the `UPDATE` fails, the claimed counts are added back with `INCRBY` and retried on the next flush, together with any hits that arrived in the meantime.
- `GETDEL` is atomic per key, so two flushers, such as two API replicas, can never apply the same hits twice. Within one process, a call that overlaps a running flush joins it instead of starting another, and the interval callback catches its errors.
- While Redis is unavailable, each hit is written to PostgreSQL directly (`hit_count = hit_count + 1`).

Counts can come out high if PostgreSQL commits a flush but the connection drops before the API sees the result, or if a Redis `INCR` times out after Redis applied it. Counts can come out low if the process is killed between `GETDEL` and the `UPDATE`, if Redis loses data (it writes its append-only file once a second), if both stores fail during a redirect, or if putting counts back fails. Every loss the API can detect is logged with the affected codes, under `Hit counts LOST` or `Hit lost`.

### Failure behaviour

| Situation | Redirects | Create | Delete | Hit counts | `/ready` |
| --- | --- | --- | --- | --- | --- |
| Redis down | Served from PostgreSQL | Works, rate limits not enforced | `503`, link kept | Written to PostgreSQL per hit | `200`, `redis: unavailable` |
| PostgreSQL down | Cached links still redirect; others get `500` | `500` | `500` | Stay in Redis, retried by the next flush | `503` |
| Both down | `500` | `500` | `500` | Lost and logged | `503` |

Redis commands fail fast while it is unreachable (no offline queue, 500 ms command timeout), so a Redis outage does not slow redirects down. PostgreSQL errors are never turned into a `404`: they are logged and returned as a `500` with a generic message.

## API

| Method | Path | Request | Responses |
| ------ | ---- | ------- | --------- |
| POST | `/shorten` | `{ "longUrl" }` | `201` link, `400` invalid URL, `429`, `503` after 5 collisions |
| POST | `/custom` | `{ "longUrl", "customCode" }` | `201` link, `400` invalid URL or code, `409` code taken, `429` |
| GET | `/:shortCode` | | `302` to the long URL, `404` unknown or expired, `429` |
| POST | `/delete` | `{ "shortCode" }` and `Authorization: Bearer <token>` | `200`, `400`, `401`, `403`, `404`, `429`, `503` |
| GET | `/health` | | `200` while the process is up |
| GET | `/ready` | | `200` when PostgreSQL answers, `503` otherwise. Reports Redis too. |

A created link looks like this:

```json
{
  "shortCode": "aZ3kQ9",
  "shortUrl": "https://snip.example.com/aZ3kQ9",
  "managementToken": "3q2-7wE...43 characters",
  "expiresAt": "2027-01-11T09:30:00.000Z"
}
```

Validation:

- `longUrl` must be an absolute `http://` or `https://` URL of at most 2048 characters. Any destination is allowed on purpose: redirecting to other sites is what a shortener does. That makes it an open redirect by design. It is not SSRF, because the API never fetches the target.
- `customCode` must be 1 to 15 characters from `[A-Za-z0-9_-]`. Codes are case-sensitive. The names `health`, `ready`, `shorten`, `custom` and `delete` are reserved in any letter case, because Express matches routes case-insensitively.

```sh
curl -X POST http://localhost:8000/shorten \
  -H "Content-Type: application/json" \
  -d '{"longUrl": "https://example.com/some/very/long/path"}'

curl -X POST http://localhost:8000/delete \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <managementToken>" \
  -d '{"shortCode": "aZ3kQ9"}'
```

## Rate limiting

Each route has a fixed-window counter per client IP in Redis (`rate:<route>:<ip>:<window>`), so all API replicas share the limits. Exceeding a limit returns `429` with `Retry-After`. If Redis is unavailable, requests are allowed and the failure is logged.

The client IP is `req.ip` from Express, which depends on `TRUST_PROXY`:

- Unset (the default): the TCP peer address. `X-Forwarded-For` is ignored, so clients cannot forge their address. Use this only when clients connect to the API directly.
- `1`: trust exactly one proxy in front of the API and take the address it appended. This is right for a reverse proxy on the same host (Caddy, nginx) or for Cloudflare Tunnel (`cloudflared`), where Cloudflare's edge puts the visitor's IP last in `X-Forwarded-For`. It is only safe if the API cannot be reached except through that proxy. The Compose file publishes the API on `127.0.0.1` for that reason.
- A comma-separated list of proxy addresses or CIDRs, for example Cloudflare's published ranges when Cloudflare connects to the API directly. Express then skips trusted proxies from the right of `X-Forwarded-For`.
- `true` is rejected at startup, because it would trust any client-supplied header.

If Cloudflare proxies to a reverse proxy which then forwards to the API, configure the reverse proxy to take the client IP from Cloudflare (for example Caddy's `trusted_proxies` with `CF-Connecting-IP`), firewall the origin to Cloudflare's ranges, and set `TRUST_PROXY=1`.

Redirects get a higher limit (600 per minute by default). Set `RATE_LIMIT_REDIRECT=0` to turn it off when the edge already rate-limits.

## Environment variables

Backend (`backend/.env`, see `.env.example`):

| Variable | Default | Description |
| --- | --- | --- |
| `NODE_ENV` | `production` in the image | `production` requires `PUBLIC_BASE_URL` (https) and `FRONTEND_URL`. Use `development` locally. |
| `PORT` | `8000` | HTTP port. Compose fixes it at 8000. |
| `PUBLIC_BASE_URL` | `http://localhost:$PORT` outside production | Origin used to build short URLs, such as `https://snip.example.com`. No path. |
| `FRONTEND_URL` | `http://localhost:3000` outside production | The exact frontend origin allowed by CORS. |
| `DB_USER`, `DB_PASSWORD`, `DB_NAME` | none | PostgreSQL credentials. Compose also uses them to initialise the postgres container. |
| `DB_HOST`, `DB_PORT` | none, `5432` | PostgreSQL address. Compose sets `postgres:5432`. |
| `DB_TABLE` | `urls` | Table used by the queries. The migrations create `urls`, so keep the default. |
| `REDIS_HOST`, `REDIS_PORT` | `localhost`, `6379` | Redis address. Compose sets `redis:6379`. |
| `TRUST_PROXY` | unset | Which proxies may set `X-Forwarded-For` (see Rate limiting). |
| `RATE_LIMIT_WINDOW_SECONDS` | `60` | Length of the rate-limit window. |
| `RATE_LIMIT_SHORTEN` | `30` | `POST /shorten` requests per IP per window. `0` disables. |
| `RATE_LIMIT_CUSTOM` | `10` | `POST /custom` requests per IP per window. |
| `RATE_LIMIT_DELETE` | `10` | `POST /delete` attempts per IP per window, successful or not. |
| `RATE_LIMIT_REDIRECT` | `600` | `GET /:shortCode` requests per IP per window. |
| `API_IMAGE` | `snipurl-api:local` | Compose only: the API image. Unset means build from `backend/`. |

The API validates these at startup and exits with a message naming the bad setting.

Frontend:

| Variable | Description |
| --- | --- |
| `VITE_API_BASE_URL` | Public URL of the API, read at build time. Every `vite build` fails without it. Only `bun run dev` falls back to `http://localhost:8000`. |

## Running locally with Docker Compose

```sh
cd backend
cp .env.example .env        # then set DB_PASSWORD
docker login dhi.io         # the API base image is a Docker Hardened Image
docker compose up -d --build --wait
```

`--wait` returns once PostgreSQL, Redis and the API pass their health checks. The API starts only after PostgreSQL and Redis are healthy. Migrations run on every start, and only pending ones are applied.

- API: `http://localhost:8000` (bound to `127.0.0.1`).
- PostgreSQL and Redis have no host ports. Use `docker compose exec postgres psql -U postgres url_shortener` and `docker compose exec redis redis-cli`.
- Logs: `docker compose --profile logs up -d` starts Dozzle on `http://localhost:8080`. Dozzle needs the Docker socket, and mounting it read-only does not restrict the Docker API, so anything that can reach Dozzle can control every container on the host. Keep it to local development.
- `sh scripts/smoke.sh` builds and starts the stack and checks creation, redirects, deletion, a Redis outage, graceful shutdown and the closed data-store ports.

To run the frontend against it:

```sh
cd frontend
bun install
bun run dev
```

The app is served on `http://localhost:3000`.

### Running the API on the host

Start only the data stores, published on loopback, and run the API with file watching:

```sh
cd backend
docker compose -f compose.yaml -f compose.dev.yaml up -d --wait postgres redis
bun install
bun run migrate
bun run dev
```

The `.env.example` host values (`localhost:5454` for PostgreSQL, `localhost:6379` for Redis) match `compose.dev.yaml`.

### Upgrading an existing Compose deployment

- The old Compose file hardcoded the PostgreSQL password `postgres`, and PostgreSQL keeps the password its volume was created with. Set `DB_PASSWORD=postgres` in `.env`, or change the password with `ALTER USER` first and then put the new one in `.env`.
- The Redis volume used to be mounted at `/data/redisData` while Redis writes to `/data`, so nothing was persisted. Recreating the container loses the cache (it refills from PostgreSQL) and any hits from the last 150 seconds that were not flushed yet.
- The first start with the new migration runner creates `schema_migrations`. It re-runs `01-create-table.sql`, which does nothing on an existing table, and applies `02`. Existing rows are kept.
- The API port is now published on `127.0.0.1:8000` only.

## Production deployment requirements

Nothing is deployed from this repository automatically. A production setup needs:

- A public HTTPS URL for the API, behind a TLS reverse proxy or Cloudflare Tunnel. Set `PUBLIC_BASE_URL` to that origin and `TRUST_PROXY` to match the proxy (see Rate limiting).
- `NODE_ENV=production` (the image default), `FRONTEND_URL=https://urlshortener-a9h.pages.dev`, and a strong `DB_PASSWORD`.
- An image built from this commit and pushed under a new tag, referenced through `API_IMAGE`. The old `v6` image predates `/ready` and the new schema.
- Cloudflare Pages: in Workers & Pages, open the project, go to Settings > Variables and Secrets, and set `VITE_API_BASE_URL` to the API's HTTPS URL for both Production and Preview (they are configured separately). Then redeploy, since the value is read at build time ([Cloudflare docs](https://developers.cloudflare.com/pages/configuration/build-configuration/#environment-variables)). The build fails if it is missing. CORS allows only the exact `FRONTEND_URL` origin, so preview deployments on other `*.pages.dev` hostnames cannot call the production API.
- Dozzle left off (it is behind the `logs` profile).
- The default Docker stop timeout (10 seconds) or longer, since graceful shutdown gives up after 8 seconds.

Graceful shutdown on `SIGTERM` or `SIGINT` stops the flush timer, stops accepting connections and waits for in-flight requests, waits for a running flush, flushes the remaining hits, and closes Redis and PostgreSQL. The process exits with code 0 when every step succeeded and 1 otherwise. If a step fails because PostgreSQL is down, the hits stay in Redis for the next start.

## Tests

The backend tests are integration tests against a real PostgreSQL 18 and Redis 8.6:

```sh
cd backend
bun run test:deps        # starts both in Docker on 127.0.0.1:55432 and 127.0.0.1:56379, data in tmpfs
bun test
bun run typecheck
bun run test:deps:down
```

They cover link creation, validation, `409` and concurrent duplicate custom codes, cold and warm redirects, expiry, deletion auth, stale-cache protection after deletion, rate limits, Redis outages, PostgreSQL failures during lookups and flushes, overlapping flushes, concurrent migrations, configuration validation, and graceful shutdown of the real server process. `tests/setup.ts` always points the tests at the test containers, not at `.env`, because the tests truncate tables. It refuses to run unless the database name ends in `_test`. `TEST_DB_HOST`, `TEST_DB_PORT`, `TEST_DB_USER`, `TEST_DB_PASSWORD`, `TEST_DB_NAME`, `TEST_REDIS_HOST` and `TEST_REDIS_PORT` override the defaults.

## Benchmarks

Not measured yet. [bench/README.md](bench/README.md) describes how the warm-cache and cold-cache redirect paths will be load-tested and how the results will be recorded here.

## Known limits and tradeoffs

- Hit counts are approximate (see Hit counts). Exactly-once would need idempotent batch IDs shared between Redis and PostgreSQL, which is more machinery than view counts justify.
- Rate limits are fixed windows per IP. A client can make up to twice the limit across a window boundary, users behind one NAT share a limit, and limits are not enforced while Redis is down.
- Deleting needs Redis. It is refused with `503` rather than risk a deleted link that keeps redirecting from the cache.
- The open redirect is intentional. There is no screening of destinations for phishing or malware.
- Anyone holding the management token can delete the link, and a lost token cannot be recovered. There are no accounts.
- Expired links return `404` but stay in PostgreSQL. Nothing purges them.
- Codes created under the old rules (any characters, up to 15) keep working. Only new custom codes must follow the character set.
- The API image is the `-dev` variant of the hardened Bun image, because `entrypoint.sh` needs a shell. It runs as UID 65532, but still contains a shell and a package manager. Moving to the runtime variant would require running migrations without a shell. The base image is pinned by tag, not by digest.
- The postgres.js client uses its defaults: 10 connections and a 30-second connect timeout, so requests that need PostgreSQL can wait up to 30 seconds before failing when the database host is unreachable.
- This runs as a single Compose stack. It has not been load-tested, and nothing here claims production scale.

## Scripts

Backend (`backend/`):

| Command | Description |
| --- | --- |
| `bun run start` | Start the API (production, no file watching). |
| `bun run dev` | Start the API with file watching. |
| `bun run migrate` | Apply pending SQL migrations. |
| `bun run typecheck` | Type-check with `tsc`. |
| `bun test` | Run the test suite (needs `test:deps`). |
| `bun run test:deps` | Start the test PostgreSQL and Redis containers. |
| `bun run test:deps:down` | Stop them. |

Frontend (`frontend/`):

| Command | Description |
| --- | --- |
| `bun run dev` | Start the Vite dev server. |
| `bun run build` | Build for production (needs `VITE_API_BASE_URL`). |
| `bun run preview` | Preview the production build. |
| `bun run check` | Type-check with `tsc`. |
| `bun run format` | Format the codebase with Prettier. |

## Building the backend image

```sh
cd backend
docker build -t snipurl-api .
```

The image installs production dependencies with a frozen lockfile, runs as an unprivileged user, applies pending migrations through `entrypoint.sh`, and starts the server as PID 1 so it receives `SIGTERM` directly.

## License

This project is licensed under the GNU General Public License v3.0. See [LICENSE](LICENSE) for the full text.
