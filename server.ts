import express from "express"
import storeShortCode from "./utils/db/storeShortCode";
import generateShortCode from "./utils/code/generateShortCode";
import getLongUrl from "./utils/db/getLongUrl";
import checkUniqueShortCode from "./utils/db/checkUniqueShortCode";
import flushCounts from "./utils/redis/flushCounts";
import getCachedRequest from "./utils/redis/getCachedRequest";
import cacheRequest from "./utils/redis/cacheRequest";
import maintainHitCount from "./utils/redis/maintainHitCount";


const app = express();
app.use(express.json())
app.disable('x-powered-by')

app.post('/shorten', async (req, res) => {
    const longUrl = req.body.url as string
    if (!longUrl) return res.status(400).json({ error: "URL is required" })

    let short_code = generateShortCode()

    // Check from db if short_code collision exists, if yes, generate a new one until we get a unique code
    while (!await checkUniqueShortCode(short_code)) {
        console.warn(`Generating new short code due to collision for: ${short_code}`)
        short_code = generateShortCode()
    }

    const shortUrl = `${req.protocol}://${req.headers.host}/${short_code}`
    const result = await storeShortCode(short_code, longUrl)
    if (result) {
        res.status(200).send(`${shortUrl}`)
    }
    else {
        res.status(500).json({ error: "Failed to store short code" })
    }

})

app.get('/:shortCode', async (req, res) => {
    const shortCode = req.params.shortCode;
    const shortUrl = `${req.protocol}://${req.headers.host}/${shortCode}`

    // Check if short code exists in cache like Redis
    const cachedLongUrl = await getCachedRequest(shortCode)
    if (cachedLongUrl) {
        console.log(`Redirecting short URL \`${shortUrl}\` to \`${cachedLongUrl}\` from cache`)
        return res.status(302).redirect(cachedLongUrl)
    }

    // Get longUrl from database
    const longUrlData = await getLongUrl(shortCode)
    if (!longUrlData) return res.status(404).json({ error: "Short code not found or expired" })

    const { longUrl, expiresAt } = longUrlData;
    await cacheRequest(shortCode, longUrl, expiresAt);

    await maintainHitCount(shortCode);

    // await incrementHitCount(process.env.DB_TABLE || 'urls', shortCode)
    console.log(`Redirecting short URL \`${shortUrl}\` to \`${longUrl}\``)
    res.status(302).redirect(longUrl)
    //

})

app.listen(8000, () => console.log('Server started at port 8000'))

// Flush the hit counts from Redis to PostgreSQL every 1 minute
const flushInterval = 150; // in seconds
setInterval(flushCounts, flushInterval * 1000)
