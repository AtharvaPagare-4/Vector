import type { NextFunction, Request, Response } from 'express';

interface Bucket {
  hits: number[];
}

export function createRateLimit(limit: number, windowMs: number) {
  const buckets = new Map<string, Bucket>();
  let requestsSinceCleanup = 0;

  return function rateLimit(req: Request, res: Response, next: NextFunction) {
    const authUser = (req as Request & { dbUser?: { id: number } }).dbUser;
    const key = authUser ? `user:${authUser.id}` : `ip:${req.ip || 'unknown'}`;
    const now = Date.now();

    // Keep expired identities from accumulating indefinitely in long-running processes.
    requestsSinceCleanup += 1;
    if (requestsSinceCleanup >= 128) {
      requestsSinceCleanup = 0;
      for (const [bucketKey, bucketValue] of buckets) {
        if (!bucketValue.hits.some((ts) => now - ts < windowMs)) {
          buckets.delete(bucketKey);
        }
      }
    }

    const bucket = buckets.get(key) ?? { hits: [] };
    bucket.hits = bucket.hits.filter((ts) => now - ts < windowMs);
    if (bucket.hits.length >= limit) {
      res.status(429).json({ error: 'Too many requests. Try again shortly.' });
      return;
    }
    bucket.hits.push(now);
    buckets.set(key, bucket);
    next();
  };
}

export const aiRateLimit = createRateLimit(20, 60_000);
