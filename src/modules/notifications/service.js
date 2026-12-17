import { prisma } from '../../config/prisma.js';
import { ApiError } from '../../utils/apiError.js';
import { formatNotification } from './notificationDispatcher.js';

export const registerDeviceToken = async (userId, { token, platform = 'android' }) => {
  const deviceToken = await prisma.deviceToken.upsert({
    where: { token },
    create: {
      userId,
      token,
      platform,
    },
    update: {
      userId,
      platform,
    },
  });

  return {
    id: deviceToken.id,
    userId: deviceToken.userId,
    token: deviceToken.token,
    platform: deviceToken.platform,
    updatedAt: deviceToken.updatedAt.toISOString(),
  };
};

export const unregisterDeviceToken = async (userId, { token }) => {
  const result = await prisma.deviceToken.deleteMany({
    where: {
      token,
      userId,
    },
  });

  return {
    removed: result.count > 0,
    deletedCount: result.count,
  };
};

export const listNotifications = async (userId, { page = 1, limit = 20, unreadOnly = false }) => {
  const where = {
    userId,
    ...(unreadOnly ? { isRead: false } : {}),
  };

  const skip = (page - 1) * limit;

  const [items, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({
      where: {
        userId,
        isRead: false,
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    notifications: items.map(formatNotification),
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
};

export const markNotificationAsRead = async (userId, notificationId) => {
  const existing = await prisma.notification.findFirst({
    where: {
      id: notificationId,
      userId,
    },
  });

  if (!existing) {
    throw ApiError.notFound('Notification not found');
  }

  const updated = existing.isRead
    ? existing
    : await prisma.notification.update({
        where: { id: notificationId },
        data: { isRead: true },
      });

  return formatNotification(updated);
};

export const markAllNotificationsAsRead = async (userId) => {
  const result = await prisma.notification.updateMany({
    where: {
      userId,
      isRead: false,
    },
    data: { isRead: true },
  });

  return {
    updatedCount: result.count,
  };
};

export const deleteNotification = async (userId, notificationId) => {
  const existing = await prisma.notification.findFirst({
    where: {
      id: notificationId,
      userId,
    },
    select: { id: true },
  });

  if (!existing) {
    throw ApiError.notFound('Notification not found');
  }

  await prisma.notification.delete({
    where: { id: notificationId },
  });

  return { deletedId: notificationId };
};

export const clearAllNotifications = async (userId) => {
  const result = await prisma.notification.deleteMany({
    where: { userId },
  });

  return {
    deletedCount: result.count,
  };
};
