import sql from "../modules/dbConnection";

const deleteShortCode = async (shortCode: string): Promise<Boolean> => {
    const short_code: string = shortCode;
    const dbTable: string = process.env.DB_TABLE || 'urls';

    try {
        const result = await sql`
            DELETE FROM ${sql(dbTable)} WHERE
            short_code = ${short_code};
        `
        console.log(result)
        return true;
    } catch (error) {
        console.error('Error deleting short code:', error);
        throw error;
    }
    finally {
        await sql.end()
    }
}

export default deleteShortCode;

