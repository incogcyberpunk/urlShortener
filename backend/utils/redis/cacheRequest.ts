import initRedisClient from "../modules/initRedisClient";

// Best effort: a failed cache write is logged and never blocks the redirect.
// NX keeps a racing cold-cache read from overwriting a deletion tombstone with a stale URL.
const cacheRequest = async (shortCode: string, longUrl: string, expiresAt: Date) => {
    const redis = initRedisClient;
    const ttlInSeconds = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000);

    if (ttlInSeconds <= 0) {
        console.warn(`short code ${shortCode} has already expired, not caching the long URL`);
        return;
    }

    try {
        const stored = await redis.set(`long_url:${shortCode}`, longUrl, "EX", ttlInSeconds, "NX");
        if (stored) console.log(`Cached long URL for short code ${shortCode} with TTL of ${ttlInSeconds} seconds`)
    }
    catch (error) {
        console.error(`Error caching request for short code ${shortCode}:`, (error as Error).message);
    }
};

export default cacheRequest;
