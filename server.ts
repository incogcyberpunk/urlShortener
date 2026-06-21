import express from "express"
import flushCounts from "./utils/redis/flushCounts";
import urlRouter from "./routes/routes";
import cors from "cors"

const app = express();
app.use(express.json())
app.disable('x-powered-by')

app.use(cors({
    origin: process.env.FRONTEND_URL
}))

app.use(urlRouter)

app.listen(process.env.PORT, () => {
    const flushInterval = 150; // in seconds
    setInterval(flushCounts, flushInterval * 1000) // Flush counts every flushInterval seconds

    console.log('Server started at port 8000')
});

