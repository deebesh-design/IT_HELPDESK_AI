import mongoose from 'mongoose';
import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { connectRedis, disconnectRedis } from './config/redis.js';

const startServer = async () => {
  if (!env.jwtSecret) {
    console.error('Missing JWT_SECRET in environment variables. Copy .env.example to .env.');
    process.exit(1);
  }

  try {
    await connectDB();
    await connectRedis();

    const server = app.listen(env.port, '0.0.0.0', () => {
      console.log(`IT Helpdesk API server running on http://0.0.0.0:${env.port}`);
    });

    const shutdown = async (signal) => {
      console.log(`Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        await disconnectRedis();
        await mongoose.connection.close();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
};

startServer();
