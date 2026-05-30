import express from "express"
import storeShortCode from "./utils/storeShortCode";
import generateShortCode from "./utils/generateShortCode";
import getLongUrl from "./utils/getLongUrl";
import checkUniqueShortCode from "./utils/checkUniqueShortCode";


const app = express();
app.use(express.json())
app.disable('x-powered-by')

app.post('/shorten', async (req, res) => {
    const longUrl = req.body.url as string
    if (!longUrl) return res.status(400).json({ error: "URL is required" })

    let shortCode = generateShortCode()

    // Check from db if shortCode collision exists, if yes, generate a new one until we get a unique code
    while (!await checkUniqueShortCode(shortCode)) {
        console.warn(`Generating new short code due to collision for: ${shortCode}`)
        shortCode = generateShortCode()
    }

    const shortUrl = `${req.protocol}://${req.headers.host}/${shortCode}`
    const result = await storeShortCode(shortCode, longUrl)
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

    // Get longUrl from database
    const longUrl = await getLongUrl(shortCode)

    // If not found, return 404
    if (!longUrl) return res.status(404).json({ error: "Short code not found or expired" })

    console.log(`Redirecting short URL \`${shortUrl}\` to \`${longUrl}\``)
    res.status(302).redirect(longUrl)

})

app.listen(8000, () => console.log('Server started at port 8000'))
