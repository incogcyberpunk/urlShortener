import app from "./app";
import config from "./utils/modules/config";
import flushCounts from "./utils/redis/flushCounts";

const FLUSH_INTERVAL_SECONDS = 150;

app.listen(config.port, () => {
    console.log(`Server started at port ${config.port}`)
});

// A failed flush keeps its counts in Redis for the next run, so log it instead of
// leaving an unhandled promise rejection.
setInterval(() => {
    flushCounts().catch((error) => console.error('Error flushing counts from Redis to PostgreSQL:', error));
}, FLUSH_INTERVAL_SECONDS * 1000);
