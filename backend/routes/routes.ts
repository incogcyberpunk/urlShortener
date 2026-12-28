import { Router } from "express";
import generateShortCode from "../utils/shortCode/generateShortCode";
import getCachedRequest from "../utils/redis/getCachedRequest";
import maintainHitCount from "../utils/redis/maintainHitCount";
import getLongUrl from "../utils/db/getLongUrl";
import cacheRequest from "../utils/redis/cacheRequest";
import storeShortCode from "../utils/db/storeShortCode";
import deleteShortCode from "../utils/db/deleteShortCode";
import checkValidUrl from "../utils/longUrl/checkValidUrl";
import validateCustomCode, { isReservedCode } from "../utils/shortCode/validateCustomCode";
import config from "../utils/modules/config";

const router = Router();

const MAX_GENERATION_ATTEMPTS = 5;
const INVALID_URL_ERROR = "Invalid URL format. Please provide a valid URL starting with http:// or https://";

const readLongUrl = (body: unknown): unknown => {
    const longUrl = (body as { longUrl?: unknown } | undefined)?.longUrl;
    return typeof longUrl === "string" ? longUrl.trim() : longUrl;
};

// Create a short URL
router.post('/shorten', async (req, res) => {
    const longUrl = readLongUrl(req.body);
    if (!checkValidUrl(longUrl)) {
        return res.status(400).json({ error: INVALID_URL_ERROR })
    }

    // The UNIQUE constraint decides collisions; retry a bounded number of times with a new code.
    for (let attempt = 1; attempt <= MAX_GENERATION_ATTEMPTS; attempt++) {
        const shortCode = generateShortCode()
        if (isReservedCode(shortCode)) continue;

        if (await storeShortCode(shortCode, longUrl)) {
            return res.status(200).send(`${config.publicBaseUrl}/${shortCode}`)
        }
        console.warn(`Short code collision for ${shortCode} (attempt ${attempt} of ${MAX_GENERATION_ATTEMPTS})`)
    }

    res.status(503).json({ error: "Could not allocate a short code, please retry" })
})

// Redirect to the long URL
router.get('/:shortCode', async (req, res) => {
    const shortCode = req.params.shortCode;
    const shortUrl = `${config.publicBaseUrl}/${shortCode}`

    // Check if short code exists in cache like Redis
    const cachedLongUrl = await getCachedRequest(shortCode)
    if (cachedLongUrl) {
        console.log(`Redirecting to \`${cachedLongUrl}\` from cache for \`${shortCode}\``);

        await maintainHitCount(shortCode);
        return res.status(302).redirect(cachedLongUrl)
    }

    // Get longUrl from database
    const longUrlData = await getLongUrl(shortCode)
    if (!longUrlData) return res.status(404).json({ error: "Short code not found or expired" })

    const { longUrl, expiresAt } = longUrlData;
    await cacheRequest(shortCode, longUrl, expiresAt);

    await maintainHitCount(shortCode);

    console.log(`Redirecting short URL \`${shortUrl}\` to \`${longUrl}\``)
    res.status(302).redirect(longUrl)
    //

})

// Delete the short URL
router.post('/delete', async (req, res) => {
    // const { shortCode: string } = req.body;
    const shortCode: string = req.body.shortCode;

    if (!shortCode) return res.status(400).send('Provide a proper short URL')

    if (await deleteShortCode(shortCode)) {
        res.status(200).json({ message: "Short code deleted successfully" })
    }
    else {
        res.status(500).json({ error: "Failed to delete short code" })
    }
})

// Create a custom short URL
router.post('/custom', async (req, res) => {
    const longUrl = readLongUrl(req.body);
    if (!checkValidUrl(longUrl)) {
        return res.status(400).json({ error: INVALID_URL_ERROR })
    }

    const customCode: unknown = req.body?.customCode;
    const codeError = validateCustomCode(customCode);
    if (codeError) return res.status(400).json({ error: codeError })

    if (!await storeShortCode(customCode as string, longUrl)) {
        return res.status(409).json({ error: "Custom code already exists, please choose a different one" })
    }
    res.status(200).send(`${config.publicBaseUrl}/${customCode}`)
});

export default router;
