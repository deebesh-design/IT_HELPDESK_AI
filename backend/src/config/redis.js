import { createClient } from 'redis';
import { env } from './env.js';

let redisClient = null;
let redisConnected = false;

export const connectRedis = async () => {
  if (!env.redisUrl) {
    console.warn('REDIS_URL not set. Continuing without Redis caching and rate limiting.');
    return null;
  }

  try {
    redisClient = createClient({
      url: env.redisUrl,
      socket: {
        connectTimeout: 5000,
        reconnectStrategy: (retries) => {
          if (retries > 5) {
            console.warn('Redis reconnect limit reached. Operating in degraded mode.');
            return false;
          }
          return Math.min(retries * 500, 3000);
        },
      },
    });

    redisClient.on('error', (err) => {
      redisConnected = false;
      console.warn('Redis client error (graceful fallback active):', err.message);
    });

    redisClient.on('ready', () => {
      redisConnected = true;
      console.log('Redis connected and ready.');
    });

    redisClient.on('end', () => {
      redisConnected = false;
    });

    await redisClient.connect();
    redisConnected = true;
    return redisClient;
  } catch (error) {
    redisConnected = false;
    console.warn('Failed to connect to Redis. App will continue without Redis:', error.message);
    return null;
  }
};

export const getRedisClient = () => {
  if (!redisClient || !redisConnected || !redisClient.isOpen) {
    return null;
  }
  return redisClient;
};

export const isRedisReady = () => Boolean(redisClient && redisConnected && redisClient.isOpen);

export const disconnectRedis = async () => {
  if (redisClient && redisClient.isOpen) {
    await redisClient.quit();
  }
  redisConnected = false;
};
