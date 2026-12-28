import initRedisClient from "../modules/initRedisClient";

// A Redis failure is treated as a cache miss so the caller falls back to PostgreSQL.
// An empty string is a deletion tombstone (see invalidateShortCode.ts) and is also a miss.
const getCachedRequest = async (shortCode: string): Promise<string | false> => {
    const redis = initRedisClient;
    try {
        const longUrl = await redis.get(`long_url:${shortCode}`);
        return longUrl || false;
    }
    catch (error) {
        console.error(`Redis read failed for short code ${shortCode}, falling back to PostgreSQL:`, (error as Error).message);
        return false;
    }
};


export default getCachedRequest;
