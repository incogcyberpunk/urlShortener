import { Router } from "express";
import generateShortCode from "../utils/shortCode/generateShortCode";
import getCachedRequest from "../utils/redis/getCachedRequest";
import maintainHitCount from "../utils/redis/maintainHitCount";
import getLongUrl from "../utils/db/getLongUrl";
import cacheRequest from "../utils/redis/cacheRequest";
import checkUniqueShortCode from "../utils/db/checkUniqueShortCode";
import storeShortCode from "../utils/db/storeShortCode";
import deleteShortCode from "../utils/db/deleteShortCode";
import checkValidUrl from "../utils/longUrl/checkValidUrl";
import config from "../utils/modules/config";

const router = Router();

// Create a short URL
router.post('/shorten', async (req, res) => {
    const longUrl = req.body.longUrl as string;
    if (!longUrl) {
        return res.status(400).json({ error: "Proper URL is required" })
    }

    if (!checkValidUrl(longUrl)) {
        return res.status(400).json({ error: "Invalid URL format. Please provide a valid URL starting with http:// or https://" })
    }

    let shortCode = generateShortCode()

    // Check from db if short_code collision exists, if yes, generate a new one until we get a unique code
    while (!await checkUniqueShortCode(shortCode)) {
        console.warn(`Generating new short code due to collision for: ${shortCode}`)
        shortCode = generateShortCode()
    }

    const shortUrl = `${config.publicBaseUrl}/${shortCode}`
    const result = await storeShortCode(shortCode, longUrl)
    if (result) {
        res.status(200).send(`${shortUrl}`)
    }
    else {
        res.status(500).json({ error: "Failed to store short code" })
    }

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
    const customCode: string = req.body.customCode;
    const longUrl: string = req.body.longUrl;

    if (!longUrl || !checkValidUrl(longUrl)) {
        return res.status(400).json({ error: "Invalid URL format. Please provide a valid URL starting with http:// or https://" })
    }

    // Check if custom code is longer than 15 characters
    if (customCode.length > 15) return res.status(400).send(`Custom Code can not be longer than 15 characters !!`)

    // Check from db if customCode collision exists, if yes, return an error 
    if (!await checkUniqueShortCode(customCode)) {
        return res.status(400).json({ error: "Custom code already exists, please choose a different one" })
    }

    const shortUrl = `${config.publicBaseUrl}/${customCode}`
    const result = await storeShortCode(customCode, longUrl)
    if (result) {
        res.status(200).send(`${shortUrl}`)
    }
    else {
        res.status(500).json({ error: "Failed to store short code" })
    }
});

export default router;
