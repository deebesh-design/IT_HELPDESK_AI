import { getRedisClient } from '../config/redis.js';

const DASHBOARD_CACHE_TTL_SECONDS = 60;

export const buildDashboardCacheKey = (user) => {
  if (user.role === 'admin') {
    return 'dashboard:stats:admin';
  }
  return `dashboard:stats:${user.role}:${user._id.toString()}`;
};

export const getCachedDashboardStats = async (cacheKey) => {
  try {
    const client = getRedisClient();
    if (!client) return null;

    const cached = await client.get(cacheKey);
    if (!cached) return null;

    return JSON.parse(cached);
  } catch (error) {
    console.warn('Redis cache read error (continuing without cache):', error.message);
    return null;
  }
};

export const setCachedDashboardStats = async (cacheKey, statsData) => {
  try {
    const client = getRedisClient();
    if (!client) return;

    await client.set(cacheKey, JSON.stringify(statsData), {
      EX: DASHBOARD_CACHE_TTL_SECONDS,
    });
  } catch (error) {
    console.warn('Redis cache write error (continuing without cache):', error.message);
  }
};

export const invalidateDashboardStatsCache = async () => {
  try {
    const client = getRedisClient();
    if (!client) return;

    const keys = await client.keys('dashboard:stats:*');
    if (Array.isArray(keys) && keys.length > 0) {
      await client.del(keys);
    }
  } catch (error) {
    console.warn('Redis cache invalidation error (continuing gracefully):', error.message);
  }
};
