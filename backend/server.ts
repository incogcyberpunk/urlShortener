import app from "./app";
import config from "./utils/modules/config";
import flushCounts from "./utils/redis/flushCounts";

app.listen(config.port, () => {
    const flushInterval = 150; // in seconds
    setInterval(flushCounts, flushInterval * 1000) // Flush counts every flushInterval seconds

    console.log(`Server started at port ${config.port}`)
});
