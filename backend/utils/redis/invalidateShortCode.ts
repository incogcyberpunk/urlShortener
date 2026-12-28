import initRedisClient from "../modules/initRedisClient";

// How long a deletion tombstone blocks cache refills. It covers a cold-cache redirect that
// read the row just before the delete and writes it to Redis just after.
const TOMBSTONE_SECONDS = 60;

// Replaces the cached URL with an empty tombstone. Cache refills use SET NX, so they cannot
// overwrite it. Throws when Redis is unavailable so the caller can refuse the deletion
// instead of leaving a cached URL that would keep redirecting after the row is gone.
export const tombstoneCachedUrl = async (shortCode: string): Promise<void> => {
    await initRedisClient.set(`long_url:${shortCode}`, "", "EX", TOMBSTONE_SECONDS);
};

// Drops buffered hits for a deleted link. Best effort: a leftover counter matches no row
// when it is flushed, so it is discarded then.
export const clearHitCount = async (shortCode: string): Promise<void> => {
    try {
        await initRedisClient.del(`hit_count:${shortCode}`);
    } catch (error) {
        console.error(`Could not clear hit counter for deleted short code ${shortCode}:`, (error as Error).message);
    }
};
