const buckets = new Map();
const MAX_BUCKETS = 5000;

export function consumeRateLimit(key, { limit = 10, windowMs = 15 * 60 * 1000, now = Date.now() } = {}) {
  if (buckets.size >= MAX_BUCKETS) {
    for (const [id, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(id);
    while (buckets.size >= MAX_BUCKETS) buckets.delete(buckets.keys().next().value);
  }
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) bucket = { count: 0, resetAt: now + windowMs };
  bucket.count += 1; buckets.set(key, bucket);
  return { allowed: bucket.count <= limit, remaining: Math.max(0, limit - bucket.count), resetAt: bucket.resetAt };
}

export function resetRateLimitsForTests() { buckets.clear(); }
