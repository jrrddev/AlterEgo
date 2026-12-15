import 'server-only';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const MAX_RATE_LIMIT_BUCKETS = 10_000;

const globalForRateLimit = globalThis as unknown as {
  __alteregoRateLimits?: Map<string, RateLimitBucket>;
};

function getRateLimitMap(): Map<string, RateLimitBucket> {
  if (!globalForRateLimit.__alteregoRateLimits) {
    globalForRateLimit.__alteregoRateLimits = new Map<string, RateLimitBucket>();
  }
  return globalForRateLimit.__alteregoRateLimits;
}

function pruneBuckets(map: Map<string, RateLimitBucket>, now: number): void {
  for (const [k, bucket] of map) {
    if (bucket.resetAt <= now) {
      map.delete(k);
    }
  }
  while (map.size >= MAX_RATE_LIMIT_BUCKETS) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    map.delete(oldestKey);
  }
}

/**
 * Bounded in-memory fixed-window rate limiter.
 * Note: For multi-instance serverless deployments, pair with distributed Redis/edge WAF rate limiting.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const map = getRateLimitMap();
  const existing = map.get(key);

  if (!existing || existing.resetAt <= now) {
    if (!existing && map.size >= MAX_RATE_LIMIT_BUCKETS) {
      pruneBuckets(map, now);
    }
    map.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function getClientIpFromHeaders(h: Headers): string {
  const forwarded = h.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = h.get('x-real-ip')?.trim();
  return realIp || 'unknown';
}
