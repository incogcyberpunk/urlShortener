import initRedisClient from "../modules/initRedisClient";
import sql from "../modules/dbConnection";

const PREFIX = "hit_count:";

type Batch = { shortCodes: string[]; hits: number[] };

// Counts claimed from Redis that are not yet applied to PostgreSQL or put back.
let claimedBatch: Batch | null = null;

// Adds claimed counts back to Redis so the next flush retries them, and logs any it cannot restore.
const restoreBatch = async ({ shortCodes, hits }: Batch) => {
    const restored = await initRedisClient
        .pipeline(shortCodes.map((code, i) => ["incrby", PREFIX + code, hits[i]!]))
        .exec()
        .catch(() => null);
    const lost = shortCodes
        .map((code, i) => ({ code, hits: hits[i]!, failed: !restored || Boolean(restored[i]?.[0]) }))
        .filter((entry) => entry.failed);
    if (lost.length > 0) {
        console.error("Hit counts LOST: not applied to PostgreSQL and could not be restored to Redis:", lost.map(({ code, hits }) => `${code}=${hits}`).join(", "));
    } else {
        console.error(`PostgreSQL update did not complete, restored ${shortCodes.length} hit counters to Redis for the next flush.`);
    }
};

// Claims one SCAN page of counters with GETDEL, applies them in a single UPDATE, and adds the
// claimed counts back with INCRBY if PostgreSQL fails. GETDEL is atomic per key, so two
// flushers (for example two API replicas) never apply the same hits twice.
const flushBatch = async (keys: string[]): Promise<number> => {
    const redis = initRedisClient;
    const dbTable = process.env.DB_TABLE || "urls";

    const claimed = await redis.pipeline(keys.map((key) => ["getdel", key])).exec();
    const counts = new Map<string, number>();
    claimed?.forEach(([error, value], i) => {
        if (error || value == null) return; // not claimed, so it is still in Redis
        const shortCode = keys[i]!.slice(PREFIX.length);
        counts.set(shortCode, (counts.get(shortCode) ?? 0) + Number(value));
    });
    if (counts.size === 0) return 0;

    const batch: Batch = { shortCodes: [...counts.keys()], hits: [...counts.values()] };
    claimedBatch = batch;
    try {
        await sql`
            UPDATE ${sql(dbTable)} AS u SET hit_count = u.hit_count + v.hits
            FROM unnest(${batch.shortCodes}::text[], ${batch.hits}::bigint[]) AS v(short_code, hits)
            WHERE u.short_code = v.short_code
        `;
        claimedBatch = null;
    } catch (error) {
        claimedBatch = null;
        await restoreBatch(batch);
        throw error;
    }
    return batch.shortCodes.length;
};

const runFlush = async (): Promise<number> => {
    const redis = initRedisClient;
    let cursor = "0";
    let flushed = 0;
    do {
        const [nextCursor, keys] = await redis.scan(cursor, "MATCH", `${PREFIX}*`, "COUNT", 100);
        cursor = nextCursor;
        if (keys.length > 0) flushed += await flushBatch(keys);
    } while (cursor !== "0");

    console.log(`Flushed hit counts for ${flushed} short codes from Redis to PostgreSQL.`);
    return flushed;
};

let inFlight: Promise<number> | null = null;

// Calls that overlap a running flush share it instead of starting a second one.
const flushCounts = (): Promise<number> => {
    inFlight ??= runFlush().finally(() => {
        inFlight = null;
    });
    return inFlight;
};

// Resolves once the flush that is currently running (if any) has finished, successfully or not.
export const waitForRunningFlush = async (): Promise<void> => {
    await inFlight?.catch(() => undefined);
};

// For a forced exit while an UPDATE is still waiting on PostgreSQL: puts the claimed counts
// back in Redis instead of losing them with the process.
export const restoreClaimedCounts = async (): Promise<void> => {
    const batch = claimedBatch;
    claimedBatch = null;
    if (batch) await restoreBatch(batch);
};

export default flushCounts;
