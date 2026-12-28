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

// Express `trust proxy`: unset means "no proxy", so req.ip is the TCP peer address.
const toTrustProxy = (value: string | undefined): false | number | string[] => {
    if (value === undefined || value === "" || value === "false") return false;
    if (value === "true") {
        throw new Error("TRUST_PROXY=true would trust any client-supplied X-Forwarded-For. Set a hop count or the proxy addresses instead.");
    }
    if (/^\d+$/.test(value)) return Number(value);
    return value.split(",").map((entry) => entry.trim()).filter(Boolean);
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

    const windowSeconds = toCount("RATE_LIMIT_WINDOW_SECONDS", env.RATE_LIMIT_WINDOW_SECONDS, 60);
    if (windowSeconds < 1) throw new Error("RATE_LIMIT_WINDOW_SECONDS must be at least 1");

    return {
        port,
        publicBaseUrl,
        frontendOrigin: toOrigin("FRONTEND_URL", setting("FRONTEND_URL", "http://localhost:3000")),
        trustProxy: toTrustProxy(env.TRUST_PROXY),
        rateLimit: {
            windowSeconds,
            // Requests per client IP per window. 0 disables the limit for that route.
            limits: {
                shorten: toCount("RATE_LIMIT_SHORTEN", env.RATE_LIMIT_SHORTEN, 30),
                custom: toCount("RATE_LIMIT_CUSTOM", env.RATE_LIMIT_CUSTOM, 10),
                delete: toCount("RATE_LIMIT_DELETE", env.RATE_LIMIT_DELETE, 10),
                redirect: toCount("RATE_LIMIT_REDIRECT", env.RATE_LIMIT_REDIRECT, 600),
            },
        },
    };
};

const config = loadConfig(process.env);

export default config;
