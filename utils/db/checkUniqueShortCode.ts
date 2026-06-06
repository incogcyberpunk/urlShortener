import dbConnection from "../modules/dbConnection";

// const checkUniqueShortCode = async (short_code: string): Promise<boolean> => {
const checkUniqueShortCode = async (shortCode: string) => {
    const sql = dbConnection;
    const dbTable = process.env.DB_TABLE || "urls"
    try {
        const result = await sql`
            SELECT COUNT(*) FROM ${sql(dbTable)}
            WHERE short_code = ${shortCode}
        `
        return parseInt(result[0]?.count) === 0
    }
    catch (error) {
        console.error("Error checking unique short code:", error);
        throw error;
    }
    finally {
        await sql.end()
    }
};

export default checkUniqueShortCode;
