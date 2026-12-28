import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, spyOn, test } from "bun:test";
import cacheRequest from "../utils/redis/cacheRequest";
import { createLink, deleteLink, postJson, redirect, redis, resetState, sql, startServer } from "./helpers";

let server: Awaited<ReturnType<typeof startServer>>;
beforeAll(async () => {
    server = await startServer();
});
afterAll(() => server.close());
beforeEach(resetState);

describe("deleting links", () => {
    test("is rejected with 401 without a well-formed bearer token", async () => {
        const link = await createLink(server.base);
        for (const headers of [{} as Record<string, string>, { Authorization: link.managementToken }, { Authorization: `Basic ${link.managementToken}` }, { Authorization: "Bearer " }]) {
            const res = await postJson(server.base, "/delete", { shortCode: link.shortCode }, headers);
            expect(res.status).toBe(401);
            expect(res.headers.get("www-authenticate")).toBe("Bearer");
        }
        expect((await redirect(server.base, link.shortCode)).status).toBe(302);
    });

    test("is rejected with 403 for a wrong token or another link's token", async () => {
        const link = await createLink(server.base);
        const other = await createLink(server.base);
        expect((await deleteLink(server.base, link.shortCode, "x".repeat(43))).status).toBe(403);
        expect((await deleteLink(server.base, link.shortCode, other.managementToken)).status).toBe(403);
        expect((await redirect(server.base, link.shortCode)).status).toBe(302);
    });

    test("returns 404 for a code that does not exist", async () => {
        const link = await createLink(server.base);
        expect((await deleteLink(server.base, "missing1", link.managementToken)).status).toBe(404);
    });

    test("returns 400 when the short code is missing", async () => {
        const link = await createLink(server.base);
        expect((await postJson(server.base, "/delete", {}, { Authorization: `Bearer ${link.managementToken}` })).status).toBe(400);
    });

    test("succeeds with the management token and removes the row and its hit counter", async () => {
        const link = await createLink(server.base);
        await redirect(server.base, link.shortCode);
        expect(await redis.get(`hit_count:${link.shortCode}`)).toBe("1");

        const res = await deleteLink(server.base, link.shortCode, link.managementToken);
        expect(res.status).toBe(200);
        expect(await sql`SELECT 1 FROM urls WHERE short_code = ${link.shortCode}`).toHaveLength(0);
        expect(await redis.exists(`hit_count:${link.shortCode}`)).toBe(0);
        // The second attempt finds nothing to delete.
        expect((await deleteLink(server.base, link.shortCode, link.managementToken)).status).toBe(404);
    });

    test("a deleted link cannot redirect from a previously warm cache", async () => {
        const link = await createLink(server.base, "https://example.com/warm");
        expect((await redirect(server.base, link.shortCode)).status).toBe(302);
        expect(await redis.get(`long_url:${link.shortCode}`)).toBe("https://example.com/warm");

        expect((await deleteLink(server.base, link.shortCode, link.managementToken)).status).toBe(200);
        expect((await redirect(server.base, link.shortCode)).status).toBe(404);
    });

    test("a cold-cache read that finishes after the delete cannot re-cache the deleted URL", async () => {
        const link = await createLink(server.base, "https://example.com/racing");
        const [row] = await sql`SELECT long_url, expires_at FROM urls WHERE short_code = ${link.shortCode}`;

        expect((await deleteLink(server.base, link.shortCode, link.managementToken)).status).toBe(200);
        // A redirect that read the row before the delete now tries to fill the cache.
        await cacheRequest(link.shortCode, row!.long_url, row!.expires_at);

        expect((await redirect(server.base, link.shortCode)).status).toBe(404);
    });

    test("links created before management tokens existed cannot be deleted", async () => {
        await sql`INSERT INTO urls (short_code, long_url) VALUES ('legacy', 'https://example.com/old')`;
        const someToken = (await createLink(server.base)).managementToken;
        expect((await deleteLink(server.base, "legacy", someToken)).status).toBe(403);
    });

    test("the old unauthenticated body-only request no longer deletes anything", async () => {
        const link = await createLink(server.base);
        expect((await postJson(server.base, "/delete", { shortCode: link.shortCode })).status).toBe(401);
        expect(await sql`SELECT 1 FROM urls WHERE short_code = ${link.shortCode}`).toHaveLength(1);
    });
});

describe("management token secrecy", () => {
    const spies = [spyOn(console, "log"), spyOn(console, "warn"), spyOn(console, "error")];
    afterEach(() => spies.forEach((spy) => spy.mockClear()));

    test("the raw token never reaches the short URL, logs, Redis, or PostgreSQL", async () => {
        const link = await createLink(server.base, "https://example.com/secret");
        await redirect(server.base, link.shortCode);
        await deleteLink(server.base, link.shortCode, "y".repeat(43));
        await deleteLink(server.base, link.shortCode, link.managementToken);

        expect(link.shortUrl).not.toContain(link.managementToken);

        const logged = spies.flatMap((spy) => spy.mock.calls.flat()).map(String).join("\n");
        expect(logged).not.toContain(link.managementToken);

        const keys = await redis.keys("*");
        const values = await Promise.all(keys.map((key) => redis.type(key).then((type) => (type === "string" ? redis.get(key) : ""))));
        expect([...keys, ...values].join("\n")).not.toContain(link.managementToken);

        const stored = await sql`SELECT 1 FROM urls WHERE management_token_hash = ${link.managementToken} OR long_url LIKE ${"%" + link.managementToken + "%"}`;
        expect(stored).toHaveLength(0);
    });

    afterAll(() => spies.forEach((spy) => spy.mockRestore()));
});
