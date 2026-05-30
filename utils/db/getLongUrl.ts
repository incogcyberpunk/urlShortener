import dbConnection from "../postgres/dbConnection";

const getLongUrl = async (shortCode: string) => {
    const sql = dbConnection;
    const dbTable = process.env.DB_TABLE || "urls"

    try {
        const result = await sql`
        SELECT long_url FROM ${sql(dbTable)}
        WHERE short_code = ${shortCode} AND expires_at > NOW()
        `
        if (!result || result.length === 0) {
            return null
        }

        return result?.[0]?.long_url ?? null
    }
    catch (error) {
        throw error
    }
}

export default getLongUrl


