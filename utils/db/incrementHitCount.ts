import sql from "../modules/dbConnection"

const incrementHitCount = async (dbTable: string, shortCode: string) => {
    try {
        const result = sql`UPDATE ${sql(dbTable)} SET hit_count = hit_count + 1 WHERE short_code = ${shortCode}`;

        return result;
    }
    catch (error) {
        console.error(`Error incrementing hit count for short code ${shortCode}:`, error);
        throw error;
    }
};

export default incrementHitCount;
