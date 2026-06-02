import initRedisClient from "../modules/initRedisClient";
import sql from "../modules/dbConnection";

const flushCounts = async () => {
    const redis = initRedisClient;
    const dbTable = process.env.DB_TABLE || "urls";

    try {
        const keys = await redis.keys('hit_count:*');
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
