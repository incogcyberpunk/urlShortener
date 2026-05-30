import dbConnection from "./dbConnection";

// const checkUniqueShortCode = async (shortCode: string): Promise<boolean> => {
const checkUniqueShortCode = async (shortCode: string) => {
    try {
        const sql = dbConnection;
        const dbTable = process.env.DB_TABLE || "urls"
        const result = await sql`
            SELECT COUNT(*) FROM ${sql(dbTable)}
            WHERE "shortCode" = ${shortCode}
        `
        return parseInt(result[0]?.count) === 0
    }
    catch (error) {
        console.error("Error checking unique short code:", error);
        throw error;
    }
};

export default checkUniqueShortCode;
