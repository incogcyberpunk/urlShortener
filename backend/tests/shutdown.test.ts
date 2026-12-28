import { beforeEach, expect, test } from "bun:test";
import { join } from "node:path";
import { createLink, hitCountInDb, redirect, redis, resetState } from "./helpers";

beforeEach(resetState);

// Runs the real entry point in a child process. The server must exit on its own with code 0:
// it only does that once the HTTP server, Redis client and PostgreSQL pool are all closed,
// because otherwise the forced-exit timer ends the process with code 1.
test("SIGTERM stops the server, flushes pending hits, closes connections and exits 0", async () => {
    const child = Bun.spawn(["bun", join(import.meta.dir, "../server.ts")], {
        cwd: join(import.meta.dir, ".."),
        env: { ...process.env, PORT: "0" },
        stdout: "pipe",
        stderr: "pipe",
    });

    let output = "";
    const reader = child.stdout.getReader();
    const decoder = new TextDecoder();
    const readUntil = async (pattern: RegExp) => {
        while (!pattern.test(output)) {
            const { value, done } = await reader.read();
            if (done) throw new Error(`Server exited early:\n${output}\n${await new Response(child.stderr).text()}`);
            output += decoder.decode(value);
        }
        return pattern.exec(output)!;
    };

    const port = (await readUntil(/Server started at port (\d+)/))[1];
    const base = `http://127.0.0.1:${port}`;
    const link = await createLink(base);
    expect((await redirect(base, link.shortCode)).status).toBe(302);
    expect(await redis.get(`hit_count:${link.shortCode}`)).toBe("1");

    const startedAt = performance.now();
    child.kill("SIGTERM");
    await readUntil(/Shutdown complete/);
    const exitCode = await child.exited;

    expect(exitCode).toBe(0);
    expect(performance.now() - startedAt).toBeLessThan(5000);
    expect(output).toContain("SIGTERM received");
    expect(await hitCountInDb(link.shortCode)).toBe(1);
    expect(await redis.exists(`hit_count:${link.shortCode}`)).toBe(0);
    await expect(fetch(`${base}/health`)).rejects.toThrow();
}, 15000);

// PostgreSQL that accepts connections and never answers: the final flush hangs until the forced
// exit, which must put the hits it took out of Redis back instead of dropping them.
test("a forced exit while PostgreSQL hangs puts the claimed hits back in Redis", async () => {
    const silentPostgres = Bun.listen({ hostname: "127.0.0.1", port: 0, socket: { data() {} } });
    try {
        await redis.set("hit_count:stuck1", "5");
        const child = Bun.spawn(["bun", join(import.meta.dir, "../server.ts")], {
            cwd: join(import.meta.dir, ".."),
            env: { ...process.env, PORT: "0", DB_PORT: String(silentPostgres.port) },
            stdout: "pipe",
            stderr: "pipe",
        });
        const reader = child.stdout.getReader();
        for (let out = ""; !out.includes("Server started");) {
            const { value, done } = await reader.read();
            if (done) throw new Error(`Server exited early: ${out}`);
            out += new TextDecoder().decode(value);
        }
        // Let the child's Redis client connect, so the final flush gets as far as claiming the hits.
        await Bun.sleep(1000);

        child.kill("SIGTERM");
        const exitCode = await child.exited;
        const stderr = await new Response(child.stderr).text();

        expect(exitCode).toBe(1);
        expect(stderr).toContain("forcing exit");
        expect(stderr).toContain("restored 1 hit counters to Redis");
        expect(await redis.get("hit_count:stuck1")).toBe("5");
    } finally {
        silentPostgres.stop(true);
    }
}, 20000);
