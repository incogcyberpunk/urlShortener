import dbConnection from "../postgres/dbConnection";

// const checkUniqueShortCode = async (short_code: string): Promise<boolean> => {
const checkUniqueShortCode = async (shortCode: string) => {
    try {
        const sql = dbConnection;
        const dbTable = process.env.DB_TABLE || "urls"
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
};

export default checkUniqueShortCode;
