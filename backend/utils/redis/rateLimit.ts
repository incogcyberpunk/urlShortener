import type { RequestHandler } from "express";
import initRedisClient from "../modules/initRedisClient";
import config from "../modules/config";

type LimitName = keyof typeof config.rateLimit.limits;

// Fixed-window counter per client IP, stored in Redis so every API replica shares it.
// req.ip honours the `trust proxy` setting (TRUST_PROXY), so X-Forwarded-For is only used
// when it comes from a configured proxy. If Redis is unavailable the request is allowed
// (fail open) and the failure is logged.
const rateLimit = (name: LimitName): RequestHandler => async (req, res, next) => {
    // Read at request time so the limit can be changed without rebuilding the router.
    const limit = config.rateLimit.limits[name];
    if (limit === 0) return next();

    const { windowSeconds } = config.rateLimit;
    const window = Math.floor(Date.now() / 1000 / windowSeconds);
    const key = `rate:${name}:${req.ip ?? "unknown"}:${window}`;

    try {
        const results = await initRedisClient.multi().incr(key).expire(key, windowSeconds).exec();
        const count = Number(results?.[0]?.[1] ?? 0);
        if (count > limit) {
            const retryAfter = (window + 1) * windowSeconds - Math.floor(Date.now() / 1000);
            res.set("Retry-After", String(Math.max(retryAfter, 1)));
            res.status(429).json({ error: "Too many requests, please try again later" });
            return;
        }
    } catch (error) {
        console.error(`Rate limiter unavailable for ${name}, allowing request:`, (error as Error).message);
    }
    next();
};

export default rateLimit;
