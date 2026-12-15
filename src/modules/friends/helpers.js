import { isUserOnline } from '../../config/socket.js';

export const buildPagination = (page, limit, total) => {
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
  };
};

export const formatUserPublic = (user) => ({
  userId: user.id,
  name: user.name,
  role: user.role,
  city: user.city ?? null,
  bio: user.bio ?? null,
  isOnline: isUserOnline(user.id),
  lastSeenAt:
    user.lastSeenAt instanceof Date ? user.lastSeenAt.toISOString() : user.lastSeenAt ?? null,
});

export const formatLastMessage = (message) => {
  if (!message) return null;
  return {
    id: message.id,
    text: message.text,
    senderId: message.senderId,
    createdAt:
      message.createdAt instanceof Date ? message.createdAt.toISOString() : message.createdAt,
  };
};

export const formatChatMessage = (message, viewerUserId) => ({
  id: message.id,
  threadId: message.threadId,
  senderId: message.senderId,
  text: message.text,
  isMe: message.senderId === viewerUserId,
  createdAt:
    message.createdAt instanceof Date ? message.createdAt.toISOString() : message.createdAt,
});

export const formatFriendRequestItem = (friendship, peerUser) => ({
  requestId: friendship.id,
  status: friendship.status,
  createdAt:
    friendship.createdAt instanceof Date
      ? friendship.createdAt.toISOString()
      : friendship.createdAt,
  user: formatUserPublic(peerUser),
});
