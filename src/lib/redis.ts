import Redis from "ioredis";

const globalForRedis = globalThis as unknown as { redis?: Redis | null };

export function getRedis() {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  if (globalForRedis.redis === undefined) {
    const client = new Redis(url, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      lazyConnect: true,
    });
    client.on("error", () => {
      // Cache and rate limiting degrade to the in-memory fallback.
    });
    globalForRedis.redis = client;
  }
  return globalForRedis.redis;
}

const memory = new Map<string, { count: number; resetAt: number }>();

export async function hitRateLimit(key: string, limit: number, windowMs: number) {
  const redis = getRedis();
  if (redis) {
    try {
      if (redis.status !== "ready") await redis.connect();
      const count = await redis.incr(key);
      if (count === 1) await redis.pexpire(key, windowMs);
      return count > limit;
    } catch {
      // Fall through to memory.
    }
  }

  const now = Date.now();
  const current = memory.get(key);
  if (!current || current.resetAt < now) {
    memory.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }
  current.count += 1;
  return current.count > limit;
}
