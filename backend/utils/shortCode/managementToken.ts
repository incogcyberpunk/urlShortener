import { createHash, randomBytes } from "node:crypto";

// The raw token is returned to the link creator once. Only its SHA-256 digest is stored,
// so a database leak does not let anyone delete links.
export const hashManagementToken = (token: string): string =>
    createHash("sha256").update(token).digest("hex");

export const createManagementToken = () => {
    const token = randomBytes(32).toString("base64url");
    return { token, hash: hashManagementToken(token) };
};

// Returns the token from `Authorization: Bearer <token>`, or null when the header is missing or malformed.
export const readBearerToken = (header: string | undefined): string | null => {
    const match = /^Bearer ([A-Za-z0-9_-]{1,128})$/.exec(header ?? "");
    return match ? match[1]! : null;
};
