// Test preload. Points every test at the throwaway PostgreSQL and Redis from compose.test.yaml
// (override with TEST_* variables), never at the database configured in .env, because the
// tests truncate tables and flush Redis.
import { once } from "node:events";

const env = process.env;
Object.assign(env, {
    NODE_ENV: "test",
    DB_USER: env.TEST_DB_USER ?? "postgres",
    DB_PASSWORD: env.TEST_DB_PASSWORD ?? "test",
    DB_HOST: env.TEST_DB_HOST ?? "127.0.0.1",
    DB_PORT: env.TEST_DB_PORT ?? "55432",
    DB_NAME: env.TEST_DB_NAME ?? "snipurl_test",
    DB_TABLE: "urls",
    REDIS_HOST: env.TEST_REDIS_HOST ?? "127.0.0.1",
    REDIS_PORT: env.TEST_REDIS_PORT ?? "56379",
    PUBLIC_BASE_URL: "https://sn.test",
    FRONTEND_URL: "https://app.test",
    TRUST_PROXY: "",
    // High enough that only the rate-limit tests (which lower them) ever see a 429.
    RATE_LIMIT_SHORTEN: "1000",
    RATE_LIMIT_CUSTOM: "1000",
    RATE_LIMIT_DELETE: "1000",
    RATE_LIMIT_REDIRECT: "1000",
});

if (!env.DB_NAME!.endsWith("_test")) {
    throw new Error(`Refusing to run tests against "${env.DB_NAME}": the database name must end with _test`);
}

// Imported after the environment is set, because these modules read it when they load.
const { default: sql } = await import("../utils/modules/dbConnection");
const { default: redis } = await import("../utils/modules/initRedisClient");
const { runMigrations } = await import("../utils/modules/runMigrations");

await runMigrations(sql);
if (redis.status !== "ready") {
    await Promise.race([
        once(redis, "ready"),
        Bun.sleep(5000).then(() => {
            throw new Error(`Redis at ${env.REDIS_HOST}:${env.REDIS_PORT} is not reachable. Start it with: bun run test:deps`);
        }),
    ]);
}
