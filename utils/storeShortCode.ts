import dbConnection from "./dbConnection";

const storeShortCode = async (shortCode: string, longUrl: string, expiresAt?: string) => {
    const sql = await dbConnection()
    const dbTable = process.env.DB_TABLE || "urls"
    const expiresAtValue = expiresAt ?? new Date(Date.now() + 7 * 86400 * 1000).toISOString() // Default to 7 days from now

    try {
        await sql`
            INSERT INTO ${sql(dbTable)} ("longUrl", "shortCode", "expiresAt")
            VALUES (${longUrl}, ${shortCode}, ${expiresAtValue})
        `;

        return true
    } catch (error) {
        throw error
    }
}

export default storeShortCode
