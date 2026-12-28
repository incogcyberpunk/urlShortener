import { afterAll, beforeAll, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { createLink, deleteLink, hitCountInDb, postJson, redirect, redis, resetState, sql, startServer, withRedisDown } from "./helpers";

let server: Awaited<ReturnType<typeof startServer>>;
beforeAll(async () => {
    server = await startServer();
});
afterAll(() => server.close());
beforeEach(resetState);

describe("while Redis is unavailable", () => {
    test("a cold-cache redirect falls back to PostgreSQL and counts the hit there", async () => {
        const link = await createLink(server.base, "https://example.com/fallback");

        await withRedisDown(async () => {
            const res = await redirect(server.base, link.shortCode);
            expect(res.status).toBe(302);
            expect(res.headers.get("location")).toBe("https://example.com/fallback");
        });

        expect(await hitCountInDb(link.shortCode)).toBe(1);
    });

    test("a link that was cached before the outage still redirects", async () => {
        const link = await createLink(server.base, "https://example.com/was-warm");
        await redirect(server.base, link.shortCode);

        await withRedisDown(async () => {
            expect((await redirect(server.base, link.shortCode)).status).toBe(302);
        });
    });

    test("links can still be created (the rate limiter fails open)", async () => {
        await withRedisDown(async () => {
            expect((await postJson(server.base, "/shorten", { longUrl: "https://example.com/x" })).status).toBe(201);
            expect((await postJson(server.base, "/custom", { longUrl: "https://example.com/y", customCode: "offline" })).status).toBe(201);
        });
    });

    test("deletion is refused with 503 so no stale cache entry can outlive the row", async () => {
        const link = await createLink(server.base);
        await withRedisDown(async () => {
            expect((await deleteLink(server.base, link.shortCode, link.managementToken)).status).toBe(503);
        });
        expect(await sql`SELECT 1 FROM urls WHERE short_code = ${link.shortCode}`).toHaveLength(1);
        expect((await deleteLink(server.base, link.shortCode, link.managementToken)).status).toBe(200);
    });

    test("readiness stays OK and reports Redis as unavailable", async () => {
        await withRedisDown(async () => {
            const res = await fetch(`${server.base}/ready`);
            expect(res.status).toBe(200);
            expect(await res.json()).toEqual({ postgres: "ok", redis: "unavailable" });
        });
    });
});

test("a failed cache write does not prevent the redirect", async () => {
    const link = await createLink(server.base, "https://example.com/no-cache-write");
    const set = spyOn(redis, "set").mockRejectedValueOnce(new Error("simulated Redis write failure"));
    try {
        const res = await redirect(server.base, link.shortCode);
        expect(res.status).toBe(302);
        expect(res.headers.get("location")).toBe("https://example.com/no-cache-write");
        expect(set).toHaveBeenCalledTimes(1);
    } finally {
        set.mockRestore();
    }
});

test("a PostgreSQL failure on a cold lookup is a 500, not a 404", async () => {
    const link = await createLink(server.base);
    await sql`ALTER TABLE urls RENAME TO urls_offline`;
    try {
        const res = await redirect(server.base, link.shortCode);
        expect(res.status).toBe(500);
        expect(await res.json()).toEqual({ error: "Internal server error" });
    } finally {
        await sql`ALTER TABLE urls_offline RENAME TO urls`;
    }
});
