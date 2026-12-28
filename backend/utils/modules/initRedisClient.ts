import redis from 'ioredis'

const redisHost = process.env.REDIS_HOST || 'localhost';
const redisPort = process.env.REDIS_PORT || 6379;
const redisURL = `redis://${redisHost}:${redisPort}`

// Redis is an accelerator, not a dependency: fail commands fast while it is unreachable
// so callers can fall back to PostgreSQL instead of queueing behind reconnect attempts.
const initRedisClient = new redis(redisURL, {
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    commandTimeout: 500,
})

initRedisClient.on('error', (error) => {
    console.error(`Redis connection error: ${error.message}`);
});

export default initRedisClient;
