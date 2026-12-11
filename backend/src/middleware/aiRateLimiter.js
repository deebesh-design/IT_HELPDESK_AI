import { env } from '../config/env.js';
import { getRedisClient } from '../config/redis.js';

export const aiRateLimiter = async (req, res, next) => {
  const maxRequests = env.aiRateLimitMax;
  const windowSeconds = env.aiRateLimitWindowSeconds;
  const identifier = req.user?._id?.toString() || req.ip;
  const key = `ratelimit:ai:${identifier}`;

  try {
    const client = getRedisClient();
    if (!client) {
      res.setHeader('X-RateLimit-Mode', 'fallback-no-redis');
      return next();
    }

    const currentCount = await client.incr(key);
    if (currentCount === 1) {
      await client.expire(key, windowSeconds);
    }

    const remaining = Math.max(0, maxRequests - currentCount);
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (currentCount > maxRequests) {
      const ttl = await client.ttl(key);
      const retryAfter = ttl > 0 ? ttl : windowSeconds;
      res.setHeader('Retry-After', String(retryAfter));

      return res.status(429).json({
        success: false,
        message: `AI troubleshooting limit reached (${maxRequests} requests per ${windowSeconds}s). Please try again in ${retryAfter} seconds.`,
        retryAfterSeconds: retryAfter,
      });
    }

    return next();
  } catch (error) {
    // Graceful degradation: never crash the AI endpoint if Redis fails
    console.warn('Redis rate limiter failed, allowing request gracefully:', error.message);
    res.setHeader('X-RateLimit-Mode', 'fallback-error');
    return next();
  }
};
