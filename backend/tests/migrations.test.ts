import { afterAll, beforeAll, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import { runMigrations } from "../utils/modules/runMigrations";
import { sql } from "./helpers";

// Uses its own database so dropping and recreating tables cannot affect the other tests.
const DB = "snipurl_migrations_test";
const env = process.env;
const connect = () =>
    postgres({ host: env.DB_HOST, port: Number(env.DB_PORT), user: env.DB_USER, password: env.DB_PASSWORD, database: DB, max: 1, onnotice: () => {} });

beforeAll(async () => {
    await sql.unsafe(`DROP DATABASE IF EXISTS ${DB}`);
    await sql.unsafe(`CREATE DATABASE ${DB}`);
});
afterAll(async () => {
    await sql.unsafe(`DROP DATABASE IF EXISTS ${DB} WITH (FORCE)`);
});

test("concurrent runs on a pre-tracking database apply each migration once and keep existing rows", async () => {
    // A database created by the old runner: table present, no schema_migrations.
    const setup = connect();
    await setup.unsafe(readFileSync(join(import.meta.dir, "../migrations/01-create-table.sql"), "utf-8"));
    await setup`INSERT INTO urls (short_code, long_url) VALUES ('kept', 'https://example.com/kept')`;
    await setup.end();

    const replicas = Array.from({ length: 4 }, connect);
    try {
        await Promise.all(replicas.map((replica) => runMigrations(replica)));
    } finally {
        await Promise.all(replicas.map((replica) => replica.end()));
    }

    const check = connect();
    try {
        const applied = await check`SELECT filename FROM schema_migrations ORDER BY filename`;
        expect(applied.map((row) => row.filename)).toEqual(["01-create-table.sql", "02-add-management-token.sql"]);

        const [kept] = await check`SELECT long_url, management_token_hash FROM urls WHERE short_code = 'kept'`;
        expect(kept).toEqual({ long_url: "https://example.com/kept", management_token_hash: null });

        // Running again is a no-op.
        await runMigrations(check);
        expect(await check`SELECT 1 FROM schema_migrations`).toHaveLength(2);
    } finally {
        await check.end();
    }
});
