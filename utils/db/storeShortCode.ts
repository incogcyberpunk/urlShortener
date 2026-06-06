import dbConnection from "../modules/dbConnection";

const storeShortCode = async (short_code: string, longUrl: string, expiresAt?: string) => {
    const sql = dbConnection;
    const dbTable = process.env.DB_TABLE || "urls"
    const expiresAtValue = expiresAt ?? new Date(Date.now() + 7 * 86400 * 1000).toISOString() // Default to 7 days from now

    try {
        await sql`
            INSERT INTO ${sql(dbTable)} (long_url, short_code, expires_at)
            VALUES (${longUrl}, ${short_code}, ${expiresAtValue})
        `;

        return true
    } catch (error) {
        throw error
    }
    finally {
        await sql.end()
    }
}

export default storeShortCode
