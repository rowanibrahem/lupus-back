import { Server } from 'socket.io';
import { env } from './env.js';
import { prisma } from './prisma.js';
import { verifyAccessToken } from '../utils/jwt.js';

let ioInstance = null;

/**
 * Tracks online users: Map<userId, Set<socketId>>
 */
const onlineUsers = new Map();

export const getIO = () => ioInstance;

export const isUserOnline = (userId) => {
  const sockets = onlineUsers.get(userId);
  return Boolean(sockets && sockets.size > 0);
};

export const getOnlineUsersCount = () => onlineUsers.size;

export const emitToUser = (userId, event, payload) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId}`).emit(event, payload);
};

export const emitToRoom = (room, event, payload) => {
  if (!ioInstance || !room) return;
  ioInstance.to(room).emit(event, payload);
};

const extractSocketToken = (socket) => {
  const authToken = socket.handshake.auth?.token;
  if (authToken && typeof authToken === 'string') {
    return authToken.startsWith('Bearer ') ? authToken.slice(7).trim() : authToken.trim();
  }

  const headerAuth = socket.handshake.headers?.authorization;
  if (headerAuth && typeof headerAuth === 'string' && headerAuth.startsWith('Bearer ')) {
    return headerAuth.slice(7).trim();
  }

  return null;
};

/**
 * Initializes Socket.IO on the shared HTTP server with JWT authentication,
 * online presence tracking, and extensible room/event handlers.
 */
export const initSocket = (
  httpServer,
  {
    onFriendMessageSend,
    onDoctorMessageSend,
    onSupportGroupMessageSend,
    onCharityMessageSend,
    onPharmacyMessageSend,
  } = {}
) => {
  const io = new Server(httpServer, {
    cors: {
      origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((o) => o.trim()),
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  // JWT Authentication Middleware for Socket connections
  io.use(async (socket, next) => {
    try {
      const token = extractSocketToken(socket);
      if (!token) {
        return next(new Error('Authentication error: Access token is missing'));
      }

      const decoded = verifyAccessToken(token);
      const user = await prisma.user.findUnique({
        where: { id: decoded.sub },
        select: {
          id: true,
          name: true,
          role: true,
          isActive: true,
        },
      });

      if (!user || !user.isActive) {
        return next(new Error('Authentication error: User account is inactive or not found'));
      }

      socket.user = user;
      return next();
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        return next(new Error('Authentication error: Access token has expired'));
      }
      return next(new Error('Authentication error: Invalid access token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user.id;

    // Join personal room for direct targeted emissions
    socket.join(`user:${userId}`);

    // Track online status
    let userSockets = onlineUsers.get(userId);
    const wasOffline = !userSockets || userSockets.size === 0;
    if (!userSockets) {
      userSockets = new Set();
      onlineUsers.set(userId, userSockets);
    }
    userSockets.add(socket.id);

    if (wasOffline) {
      io.emit('user:status', { userId, isOnline: true });
    }

    // Event: Send direct message to an accepted friend
    socket.on('friend:message:send', async (payload = {}, ack) => {
      try {
        const { friendUserId, text } = payload || {};
        if (!friendUserId || typeof friendUserId !== 'string') {
          const errRes = { success: false, statusCode: 400, message: 'friendUserId is required' };
          if (typeof ack === 'function') ack(errRes);
          return;
        }
        if (typeof text !== 'string' || text.trim().length === 0 || text.trim().length > 2000) {
          const errRes = {
            success: false,
            statusCode: 400,
            message: 'Message text must be between 1 and 2000 characters',
          };
          if (typeof ack === 'function') ack(errRes);
          return;
        }

        if (!onFriendMessageSend) {
          const errRes = { success: false, statusCode: 500, message: 'Chat handler not configured' };
          if (typeof ack === 'function') ack(errRes);
          return;
        }

        const message = await onFriendMessageSend(
          userId,
          friendUserId,
          { text: text.trim() },
          { emitToSender: true }
        );

        if (typeof ack === 'function') {
          ack({ success: true, data: { message } });
        }
      } catch (err) {
        if (typeof ack === 'function') {
          ack({
            success: false,
            statusCode: err.statusCode || 500,
            message: err.message || 'Failed to send message',
          });
        }
      }
    });

    // Event: Typing indicator forwarded to friend
    socket.on('friend:typing', (payload = {}) => {
      const { friendUserId, isTyping } = payload || {};
      if (!friendUserId || typeof friendUserId !== 'string') return;
      emitToUser(friendUserId, 'friend:typing', {
        userId,
        isTyping: Boolean(isTyping),
      });
    });

    // Event: Send direct message in Doctor-Patient chat
    socket.on('doctor:message:send', async (payload = {}, ack) => {
      try {
        const { peerUserId, text } = payload || {};
        if (!peerUserId || typeof peerUserId !== 'string') {
          const errRes = { success: false, statusCode: 400, message: 'peerUserId is required' };
          if (typeof ack === 'function') ack(errRes);
          return;
        }
        if (typeof text !== 'string' || text.trim().length === 0 || text.trim().length > 2000) {
          const errRes = {
            success: false,
            statusCode: 400,
            message: 'Message text must be between 1 and 2000 characters',
          };
          if (typeof ack === 'function') ack(errRes);
          return;
        }

        if (!onDoctorMessageSend) {
          const errRes = {
            success: false,
            statusCode: 500,
            message: 'Doctor chat handler not configured',
          };
          if (typeof ack === 'function') ack(errRes);
          return;
        }

        const message = await onDoctorMessageSend(
          userId,
          peerUserId,
          { text: text.trim() },
          { emitToSender: true }
        );

        if (typeof ack === 'function') {
          ack({ success: true, data: { message } });
        }
      } catch (err) {
        if (typeof ack === 'function') {
          ack({
            success: false,
            statusCode: err.statusCode || 500,
            message: err.message || 'Failed to send message',
          });
        }
      }
    });

    // Event: Typing indicator forwarded in Doctor-Patient chat
    socket.on('doctor:typing', (payload = {}) => {
      const { peerUserId, isTyping } = payload || {};
      if (!peerUserId || typeof peerUserId !== 'string') return;
      emitToUser(peerUserId, 'doctor:typing', {
        userId,
        isTyping: Boolean(isTyping),
      });
    });

    // Event: Send direct message in Charity-Donor chat
    socket.on('charity:message:send', async (payload = {}, ack) => {
      try {
        const { peerUserId, text } = payload || {};
        if (!peerUserId || typeof peerUserId !== 'string') {
          const errRes = { success: false, statusCode: 400, message: 'peerUserId is required' };
          if (typeof ack === 'function') ack(errRes);
          return;
        }
        if (typeof text !== 'string' || text.trim().length === 0 || text.trim().length > 2000) {
          const errRes = {
            success: false,
            statusCode: 400,
            message: 'Message text must be between 1 and 2000 characters',
          };
          if (typeof ack === 'function') ack(errRes);
          return;
        }

        if (!onCharityMessageSend) {
          const errRes = {
            success: false,
            statusCode: 500,
            message: 'Charity chat handler not configured',
          };
          if (typeof ack === 'function') ack(errRes);
          return;
        }

        const message = await onCharityMessageSend(
          userId,
          peerUserId,
          { text: text.trim(), contextType: payload.contextType, contextId: payload.contextId },
          { emitToSender: true }
        );

        if (typeof ack === 'function') {
          ack({ success: true, data: { message } });
        }
      } catch (err) {
        if (typeof ack === 'function') {
          ack({
            success: false,
            statusCode: err.statusCode || 500,
            message: err.message || 'Failed to send message',
          });
        }
      }
    });

    // Event: Typing indicator forwarded in Charity-Donor chat
    socket.on('charity:typing', (payload = {}) => {
      const { peerUserId, isTyping } = payload || {};
      if (!peerUserId || typeof peerUserId !== 'string') return;
      emitToUser(peerUserId, 'charity:typing', {
        userId,
        isTyping: Boolean(isTyping),
      });
    });

    // Event: Send direct message in Pharmacy-Patient chat
    socket.on('pharmacy:message:send', async (payload = {}, ack) => {
      try {
        const { peerUserId, text, attachedMedicineId } = payload || {};
        if (!peerUserId || typeof peerUserId !== 'string') {
          const errRes = { success: false, statusCode: 400, message: 'peerUserId is required' };
          if (typeof ack === 'function') ack(errRes);
          return;
        }
        if (typeof text !== 'string' || text.trim().length === 0 || text.trim().length > 2000) {
          const errRes = {
            success: false,
            statusCode: 400,
            message: 'Message text must be between 1 and 2000 characters',
          };
          if (typeof ack === 'function') ack(errRes);
          return;
        }
        if (
          attachedMedicineId !== undefined &&
          attachedMedicineId !== null &&
          typeof attachedMedicineId !== 'string'
        ) {
          const errRes = {
            success: false,
            statusCode: 400,
            message: 'attachedMedicineId must be a valid UUID string',
          };
          if (typeof ack === 'function') ack(errRes);
          return;
        }

        if (!onPharmacyMessageSend) {
          const errRes = {
            success: false,
            statusCode: 500,
            message: 'Pharmacy chat handler not configured',
          };
          if (typeof ack === 'function') ack(errRes);
          return;
        }

        const message = await onPharmacyMessageSend(
          userId,
          peerUserId,
          {
            text: text.trim(),
            attachedMedicineId: attachedMedicineId || null,
          },
          { emitToSender: true }
        );

        if (typeof ack === 'function') {
          ack({ success: true, data: { message } });
        }
      } catch (err) {
        if (typeof ack === 'function') {
          ack({
            success: false,
            statusCode: err.statusCode || 500,
            message: err.message || 'Failed to send message',
          });
        }
      }
    });

    // Event: Typing indicator forwarded in Pharmacy-Patient chat
    socket.on('pharmacy:typing', (payload = {}) => {
      const { peerUserId, isTyping } = payload || {};
      if (!peerUserId || typeof peerUserId !== 'string') return;
      emitToUser(peerUserId, 'pharmacy:typing', {
        userId,
        isTyping: Boolean(isTyping),
      });
    });

    // Event: Join Support Community Group Chat room
    socket.on('support:group:join', (...args) => {
      const ack = typeof args[args.length - 1] === 'function' ? args[args.length - 1] : null;
      socket.join('support:group');
      if (ack) {
        ack({
          success: true,
          data: {
            room: 'support:group',
            onlineMembersCount: onlineUsers.size,
          },
        });
      }
    });

    // Event: Leave Support Community Group Chat room
    socket.on('support:group:leave', (...args) => {
      const ack = typeof args[args.length - 1] === 'function' ? args[args.length - 1] : null;
      socket.leave('support:group');
      if (ack) {
        ack({
          success: true,
          data: {
            room: 'support:group',
          },
        });
      }
    });

    // Event: Send message to Support Community Group Chat
    socket.on('support:group:message:send', async (payload = {}, ack) => {
      try {
        const { text } = payload || {};
        if (typeof text !== 'string' || text.trim().length === 0 || text.trim().length > 2000) {
          const errRes = {
            success: false,
            statusCode: 400,
            message: 'Message text must be between 1 and 2000 characters',
          };
          if (typeof ack === 'function') ack(errRes);
          return;
        }

        if (!onSupportGroupMessageSend) {
          const errRes = {
            success: false,
            statusCode: 500,
            message: 'Support group chat handler not configured',
          };
          if (typeof ack === 'function') ack(errRes);
          return;
        }

        const message = await onSupportGroupMessageSend(userId, { text: text.trim() });

        if (typeof ack === 'function') {
          ack({ success: true, data: { message } });
        }
      } catch (err) {
        if (typeof ack === 'function') {
          ack({
            success: false,
            statusCode: err.statusCode || 500,
            message: err.message || 'Failed to send group message',
          });
        }
      }
    });

    // Handle disconnect & update lastSeenAt when last socket closes
    socket.on('disconnect', async () => {
      const sockets = onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUsers.delete(userId);
          const now = new Date();
          try {
            await prisma.user.update({
              where: { id: userId },
              data: { lastSeenAt: now },
            });
          } catch (err) {
            console.error('[Socket] Failed to update lastSeenAt:', err.message);
          }
          io.emit('user:status', {
            userId,
            isOnline: false,
            lastSeenAt: now.toISOString(),
          });
        }
      }
    });
  });

  ioInstance = io;
  return io;
};
