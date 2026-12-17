import { prisma } from '../../config/prisma.js';
import { emitToUser } from '../../config/socket.js';
import { getFirebaseMessaging } from '../../config/firebase.js';

const INVALID_FCM_ERROR_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

export const formatNotification = (notification) => ({
  id: notification.id,
  userId: notification.userId,
  title: notification.title,
  body: notification.body,
  type: notification.type,
  data:
    notification.data && typeof notification.data === 'object' && !Array.isArray(notification.data)
      ? notification.data
      : {},
  isRead: Boolean(notification.isRead),
  createdAt:
    notification.createdAt instanceof Date
      ? notification.createdAt.toISOString()
      : notification.createdAt,
});

const stringifyValues = (obj = {}) => {
  const result = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'string') {
      result[key] = value;
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      result[key] = String(value);
    } else {
      result[key] = JSON.stringify(value);
    }
  }
  return result;
};

/**
 * Central notification dispatcher:
 * 1. Persists notification in PostgreSQL
 * 2. Emits real-time `notification:new` Socket.IO event
 * 3. Sends FCM multicast push to all registered device tokens (if Firebase is configured)
 * 4. Cleans up invalid/unregistered FCM tokens automatically
 * Never throws to callers so primary API operations are never blocked.
 */
export const notifyUser = async ({
  userId,
  title,
  body,
  type = 'general',
  data = {},
}) => {
  try {
    if (!userId || !title || !body) return null;

    const saved = await prisma.notification.create({
      data: {
        userId,
        title: String(title),
        body: String(body),
        type,
        data: data && typeof data === 'object' ? data : {},
      },
    });

    const formatted = formatNotification(saved);

    // Real-time Socket.IO delivery
    try {
      emitToUser(userId, 'notification:new', formatted);
    } catch (socketError) {
      console.error('[Notifications] Socket emit failed:', socketError.message);
    }

    // Firebase Cloud Messaging push delivery
    try {
      const messaging = getFirebaseMessaging();
      if (messaging) {
        const deviceTokens = await prisma.deviceToken.findMany({
          where: { userId },
          select: { token: true },
        });

        const tokens = deviceTokens.map((item) => item.token).filter(Boolean);

        if (tokens.length > 0) {
          const response = await messaging.sendEachForMulticast({
            tokens,
            notification: {
              title: formatted.title,
              body: formatted.body,
            },
            data: stringifyValues({
              ...formatted.data,
              type: formatted.type,
              notificationId: formatted.id,
            }),
            android: {
              notification: {
                channelId: 'lupus_push_notifications',
                priority: 'high',
              },
            },
          });

          const invalidTokens = [];
          response.responses.forEach((resp, idx) => {
            if (!resp.success && resp.error && INVALID_FCM_ERROR_CODES.has(resp.error.code)) {
              invalidTokens.push(tokens[idx]);
            }
          });

          if (invalidTokens.length > 0) {
            await prisma.deviceToken.deleteMany({
              where: { token: { in: invalidTokens } },
            });
          }
        }
      }
    } catch (fcmError) {
      console.error('[Notifications] FCM multicast failed:', fcmError.message);
    }

    return formatted;
  } catch (error) {
    console.error('[Notifications] notifyUser failed:', error.message);
    return null;
  }
};
