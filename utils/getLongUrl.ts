import dbConnection from "./dbConnection";

const getLongUrl = async (shortCode: string) => {
    const sql = await dbConnection()
    const dbTable = process.env.DB_TABLE || "urls"

    try {
        const result = await sql`
        SELECT "longUrl" FROM ${sql(dbTable)}
        WHERE "shortCode" = ${shortCode} AND "expiresAt" > NOW()
    `
        if (!result || result.length === 0) {
            return null
        }

        return result?.[0]?.longUrl ?? null
    }
    catch (error) {
        throw error
    }
}

export default getLongUrl


