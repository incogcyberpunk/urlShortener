// Runtime settings, read and validated once at startup. Invalid values throw so a
// misconfigured container fails immediately instead of serving wrong short URLs.
type Env = Record<string, string | undefined>;

const toOrigin = (name: string, value: string): string => {
    let url: URL;
    try {
        url = new URL(value);
    } catch {
        throw new Error(`${name} must be an absolute URL, got "${value}"`);
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
        throw new Error(`${name} must use http or https, got "${value}"`);
    }
    if (url.pathname !== "/" || url.search || url.hash || url.username || url.password) {
        throw new Error(`${name} must be an origin such as https://snip.example.com (no path, query or credentials), got "${value}"`);
    }
    return url.origin;
};

const toCount = (name: string, value: string | undefined, fallback: number): number => {
    if (value === undefined || value === "") return fallback;
    if (!/^\d+$/.test(value)) throw new Error(`${name} must be a non-negative integer, got "${value}"`);
    return Number(value);
};

export const loadConfig = (env: Env) => {
    const production = env.NODE_ENV === "production";
    const port = toCount("PORT", env.PORT, 8000);

    const setting = (name: string, developmentDefault: string): string => {
        const value = env[name];
        if (value) return value;
        if (production) throw new Error(`${name} is required when NODE_ENV=production`);
        return developmentDefault;
    };

    const publicBaseUrl = toOrigin("PUBLIC_BASE_URL", setting("PUBLIC_BASE_URL", `http://localhost:${port}`));
    if (production && !publicBaseUrl.startsWith("https://")) {
        throw new Error("PUBLIC_BASE_URL must use https when NODE_ENV=production");
    }

    return {
        port,
        publicBaseUrl,
        frontendOrigin: toOrigin("FRONTEND_URL", setting("FRONTEND_URL", "http://localhost:3000")),
    };
};

const config = loadConfig(process.env);

export default config;
