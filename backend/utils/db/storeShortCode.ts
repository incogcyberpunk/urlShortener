import dbConnection from "../modules/dbConnection";

// expires_at is left to the column default (14 days) so the expiry is defined in one place.
const storeShortCode = async (short_code: string, longUrl: string) => {
    const sql = dbConnection;
    const dbTable = process.env.DB_TABLE || "urls"

    try {
        await sql`
            INSERT INTO ${sql(dbTable)} (long_url, short_code)
            VALUES (${longUrl}, ${short_code})
        `;

        return true
    } catch (error) {
        throw error
    }
}

export default storeShortCode
