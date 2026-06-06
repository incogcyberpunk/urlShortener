import dbConnection from "../modules/dbConnection"

interface longUrlResult {
    long_url: string;
    expires_at: Date;
}

const getLongUrl = async (shortCode: string): Promise<{ longUrl: string, expiresAt: Date } | null> => {
    const sql = dbConnection;
    const dbTable = process.env.DB_TABLE || "urls"

    try {
        const result = await sql<longUrlResult[]>`
        SELECT long_url,expires_at FROM ${sql(dbTable)}
        WHERE short_code = ${shortCode} AND expires_at > NOW()
        `
        if (!result[0] || result?.length === 0) return null;

        // Return the long URL if found along with the expires_at value
        return {
            longUrl: result[0].long_url,
            expiresAt: result[0].expires_at
        }
    }
    catch (error) {
        throw error
    }
    finally {
        await sql.end()
    }
}

export default getLongUrl


