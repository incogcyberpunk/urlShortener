import { afterAll, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { createHash } from "node:crypto";
import * as generator from "../utils/shortCode/generateShortCode";
import { type Created, createLink, postJson, redirect, redis, resetState, sql, startServer } from "./helpers";

// Lets a test choose the next generated codes; falls back to the real generator.
const realGenerate = generator.default;
const nextCodes: string[] = [];
mock.module("../utils/shortCode/generateShortCode", () => ({ default: () => nextCodes.shift() ?? realGenerate() }));

let server: Awaited<ReturnType<typeof startServer>>;
beforeAll(async () => {
    server = await startServer();
});
afterAll(() => server.close());
beforeEach(async () => {
    nextCodes.length = 0;
    await resetState();
});

const DAY_MS = 86_400_000;

describe("creating links", () => {
    test("a generated link returns JSON with the public short URL and a one-time management token", async () => {
        const res = await postJson(server.base, "/shorten", { longUrl: "https://example.com/a" });
        expect(res.status).toBe(201);
        expect(res.headers.get("cache-control")).toBe("no-store");

        const body = (await res.json()) as Created;
        expect(body.shortCode).toMatch(/^[0-9A-Za-z]{6}$/);
        expect(body.shortUrl).toBe(`https://sn.test/${body.shortCode}`);
        expect(body.managementToken).toMatch(/^[A-Za-z0-9_-]{43}$/);

        const [row] = await sql`SELECT long_url, management_token_hash FROM urls WHERE short_code = ${body.shortCode}`;
        expect(row!.long_url).toBe("https://example.com/a");
        expect(row!.management_token_hash).toBe(createHash("sha256").update(body.managementToken).digest("hex"));
    });

    test("a custom link uses the requested code", async () => {
        const link = await createLink(server.base, "https://example.com/b", "My_link-1");
        expect(link.shortCode).toBe("My_link-1");
        expect(link.shortUrl).toBe("https://sn.test/My_link-1");
        expect(link.managementToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    });

    test("links expire 14 days after creation by default", async () => {
        const before = Date.now();
        const link = await createLink(server.base);
        const lifetime = new Date(link.expiresAt).getTime() - before;
        expect(Math.abs(lifetime - 14 * DAY_MS)).toBeLessThan(60_000);
    });

    test("generated-code collisions are retried with a new code", async () => {
        await createLink(server.base, "https://example.com/first", "Taken1");
        nextCodes.push("Taken1", "Fresh2");
        const link = await createLink(server.base, "https://example.com/second");
        expect(link.shortCode).toBe("Fresh2");
    });

    test("generation gives up after a bounded number of collisions", async () => {
        await createLink(server.base, "https://example.com/first", "Taken1");
        nextCodes.push(...Array(5).fill("Taken1"));
        const res = await postJson(server.base, "/shorten", { longUrl: "https://example.com/second" });
        expect(res.status).toBe(503);
    });

    test.each([
        ["missing", undefined],
        ["not a string", 42],
        ["empty", ""],
        ["not a URL", "example.com/no-scheme"],
        ["ftp scheme", "ftp://example.com/file"],
        ["javascript scheme", "javascript:alert(1)"],
        ["longer than 2048 characters", `https://example.com/${"a".repeat(2048)}`],
    ])("rejects a malformed long URL (%s) with 400", async (_label, longUrl) => {
        expect((await postJson(server.base, "/shorten", { longUrl })).status).toBe(400);
        expect((await postJson(server.base, "/custom", { longUrl, customCode: "valid1" })).status).toBe(400);
    });

    test.each([
        ["missing", undefined],
        ["not a string", 123],
        ["empty", ""],
        ["16 characters", "a".repeat(16)],
        ["a space", "my link"],
        ["a slash", "a/b"],
        ["a dot", "a.b"],
        ["non-ASCII", "café"],
        ["reserved", "health"],
        ["reserved in another case", "READY"],
        ["reserved route name", "Shorten"],
        ["reserved delete", "delete"],
    ])("rejects a malformed custom code (%s) with 400", async (_label, customCode) => {
        const res = await postJson(server.base, "/custom", { longUrl: "https://example.com", customCode });
        expect(res.status).toBe(400);
        expect(((await res.json()) as { error: unknown }).error).toBeString();
    });

    test("a duplicate custom code returns 409", async () => {
        await createLink(server.base, "https://example.com/1", "dupe");
        const res = await postJson(server.base, "/custom", { longUrl: "https://example.com/2", customCode: "dupe" });
        expect(res.status).toBe(409);
        const [row] = await sql`SELECT long_url FROM urls WHERE short_code = 'dupe'`;
        expect(row!.long_url).toBe("https://example.com/1");
    });

    test("concurrent requests for the same custom code produce exactly one success", async () => {
        const responses = await Promise.all(
            Array.from({ length: 20 }, (_, i) =>
                postJson(server.base, "/custom", { longUrl: `https://example.com/${i}`, customCode: "race" }),
            ),
        );
        const statuses = responses.map((res) => res.status).sort();
        expect(statuses.filter((s) => s === 201)).toHaveLength(1);
        expect(statuses.filter((s) => s === 409)).toHaveLength(19);
        expect(await sql`SELECT 1 FROM urls WHERE short_code = 'race'`).toHaveLength(1);
    });
});

describe("redirects", () => {
    test("a cold-cache redirect reads PostgreSQL and fills the cache until the link expires", async () => {
        const link = await createLink(server.base, "https://example.com/cold");
        expect(await redis.exists(`long_url:${link.shortCode}`)).toBe(0);

        const res = await redirect(server.base, link.shortCode);
        expect(res.status).toBe(302);
        expect(res.headers.get("location")).toBe("https://example.com/cold");

        expect(await redis.get(`long_url:${link.shortCode}`)).toBe("https://example.com/cold");
        const ttl = await redis.ttl(`long_url:${link.shortCode}`);
        expect(Math.abs(ttl - 14 * 86_400)).toBeLessThan(60);
        expect(await redis.get(`hit_count:${link.shortCode}`)).toBe("1");
    });

    test("a warm-cache redirect is served from Redis", async () => {
        const link = await createLink(server.base, "https://example.com/original");
        await redirect(server.base, link.shortCode);
        // Change only the cached copy: the response proves which store answered.
        await redis.set(`long_url:${link.shortCode}`, "https://example.com/from-cache", "KEEPTTL");

        const res = await redirect(server.base, link.shortCode);
        expect(res.status).toBe(302);
        expect(res.headers.get("location")).toBe("https://example.com/from-cache");
        expect(await redis.get(`hit_count:${link.shortCode}`)).toBe("2");
    });

    test("an expired link returns 404 and is not cached", async () => {
        const link = await createLink(server.base);
        await sql`UPDATE urls SET expires_at = NOW() - INTERVAL '1 second' WHERE short_code = ${link.shortCode}`;

        expect((await redirect(server.base, link.shortCode)).status).toBe(404);
        expect(await redis.exists(`long_url:${link.shortCode}`)).toBe(0);
    });

    test("an unknown code returns 404", async () => {
        expect((await redirect(server.base, "nope42")).status).toBe(404);
    });

    test("health and readiness endpoints are not treated as short codes", async () => {
        expect((await fetch(`${server.base}/health`)).status).toBe(200);
        const ready = await fetch(`${server.base}/ready`);
        expect(ready.status).toBe(200);
        expect(await ready.json()).toEqual({ postgres: "ok", redis: "ok" });
    });
});
