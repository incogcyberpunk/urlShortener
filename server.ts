import express from "express"
import flushCounts from "./utils/redis/flushCounts";
import urlRouter from "./routes/routes";

const app = express();
app.use(express.json())
app.disable('x-powered-by')

app.use(urlRouter)

app.listen(8000, () => {
    const flushInterval = 150; // in seconds
    setInterval(flushCounts, flushInterval * 1000) // Flush counts every flushInterval seconds

    console.log('Server started at port 8000')
});


