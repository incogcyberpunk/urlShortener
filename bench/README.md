# Measuring redirect latency (plan)

This is the plan for the load tests. Nothing here has been run yet, and the README has no
numbers. We agree on the open questions at the end first, then run the tests and copy the
measured results into the README.

## What we will measure

Only the redirect path (`GET /:shortCode`), because that is the traffic a URL shortener
serves. Creation and deletion are rate limited and rare by comparison.

There are two scenarios, measured separately because they exercise different stores:

| Scenario | What each request does | What it tells us |
| --- | --- | --- |
| Warm cache | Redis `GET` hit, Redis `INCR`, 302 | Cost of the Redis path |
| Cold cache | Redis miss, PostgreSQL `SELECT`, Redis `SET NX`, Redis `INCR`, 302 | Cost when the cache does not help |

Each scenario runs at several concurrency levels. The proposal is 1, 10, 50, 100 and 200
virtual users, and we will add or drop levels after the first sweep.

For every run we record:

- Requests per second
- p50, p95 and p99 latency
- Error rate (anything other than a 302 counts as an error)

## Tool

The proposal is [k6](https://grafana.com/docs/k6/latest/). It reports p95 directly
(autocannon's default percentiles skip p95 and jump from p90 to p97.5), it can stop following
redirects so we time the 302 itself, and it counts unexpected status codes as failures.

```sh
# Arch Linux
sudo pacman -S k6
# or run it from Docker
docker run --rm -i --network host grafana/k6 run - < bench/redirect.js
```

## Test environment

- Run the production image through Compose (`docker compose up -d --build --wait`), not
  `bun run dev`, so the numbers match what gets deployed.
- Use a separate Compose project so benchmark data never mixes with real data:
  `docker compose -p snipurl-bench up -d --build --wait`, then `docker compose -p snipurl-bench down -v`.
- Set `RATE_LIMIT_REDIRECT=0` in `.env` for the benchmark. All traffic comes from one IP, so
  the default limit (600 per minute) would turn most requests into 429s.
- Leave everything else at its defaults and write down anything we change.
- Record the machine (CPU model, cores, RAM), OS, Docker version, the Bun, PostgreSQL, Redis
  and k6 versions, and the Git commit.
- Run k6 on a different machine if we can. If it shares the machine, record that, and watch
  k6's own CPU use: when the load generator saturates, the results describe k6, not the API.

## Seeding data

Insert benchmark links straight into PostgreSQL. That avoids the creation rate limits and
gives predictable codes. `bench` plus a number stays within the 15-character limit.

```sh
docker compose -p snipurl-bench exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
INSERT INTO urls (short_code, long_url)
SELECT 'bench' || n, 'https://example.com/bench/' || n
FROM generate_series(1, 300000) AS n;
SQL

docker compose -p snipurl-bench exec -T postgres sh -c \
  'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT short_code FROM urls WHERE short_code LIKE '"'bench%'"' ORDER BY random()"' \
  > bench/codes.txt
```

`bench/codes.txt` is generated data and should not be committed.

## Keeping the cache warm or cold

- Warm: use the first 1,000 codes. The script requests each one once in `setup()` so they are
  all cached, then picks codes at random from that set.
- Cold: every request uses a code that has never been requested, so it always misses Redis.
  The script hands out codes by global iteration number and runs a fixed number of iterations
  (`ITERATIONS`), which must stay below the number of seeded codes. The 300,000 seeded codes
  cover two 100,000-request runs plus the warm set. Between cold runs, re-seed or flush the
  cached `long_url:*` keys.

To confirm each run did what it claims, compare `keyspace_hits` and `keyspace_misses` from
`docker compose -p snipurl-bench exec redis redis-cli INFO stats` before and after the run.
A warm run should add about one hit per request and almost no misses. A cold run should add
one miss per request.

## Draft k6 script

This is the starting point, to be finalised after we discuss the questions below. It would
live at `bench/redirect.js`.

```js
import http from "k6/http";
import exec from "k6/execution";
import { SharedArray } from "k6/data";

const BASE_URL = __ENV.BASE_URL || "http://127.0.0.1:8000";
const MODE = __ENV.MODE || "warm"; // "warm" or "cold"
const VUS = Number(__ENV.VUS || 10);
const WARM_SET = 1000;

const codes = new SharedArray("codes", () => open("./codes.txt").split("\n").filter(Boolean));

// Only a 302 counts as success; 404, 429 and 5xx all count toward http_req_failed.
http.setResponseCallback(http.expectedStatuses(302));

export const options = {
  maxRedirects: 0, // time the redirect response, not the destination site
  summaryTrendStats: ["avg", "p(50)", "p(95)", "p(99)", "max"],
  scenarios: {
    redirects:
      MODE === "cold"
        ? { executor: "shared-iterations", vus: VUS, iterations: Number(__ENV.ITERATIONS || 100000), maxDuration: "5m" }
        : { executor: "constant-vus", vus: VUS, duration: __ENV.DURATION || "60s" },
  },
};

export function setup() {
  if (MODE === "warm") {
    for (const code of codes.slice(0, WARM_SET)) http.get(`${BASE_URL}/${code}`);
  }
}

export default function () {
  const index = MODE === "cold"
    ? exec.scenario.iterationInTest // each code is used once, so every request misses the cache
    : Math.floor(Math.random() * WARM_SET);
  http.get(`${BASE_URL}/${codes[index]}`);
}
```

One run per scenario and concurrency level, for example:

```sh
k6 run -e MODE=warm -e VUS=50 --summary-export bench/results/warm-50.json bench/redirect.js
k6 run -e MODE=cold -e VUS=50 -e ITERATIONS=100000 --summary-export bench/results/cold-50.json bench/redirect.js
```

Where the numbers come from in the k6 summary:

| Result | k6 metric |
| --- | --- |
| Requests per second | `http_reqs` rate |
| p50, p95, p99 latency | `http_req_duration` p(50), p(95), p(99) |
| Error rate | `http_req_failed` rate |

## Procedure for each run

1. Start a fresh benchmark stack and seed it.
2. Do a 10-second warm-up at the same concurrency and discard it (Bun's JIT, connection pools).
3. Run the measurement.
4. Check the Redis `INFO stats` counters and the API logs for errors.
5. Repeat each run three times and report the median of the three. Keep the raw JSON summaries.

## Things that will move the numbers

- The API logs one line per redirect. That is the real behaviour, but it costs throughput.
  We should decide whether to measure with it on (honest) or also report a run without it.
- The postgres.js pool holds at most 10 connections by default, which caps cold-cache concurrency.
- Every 150 seconds the hit-count flush writes to PostgreSQL. A 60-second run may or may not
  include one, so note whether it did.
- Redis runs with `appendonly yes` (fsync every second).
- Laptop CPU frequency scaling and thermal throttling. Use a performance governor if possible
  and record it.

## How results go into the README

Only numbers that were actually measured, in this shape, with the environment written next to them:

| Scenario | VUs | Requests/s | p50 (ms) | p95 (ms) | p99 (ms) | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Warm cache | 10 | | | | | |
| Cold cache | 10 | | | | | |

## Questions to settle first

1. Closed model (a fixed number of virtual users, as above) or open model (a fixed arrival
   rate with k6's `constant-arrival-rate`)? The open model avoids coordinated omission and is
   the better latency measure under a target load. The closed model is simpler for finding
   the throughput ceiling. We could do one sweep of each.
2. Which concurrency levels and run lengths?
3. Separate load-generator machine, or the same machine with that caveat in the README?
4. Measure with per-request logging on, off, or both?
5. Measure through the TLS proxy as well, or only the API port?
