import redis from 'ioredis'

const redisHost = process.env.REDIS_HOST || 'localhost';
const redisPort = process.env.REDIS_PORT || 6379;
const redisURL = `redis://${redisHost}:${redisPort}`
const initRedisClient = new redis(redisURL)

export default initRedisClient;
