import initRedisClient from "../modules/initRedisClient";

const maintainHitCount = async (shortCode: string) => {
    const redis = initRedisClient;

    try {
        await redis.incr(`hit_count:${shortCode}`);
    } catch (error) {
        console.error(`Error incrementing hit count for short code ${shortCode} in Redis:`, error);
    }
}

export default maintainHitCount;

