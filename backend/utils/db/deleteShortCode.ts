import { timingSafeEqual } from "node:crypto";
import sql from "../modules/dbConnection";

type DeleteCheck = "allowed" | "forbidden" | "not_found";

// Compares the stored digest with the digest of the presented token. Links created before
// management tokens existed have no digest and cannot be deleted through the API.
export const checkDeletePermission = async (shortCode: string, tokenHash: string): Promise<DeleteCheck> => {
    const dbTable: string = process.env.DB_TABLE || 'urls';
    const rows = await sql<{ management_token_hash: string | null }[]>`
        SELECT management_token_hash FROM ${sql(dbTable)} WHERE short_code = ${shortCode}
    `;
    if (!rows[0]) return "not_found";

    const stored = rows[0].management_token_hash;
    if (!stored || stored.length !== tokenHash.length) return "forbidden";
    return timingSafeEqual(Buffer.from(stored), Buffer.from(tokenHash)) ? "allowed" : "forbidden";
}

// Returns false when the row disappeared (or changed owner) since the permission check.
const deleteShortCode = async (shortCode: string, tokenHash: string): Promise<boolean> => {
    const dbTable: string = process.env.DB_TABLE || 'urls';
    const rows = await sql`
        DELETE FROM ${sql(dbTable)}
        WHERE short_code = ${shortCode} AND management_token_hash = ${tokenHash}
        RETURNING short_code
    `;
    return rows.length > 0;
}

export default deleteShortCode;
