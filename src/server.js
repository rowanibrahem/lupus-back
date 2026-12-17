import http from 'http';
import app from './app.js';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import { initSocket } from './config/socket.js';
import { sendFriendMessage } from './modules/friends/service.js';
import { sendDoctorMessage } from './modules/doctors/service.js';
import { sendGroupChatMessage } from './modules/support/service.js';
import { sendCharityMessage } from './modules/communities/service.js';
import { sendPharmacyMessage } from './modules/pharmacies/service.js';

const startServer = async () => {
  const httpServer = http.createServer(app);

  const io = initSocket(httpServer, {
    onFriendMessageSend: sendFriendMessage,
    onDoctorMessageSend: sendDoctorMessage,
    onSupportGroupMessageSend: sendGroupChatMessage,
    onCharityMessageSend: sendCharityMessage,
    onPharmacyMessageSend: sendPharmacyMessage,
  });

  httpServer.listen(env.port, () => {
    console.log(`[Server] Lupus Care API running on http://localhost:${env.port}`);
    console.log(`[Swagger] API Docs available at http://localhost:${env.port}/api-docs`);
    console.log(`[Socket.IO] Real-time server initialized`);
  });

  const shutdown = async (signal) => {
    console.log(`\n[Server] ${signal} received. Shutting down gracefully...`);
    io.close();
    httpServer.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

startServer();
