import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import flushCounts from "../utils/redis/flushCounts";
import { createLink, hitCountInDb, redirect, redis, resetState, sql, startServer } from "./helpers";

let server: Awaited<ReturnType<typeof startServer>>;
beforeAll(async () => {
    server = await startServer();
});
afterAll(() => server.close());
beforeEach(resetState);

describe("hit-count flushing", () => {
    test("moves buffered hits from Redis to PostgreSQL", async () => {
        const a = await createLink(server.base);
        const b = await createLink(server.base);
        for (let i = 0; i < 3; i++) await redirect(server.base, a.shortCode);
        await redirect(server.base, b.shortCode);

        await flushCounts();

        expect(await hitCountInDb(a.shortCode)).toBe(3);
        expect(await hitCountInDb(b.shortCode)).toBe(1);
        expect(await redis.keys("hit_count:*")).toEqual([]);
    });

    test("a PostgreSQL failure puts the claimed counts back in Redis, and the next flush applies them once", async () => {
        const link = await createLink(server.base);
        await redis.set(`hit_count:${link.shortCode}`, "5");
        // Any UPDATE that raises hit_count now fails inside PostgreSQL.
        await sql`ALTER TABLE urls ADD CONSTRAINT test_block_hit_updates CHECK (hit_count = 0) NOT VALID`;
        try {
            await expect(flushCounts()).rejects.toThrow(/test_block_hit_updates/);
            expect(await redis.get(`hit_count:${link.shortCode}`)).toBe("5");
            expect(await hitCountInDb(link.shortCode)).toBe(0);
        } finally {
            await sql`ALTER TABLE urls DROP CONSTRAINT test_block_hit_updates`;
        }

        await flushCounts();
        expect(await hitCountInDb(link.shortCode)).toBe(5);
        expect(await redis.exists(`hit_count:${link.shortCode}`)).toBe(0);

        await flushCounts();
        expect(await hitCountInDb(link.shortCode)).toBe(5);
    });

    test("hits recorded while PostgreSQL is failing are kept alongside the restored ones", async () => {
        const link = await createLink(server.base);
        await redis.set(`hit_count:${link.shortCode}`, "2");
        await sql`ALTER TABLE urls ADD CONSTRAINT test_block_hit_updates CHECK (hit_count = 0) NOT VALID`;
        try {
            await flushCounts().catch(() => undefined);
            await redirect(server.base, link.shortCode);
        } finally {
            await sql`ALTER TABLE urls DROP CONSTRAINT test_block_hit_updates`;
        }
        await flushCounts();
        expect(await hitCountInDb(link.shortCode)).toBe(3);
    });

    test("overlapping calls share one run instead of starting a second", async () => {
        const link = await createLink(server.base);
        await redis.set(`hit_count:${link.shortCode}`, "4");

        const first = flushCounts();
        const second = flushCounts();
        expect(second).toBe(first);
        await Promise.all([first, second]);

        expect(await hitCountInDb(link.shortCode)).toBe(4);
    });

    test("counters for deleted links are discarded without failing the batch", async () => {
        const kept = await createLink(server.base);
        await redis.set("hit_count:gone123", "7");
        await redis.set(`hit_count:${kept.shortCode}`, "1");

        await flushCounts();

        expect(await hitCountInDb(kept.shortCode)).toBe(1);
        expect(await redis.keys("hit_count:*")).toEqual([]);
    });
});
