import dbConnection from "../modules/dbConnection";

// Inserts the mapping and relies on the UNIQUE constraint on short_code, so concurrent
// requests for the same code cannot both succeed. Returns null when the code is taken.
// expires_at is left to the column default (14 days) so the expiry is defined in one place.
const storeShortCode = async (shortCode: string, longUrl: string, managementTokenHash: string) => {
    const sql = dbConnection;
    const dbTable = process.env.DB_TABLE || "urls"

    const rows = await sql<{ expires_at: Date }[]>`
        INSERT INTO ${sql(dbTable)} (long_url, short_code, management_token_hash)
        VALUES (${longUrl}, ${shortCode}, ${managementTokenHash})
        ON CONFLICT (short_code) DO NOTHING
        RETURNING expires_at
    `;

    return rows[0] ? { expiresAt: rows[0].expires_at } : null;
}

export default storeShortCode
