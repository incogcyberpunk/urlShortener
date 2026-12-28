import initRedisClient from "../modules/initRedisClient";
import sql from "../modules/dbConnection";

// Hits are buffered in Redis and flushed in batches. While Redis is unavailable each hit is
// written straight to PostgreSQL instead. A hit is only lost if both writes fail, and that is logged.
const maintainHitCount = async (shortCode: string) => {
    const redis = initRedisClient;

    try {
        await redis.incr(`hit_count:${shortCode}`);
        return;
    } catch (error) {
        console.error(`Redis hit counter failed for short code ${shortCode}, writing to PostgreSQL:`, (error as Error).message);
    }

    try {
        const dbTable = process.env.DB_TABLE || "urls";
        await sql`UPDATE ${sql(dbTable)} SET hit_count = hit_count + 1 WHERE short_code = ${shortCode}`;
    } catch (error) {
        console.error(`Hit lost for short code ${shortCode}: Redis and PostgreSQL writes both failed:`, error);
    }
}

export default maintainHitCount;
