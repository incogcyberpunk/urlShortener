import initRedisClient from "../modules/initRedisClient";
import sql from "../modules/dbConnection";

const flushCounts = async () => {
    const redis = initRedisClient;
    const dbTable = process.env.DB_TABLE || "urls";

    try {

        const keys: string[] = [];
        let cursor = '0'; // Start with the initial cursor
        do {
            // scan roughly 100 entries in the redis bucket, then filter out the hit_count:* keys and add them to the keys array
            const [nextCursor, foundKeys] = await redis.scan(cursor, 'MATCH', 'hit_count:*', 'COUNT', 100);
            cursor = nextCursor; // Update the cursor for the next iteration
            keys.push(...foundKeys);
        } while (cursor !== '0'); // Continue until the cursor returns to '0'

        for (const key of keys) {
            const shortCode = key.split(':')[1]!;
            const count = await redis.getdel(key);
            if (count) {
                await sql`
                    UPDATE ${sql(dbTable)} 
                    SET hit_count = hit_count + ${parseInt(count, 10)}
                    WHERE short_code = ${shortCode}
                `
            }
        }
        console.log(`Flushed hit counts for ${keys.length} short codes from Redis to PostgreSQL.`);
    }
    catch (error) {
        console.error('Error flushing counts from Redis to PostgreSQL:', error);
        throw error;
    }
};

export default flushCounts;
