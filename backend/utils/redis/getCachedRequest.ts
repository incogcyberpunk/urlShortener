import initRedisClient from "../modules/initRedisClient";

const getCachedRequest = async (shortCode: string): Promise<string | false> => {
    const redis = initRedisClient;
    try {
        const longUrl = await redis.get(`long_url:${shortCode}`);
        if (longUrl) {
            return longUrl;
        }
        return false;
    }
    catch (error) {
        console.error(`Error fetching cached request for short code ${shortCode}:`, error);
        throw error;
    }
};


export default getCachedRequest;
