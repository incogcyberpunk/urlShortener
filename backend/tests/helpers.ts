import { once } from "node:events";
import type { AddressInfo } from "node:net";
import app from "../app";
import sql from "../utils/modules/dbConnection";
import redis from "../utils/modules/initRedisClient";

export { sql, redis };

export type Created = { shortCode: string; shortUrl: string; managementToken: string; expiresAt: string };

export const startServer = async () => {
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const { port } = server.address() as AddressInfo;
    return {
        base: `http://127.0.0.1:${port}`,
        close: () => new Promise<void>((resolve) => {
            server.close(() => resolve());
            server.closeAllConnections();
        }),
    };
};

export const resetState = async () => {
    await sql`TRUNCATE urls`;
    await redis.flushdb();
};

export const postJson = (base: string, path: string, body: unknown, headers: Record<string, string> = {}) =>
    fetch(`${base}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
    });

export const createLink = async (base: string, longUrl = "https://example.com/page", customCode?: string): Promise<Created> => {
    const res = customCode
        ? await postJson(base, "/custom", { longUrl, customCode })
        : await postJson(base, "/shorten", { longUrl });
    if (res.status !== 201) throw new Error(`Expected 201, got ${res.status}: ${await res.text()}`);
    return res.json() as Promise<Created>;
};

export const redirect = (base: string, shortCode: string) => fetch(`${base}/${shortCode}`, { redirect: "manual" });

export const deleteLink = (base: string, shortCode: string, token?: string) =>
    postJson(base, "/delete", { shortCode }, token ? { Authorization: `Bearer ${token}` } : {});

export const hitCountInDb = async (shortCode: string) => {
    const rows = await sql<{ hit_count: string }[]>`SELECT hit_count FROM urls WHERE short_code = ${shortCode}`;
    return rows[0] ? Number(rows[0].hit_count) : null;
};

// Simulates a Redis outage from the API's point of view: the client is disconnected, so
// every command fails immediately, exactly as it does while the server is unreachable.
export const withRedisDown = async (fn: () => Promise<void>) => {
    redis.disconnect();
    while (redis.status !== "end") await Bun.sleep(5);
    try {
        await fn();
    } finally {
        await redis.connect();
    }
};
