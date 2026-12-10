export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export interface RateLimitOptions {
  limit?: number;
  windowMs?: number;
  now?: number;
}

const DEFAULT_LIMIT = 10;
const DEFAULT_WINDOW_MS = 60_000;

const memoryStore = new Map<string, number[]>();

export function resetInMemoryRateLimit(): void {
  memoryStore.clear();
}

function checkInMemoryRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now: number
): RateLimitResult {
  const windowStart = now - windowMs;
  const existing = memoryStore.get(key) ?? [];
  const active = existing.filter((ts) => ts > windowStart);

  if (active.length >= limit) {
    const oldest = active[0] ?? now;
    memoryStore.set(key, active);
    return {
      allowed: false,
      remaining: 0,
      resetAt: oldest + windowMs,
    };
  }

  active.push(now);
  memoryStore.set(key, active);

  const oldest = active[0] ?? now;
  return {
    allowed: true,
    remaining: Math.max(0, limit - active.length),
    resetAt: oldest + windowMs,
  };
}

async function checkUpstashRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now: number,
  url: string,
  token: string
): Promise<RateLimitResult> {
  const windowStart = now - windowMs;
  const redisKey = `ratelimit:${key}`;
  const baseUrl = url.replace(/\/$/, '');

  const checkPipeline = [
    ['ZREMRANGEBYSCORE', redisKey, '0', String(windowStart)],
    ['ZCARD', redisKey],
  ];

  const checkResponse = await fetch(`${baseUrl}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(checkPipeline),
  });

  if (!checkResponse.ok) {
    throw new Error(`Upstash rate limit error: ${checkResponse.status}`);
  }

  const checkResults = (await checkResponse.json()) as Array<{ result?: unknown }>;
  const currentCountRaw = checkResults[1]?.result;
  const currentCount =
    typeof currentCountRaw === 'number'
      ? currentCountRaw
      : Number(currentCountRaw ?? 0);

  if (currentCount >= limit) {
    return {
      allowed: false,
      remaining: 0,
      resetAt: now + windowMs,
    };
  }

  const member = `${now}-${Math.random().toString(36).slice(2, 10)}`;
  const addPipeline = [
    ['ZADD', redisKey, String(now), member],
    ['PEXPIRE', redisKey, String(windowMs)],
  ];

  const addResponse = await fetch(`${baseUrl}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(addPipeline),
  });

  if (!addResponse.ok) {
    throw new Error(`Upstash rate limit error: ${addResponse.status}`);
  }

  return {
    allowed: true,
    remaining: Math.max(0, limit - (currentCount + 1)),
    resetAt: now + windowMs,
  };
}

export async function checkRateLimit(
  key: string,
  options: RateLimitOptions = {}
): Promise<RateLimitResult> {
  const limit = options.limit ?? DEFAULT_LIMIT;
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  const now = options.now ?? Date.now();

  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL;
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (upstashUrl && upstashToken) {
    try {
      return await checkUpstashRateLimit(
        key,
        limit,
        windowMs,
        now,
        upstashUrl,
        upstashToken
      );
    } catch {
      return checkInMemoryRateLimit(key, limit, windowMs, now);
    }
  }

  return checkInMemoryRateLimit(key, limit, windowMs, now);
}
