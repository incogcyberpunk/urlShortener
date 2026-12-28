import app from "./app";
import config from "./utils/modules/config";
import flushCounts, { restoreClaimedCounts, waitForRunningFlush } from "./utils/redis/flushCounts";
import redis from "./utils/modules/initRedisClient";
import sql from "./utils/modules/dbConnection";

const FLUSH_INTERVAL_SECONDS = 150;
// Docker sends SIGKILL 10 seconds after SIGTERM by default, so give up before that.
const SHUTDOWN_TIMEOUT_MS = 8000;

const server = app.listen(config.port, () => {
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : config.port;
    console.log(`Server started at port ${port}`)
});

const flushTimer = setInterval(() => {
    flushCounts().catch((error) => console.error('Error flushing counts from Redis to PostgreSQL:', error));
}, FLUSH_INTERVAL_SECONDS * 1000);

let shuttingDown = false;

const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`${signal} received, shutting down`);

    const forceExit = setTimeout(() => {
        console.error(`Shutdown did not finish within ${SHUTDOWN_TIMEOUT_MS} ms, forcing exit`);
        // A flush stuck on PostgreSQL may hold hits it took out of Redis: put them back first,
        // giving Redis at most one second so the exit still happens before Docker's SIGKILL.
        void Promise.race([restoreClaimedCounts(), Bun.sleep(1000)]).finally(() => process.exit(1));
    }, SHUTDOWN_TIMEOUT_MS);
    forceExit.unref();

    let exitCode = 0;
    const step = async (name: string, action: () => Promise<unknown>) => {
        try {
            await action();
        } catch (error) {
            exitCode = 1;
            console.error(`Shutdown step "${name}" failed:`, error);
        }
    };

    clearInterval(flushTimer);
    // Stop accepting connections and wait for in-flight requests to finish.
    await step('stop HTTP server', () => new Promise<void>((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
        server.closeIdleConnections();
    }));
    // No new hits can arrive now. Let a running flush finish, then flush what is left.
    // If PostgreSQL is unavailable the counts stay in Redis for the next start.
    await waitForRunningFlush();
    await step('flush hit counts', flushCounts);
    await step('close Redis', () => redis.quit().catch((error) => {
        redis.disconnect();
        throw error;
    }));
    await step('close PostgreSQL', () => sql.end({ timeout: 5 }));

    console.log(`Shutdown complete, exit code ${exitCode}`);
    // Exit once the event loop is empty. If a handle were still open, the forced exit above fires.
    process.exitCode = exitCode;
};

process.once('SIGTERM', () => void shutdown('SIGTERM'));
process.once('SIGINT', () => void shutdown('SIGINT'));
