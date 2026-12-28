import { Router, type Response } from "express";
import generateShortCode from "../utils/shortCode/generateShortCode";
import getCachedRequest from "../utils/redis/getCachedRequest";
import maintainHitCount from "../utils/redis/maintainHitCount";
import getLongUrl from "../utils/db/getLongUrl";
import cacheRequest from "../utils/redis/cacheRequest";
import storeShortCode from "../utils/db/storeShortCode";
import deleteShortCode, { checkDeletePermission } from "../utils/db/deleteShortCode";
import checkValidUrl from "../utils/longUrl/checkValidUrl";
import validateCustomCode, { isReservedCode } from "../utils/shortCode/validateCustomCode";
import { createManagementToken, hashManagementToken, readBearerToken } from "../utils/shortCode/managementToken";
import rateLimit from "../utils/redis/rateLimit";
import { clearHitCount, tombstoneCachedUrl } from "../utils/redis/invalidateShortCode";
import sql from "../utils/modules/dbConnection";
import redis from "../utils/modules/initRedisClient";
import config from "../utils/modules/config";

const router = Router();

const MAX_GENERATION_ATTEMPTS = 5;
const INVALID_URL_ERROR = "Invalid URL format. Please provide a valid URL starting with http:// or https://";

const readLongUrl = (body: unknown): unknown => {
    const longUrl = (body as { longUrl?: unknown } | undefined)?.longUrl;
    return typeof longUrl === "string" ? longUrl.trim() : longUrl;
};

// Stores the link with a new management token. Returns null when the code is already taken.
const createLink = async (shortCode: string, longUrl: string) => {
    const { token, hash } = createManagementToken();
    const stored = await storeShortCode(shortCode, longUrl, hash);
    if (!stored) return null;
    return {
        shortCode,
        shortUrl: `${config.publicBaseUrl}/${shortCode}`,
        managementToken: token,
        expiresAt: stored.expiresAt,
    };
};

// The body contains the management token, so browsers and proxies must not store it.
const sendCreated = (res: Response, link: NonNullable<Awaited<ReturnType<typeof createLink>>>) => {
    res.set("Cache-Control", "no-store").status(201).json(link);
};

// Liveness: the process is up and serving HTTP.
router.get('/health', (_req, res) => {
    res.status(200).json({ status: "ok" })
})

// Readiness: PostgreSQL must answer. Redis is reported but optional, because redirects fall back to PostgreSQL.
router.get('/ready', async (_req, res) => {
    const [postgres, cache] = await Promise.allSettled([sql`SELECT 1`, redis.ping()]);
    const status = {
        postgres: postgres.status === "fulfilled" ? "ok" : "unavailable",
        redis: cache.status === "fulfilled" ? "ok" : "unavailable",
    };
    res.status(status.postgres === "ok" ? 200 : 503).json(status)
})

// Create a short URL
router.post('/shorten', rateLimit('shorten'), async (req, res) => {
    const longUrl = readLongUrl(req.body);
    if (!checkValidUrl(longUrl)) {
        return res.status(400).json({ error: INVALID_URL_ERROR })
    }

    // The UNIQUE constraint decides collisions; retry a bounded number of times with a new code.
    for (let attempt = 1; attempt <= MAX_GENERATION_ATTEMPTS; attempt++) {
        const shortCode = generateShortCode()
        if (isReservedCode(shortCode)) continue;

        const link = await createLink(shortCode, longUrl);
        if (link) return sendCreated(res, link);
        console.warn(`Short code collision for ${shortCode} (attempt ${attempt} of ${MAX_GENERATION_ATTEMPTS})`)
    }

    res.status(503).json({ error: "Could not allocate a short code, please retry" })
})

// Redirect to the long URL
router.get('/:shortCode', rateLimit('redirect'), async (req, res) => {
    const shortCode = req.params.shortCode as string;

    // Check if short code exists in cache like Redis (a Redis failure counts as a miss)
    const cachedLongUrl = await getCachedRequest(shortCode)
    if (cachedLongUrl) {
        console.log(`Redirecting to \`${cachedLongUrl}\` from cache for \`${shortCode}\``);

        await maintainHitCount(shortCode);
        return res.status(302).redirect(cachedLongUrl)
    }

    // Get longUrl from database. A PostgreSQL error propagates as a 500, never as a 404.
    const longUrlData = await getLongUrl(shortCode)
    if (!longUrlData) return res.status(404).json({ error: "Short code not found or expired" })

    const { longUrl, expiresAt } = longUrlData;
    await cacheRequest(shortCode, longUrl, expiresAt);

    await maintainHitCount(shortCode);

    console.log(`Redirecting short URL \`${config.publicBaseUrl}/${shortCode}\` to \`${longUrl}\``)
    res.status(302).redirect(longUrl)
})

// Delete the short URL. Requires the management token returned when the link was created.
router.post('/delete', rateLimit('delete'), async (req, res) => {
    const token = readBearerToken(req.get('authorization'));
    if (!token) {
        res.set('WWW-Authenticate', 'Bearer');
        return res.status(401).json({ error: "Send the management token as `Authorization: Bearer <token>`" })
    }

    const shortCode: unknown = req.body?.shortCode;
    if (typeof shortCode !== 'string' || shortCode.length === 0 || shortCode.length > 15) {
        return res.status(400).json({ error: "Provide the shortCode to delete" })
    }

    const tokenHash = hashManagementToken(token);
    const permission = await checkDeletePermission(shortCode, tokenHash);
    if (permission === "not_found") return res.status(404).json({ error: "Short code not found" })
    if (permission === "forbidden") return res.status(403).json({ error: "Management token does not match this short code" })

    // Invalidate the cache first: if Redis is down, refuse rather than leave a cached URL
    // that would keep redirecting after the row is deleted.
    try {
        await tombstoneCachedUrl(shortCode);
    } catch (error) {
        console.error(`Deletion of ${shortCode} refused, cache invalidation failed:`, (error as Error).message);
        return res.status(503).json({ error: "Could not invalidate the cache, the link was not deleted. Please retry." })
    }

    if (!await deleteShortCode(shortCode, tokenHash)) {
        return res.status(404).json({ error: "Short code not found" })
    }
    await clearHitCount(shortCode);

    res.status(200).json({ message: "Short code deleted successfully" })
})

// Create a custom short URL
router.post('/custom', rateLimit('custom'), async (req, res) => {
    const longUrl = readLongUrl(req.body);
    if (!checkValidUrl(longUrl)) {
        return res.status(400).json({ error: INVALID_URL_ERROR })
    }

    const customCode: unknown = req.body?.customCode;
    const codeError = validateCustomCode(customCode);
    if (codeError) return res.status(400).json({ error: codeError })

    const link = await createLink(customCode as string, longUrl);
    if (!link) {
        return res.status(409).json({ error: "Custom code already exists, please choose a different one" })
    }
    sendCreated(res, link);
});

export default router;
