// Custom codes: 1-15 characters from [A-Za-z0-9_-]. Codes are case-sensitive, but Express
// matches routes case-insensitively, so reserved names are compared in lower case.
export const SHORT_CODE_PATTERN = /^[A-Za-z0-9_-]{1,15}$/;

export const RESERVED_CODES = new Set(["health", "ready", "shorten", "custom", "delete"]);

export const isReservedCode = (code: string): boolean => RESERVED_CODES.has(code.toLowerCase());

// Returns an error message, or null when the code is acceptable.
const validateCustomCode = (code: unknown): string | null => {
    if (typeof code !== "string" || !SHORT_CODE_PATTERN.test(code)) {
        return "Custom code must be 1-15 characters using only letters, digits, '-' or '_'";
    }
    if (isReservedCode(code)) {
        return `"${code}" is reserved, please choose a different custom code`;
    }
    return null;
};

export default validateCustomCode;
