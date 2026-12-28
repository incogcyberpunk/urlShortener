import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import config from "../utils/modules/config";
import { createLink, deleteLink, postJson, redirect, resetState, startServer } from "./helpers";

let server: Awaited<ReturnType<typeof startServer>>;
const original = { ...config.rateLimit.limits };
const originalWindow = config.rateLimit.windowSeconds;

beforeAll(async () => {
    server = await startServer();
});
afterAll(() => server.close());
beforeEach(async () => {
    // A long window so a window boundary cannot reset the counters halfway through a test.
    config.rateLimit.windowSeconds = 3600;
    await resetState();
});
afterEach(() => {
    Object.assign(config.rateLimit.limits, original);
    config.rateLimit.windowSeconds = originalWindow;
});

describe("rate limits", () => {
    test("random-link creation returns 429 with Retry-After once the limit is used up", async () => {
        config.rateLimit.limits.shorten = 2;
        const send = () => postJson(server.base, "/shorten", { longUrl: "https://example.com" });
        expect((await send()).status).toBe(201);
        expect((await send()).status).toBe(201);

        const limited = await send();
        expect(limited.status).toBe(429);
        const retryAfter = Number(limited.headers.get("retry-after"));
        expect(retryAfter).toBeGreaterThanOrEqual(1);
        expect(retryAfter).toBeLessThanOrEqual(config.rateLimit.windowSeconds);
    });

    test("custom-link creation has its own limit", async () => {
        config.rateLimit.limits.custom = 1;
        expect((await postJson(server.base, "/custom", { longUrl: "https://example.com", customCode: "one" })).status).toBe(201);
        expect((await postJson(server.base, "/custom", { longUrl: "https://example.com", customCode: "two" })).status).toBe(429);
        // Random-link creation is counted separately.
        expect((await postJson(server.base, "/shorten", { longUrl: "https://example.com" })).status).toBe(201);
    });

    test("deletion attempts are limited, including failed ones", async () => {
        config.rateLimit.limits.delete = 2;
        const link = await createLink(server.base);
        expect((await deleteLink(server.base, link.shortCode, "z".repeat(43))).status).toBe(403);
        expect((await deleteLink(server.base, link.shortCode, "z".repeat(43))).status).toBe(403);
        expect((await deleteLink(server.base, link.shortCode, link.managementToken)).status).toBe(429);
    });

    test("redirects use a separate limit, and 0 disables a limit", async () => {
        config.rateLimit.limits.redirect = 0;
        const link = await createLink(server.base);
        for (let i = 0; i < 20; i++) expect((await redirect(server.base, link.shortCode)).status).toBe(302);

        config.rateLimit.limits.redirect = 1;
        expect((await redirect(server.base, link.shortCode)).status).toBe(302);
        expect((await redirect(server.base, link.shortCode)).status).toBe(429);
    });

    test("a client cannot dodge the limit with a forged X-Forwarded-For header", async () => {
        config.rateLimit.limits.shorten = 1;
        const send = (ip: string) => postJson(server.base, "/shorten", { longUrl: "https://example.com" }, { "X-Forwarded-For": ip });
        expect((await send("203.0.113.1")).status).toBe(201);
        expect((await send("203.0.113.2")).status).toBe(429);
    });
});
