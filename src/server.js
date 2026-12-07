import app from './app.js';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';

const startServer = async () => {
  const server = app.listen(env.port, () => {
    console.log(`[Server] Lupus Care API running on http://localhost:${env.port}`);
    console.log(`[Swagger] API Docs available at http://localhost:${env.port}/api-docs`);
  });

  const shutdown = async (signal) => {
    console.log(`\n[Server] ${signal} received. Shutting down gracefully...`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

startServer();
