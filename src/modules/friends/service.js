import { prisma } from '../../config/prisma.js';
import { ApiError } from '../../utils/apiError.js';
import { emitToUser, isUserOnline } from '../../config/socket.js';
import { notifyUser } from '../notifications/notificationDispatcher.js';
import {
  buildPagination,
  formatChatMessage,
  formatFriendRequestItem,
  formatLastMessage,
  formatUserPublic,
} from './helpers.js';

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  role: true,
  city: true,
  bio: true,
  lastSeenAt: true,
  isActive: true,
};

const getActiveUserOrThrow = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: USER_PUBLIC_SELECT,
  });

  if (!user || !user.isActive) {
    throw ApiError.notFound('User not found');
  }

  return user;
};

/**
 * Finds the friendship record between two users regardless of direction.
 */
const findFriendshipBetween = async (userAId, userBId) => {
  return prisma.friendship.findFirst({
    where: {
      OR: [
        { requesterId: userAId, addresseeId: userBId },
        { requesterId: userBId, addresseeId: userAId },
      ],
    },
  });
};

/**
 * Finds or creates a FRIEND_DIRECT ChatThread between two users.
 */
const findOrCreateDirectThread = async (userAId, userBId) => {
  const existing = await prisma.chatThread.findFirst({
    where: {
      type: 'FRIEND_DIRECT',
      AND: [
        { participants: { some: { userId: userAId } } },
        { participants: { some: { userId: userBId } } },
      ],
    },
    include: {
      participants: true,
    },
  });

  if (existing) return existing;

  return prisma.chatThread.create({
    data: {
      type: 'FRIEND_DIRECT',
      participants: {
        create: [{ userId: userAId }, { userId: userBId }],
      },
    },
    include: {
      participants: true,
    },
  });
};

// ============================================================================
// 1. GET /api/v1/friends — Accepted friends with lastMessage & unreadCount
// ============================================================================

export const listFriends = async (userId, query = {}) => {
  const friendships = await prisma.friendship.findMany({
    where: {
      status: 'accepted',
      OR: [{ requesterId: userId }, { addresseeId: userId }],
    },
    include: {
      requester: { select: USER_PUBLIC_SELECT },
      addressee: { select: USER_PUBLIC_SELECT },
    },
    orderBy: { updatedAt: 'desc' },
  });

  const searchLower = query.search ? query.search.toLowerCase() : null;

  const friendEntries = [];
  for (const f of friendships) {
    const peer = f.requesterId === userId ? f.addressee : f.requester;
    if (!peer || !peer.isActive) continue;
    if (searchLower && !peer.name.toLowerCase().includes(searchLower)) continue;
    friendEntries.push({ friendship: f, peer });
  }

  // Fetch all FRIEND_DIRECT threads for this user to attach threadId, lastMessage, unreadCount
  const threads = await prisma.chatThread.findMany({
    where: {
      type: 'FRIEND_DIRECT',
      participants: { some: { userId } },
    },
    include: {
      participants: {
        select: { userId: true, lastReadAt: true },
      },
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { id: true, text: true, senderId: true, createdAt: true },
      },
    },
  });

  const threadByPeerId = new Map();
  for (const thread of threads) {
    const peerParticipant = thread.participants.find((p) => p.userId !== userId);
    const myParticipant = thread.participants.find((p) => p.userId === userId);
    if (peerParticipant) {
      threadByPeerId.set(peerParticipant.userId, {
        thread,
        myLastReadAt: myParticipant?.lastReadAt ?? new Date(0),
      });
    }
  }

  // Compute unread counts in parallel for matched friends that have a thread
  const enriched = await Promise.all(
    friendEntries.map(async ({ friendship, peer }) => {
      const threadInfo = threadByPeerId.get(peer.id) || null;
      const threadId = threadInfo?.thread.id ?? null;
      const lastMsg = threadInfo?.thread.messages?.[0] ?? null;

      let unreadCount = 0;
      if (threadId && lastMsg) {
        unreadCount = await prisma.chatMessage.count({
          where: {
            threadId,
            senderId: { not: userId },
            createdAt: { gt: threadInfo.myLastReadAt },
          },
        });
      }

      const sortTs = lastMsg
        ? new Date(lastMsg.createdAt).getTime()
        : new Date(friendship.updatedAt).getTime();

      return {
        sortTs,
        data: {
          ...formatUserPublic(peer),
          threadId,
          lastMessage: formatLastMessage(lastMsg),
          unreadCount,
        },
      };
    })
  );

  enriched.sort((a, b) => b.sortTs - a.sortTs);

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const total = enriched.length;
  const start = (page - 1) * limit;
  const friends = enriched.slice(start, start + limit).map((item) => item.data);

  return {
    friends,
    pagination: buildPagination(page, limit, total),
  };
};

// ============================================================================
// 2. GET /api/v1/friends/suggestions — Discover members (default PATIENT)
// ============================================================================

export const listSuggestions = async (userId, query = {}) => {
  // Fetch all friendships involving current user to exclude accepted friends and label pending ones
  const myFriendships = await prisma.friendship.findMany({
    where: {
      OR: [{ requesterId: userId }, { addresseeId: userId }],
    },
    select: {
      id: true,
      requesterId: true,
      addresseeId: true,
      status: true,
    },
  });

  const excludedIds = new Set([userId]);
  const relationByUserId = new Map();

  for (const f of myFriendships) {
    const otherId = f.requesterId === userId ? f.addresseeId : f.requesterId;
    if (f.status === 'accepted') {
      excludedIds.add(otherId);
    } else if (f.status === 'pending') {
      relationByUserId.set(otherId, {
        friendshipStatus: f.requesterId === userId ? 'pending_sent' : 'pending_received',
        pendingRequestId: f.id,
      });
    }
  }

  const where = {
    isActive: true,
    role: 'PATIENT',
    id: { notIn: [...excludedIds] },
  };

  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { city: { contains: query.search, mode: 'insensitive' } },
      { bio: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: USER_PUBLIC_SELECT,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  const suggestions = users.map((u) => {
    const rel = relationByUserId.get(u.id);
    return {
      ...formatUserPublic(u),
      friendshipStatus: rel ? rel.friendshipStatus : 'none',
      ...(rel ? { pendingRequestId: rel.pendingRequestId } : {}),
    };
  });

  return {
    suggestions,
    pagination: buildPagination(page, limit, total),
  };
};

// ============================================================================
// 3. GET /api/v1/friends/requests — Incoming & Outgoing pending requests
// ============================================================================

export const listFriendRequests = async (userId) => {
  const [incomingRows, outgoingRows] = await Promise.all([
    prisma.friendship.findMany({
      where: {
        addresseeId: userId,
        status: 'pending',
      },
      include: {
        requester: { select: USER_PUBLIC_SELECT },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.friendship.findMany({
      where: {
        requesterId: userId,
        status: 'pending',
      },
      include: {
        addressee: { select: USER_PUBLIC_SELECT },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  return {
    incoming: incomingRows
      .filter((r) => r.requester?.isActive)
      .map((r) => formatFriendRequestItem(r, r.requester)),
    outgoing: outgoingRows
      .filter((r) => r.addressee?.isActive)
      .map((r) => formatFriendRequestItem(r, r.addressee)),
  };
};

// ============================================================================
// 4. GET /api/v1/friends/members/:userId — Member public profile
// ============================================================================

export const getMemberProfile = async (viewerUserId, targetUserId) => {
  const targetUser = await getActiveUserOrThrow(targetUserId);

  const [friendsCount, relation] = await Promise.all([
    prisma.friendship.count({
      where: {
        status: 'accepted',
        OR: [{ requesterId: targetUserId }, { addresseeId: targetUserId }],
      },
    }),
    viewerUserId === targetUserId
      ? Promise.resolve(null)
      : findFriendshipBetween(viewerUserId, targetUserId),
  ]);

  let friendshipStatus = 'none';
  let pendingRequestId;

  if (viewerUserId === targetUserId) {
    friendshipStatus = 'self';
  } else if (relation) {
    if (relation.status === 'accepted') {
      friendshipStatus = 'friends';
    } else if (relation.status === 'pending') {
      friendshipStatus =
        relation.requesterId === viewerUserId ? 'pending_sent' : 'pending_received';
      pendingRequestId = relation.id;
    }
  }

  return {
    ...formatUserPublic(targetUser),
    friendsCount,
    friendshipStatus,
    ...(pendingRequestId ? { pendingRequestId } : {}),
  };
};

// ============================================================================
// 5. POST /api/v1/friends/requests/:userId — Send friend request
// ============================================================================

export const sendFriendRequest = async (requesterId, targetUserId) => {
  if (requesterId === targetUserId) {
    throw ApiError.badRequest('You cannot send a friend request to yourself');
  }

  const [requester, targetUser, existing] = await Promise.all([
    getActiveUserOrThrow(requesterId),
    getActiveUserOrThrow(targetUserId),
    findFriendshipBetween(requesterId, targetUserId),
  ]);

  if (existing) {
    if (existing.status === 'accepted') {
      throw ApiError.conflict('You are already friends with this user');
    }

    if (existing.status === 'pending') {
      if (existing.requesterId === requesterId) {
        throw ApiError.conflict('Friend request has already been sent');
      }

      // Target user already sent a pending request -> auto-accept!
      const accepted = await prisma.friendship.update({
        where: { id: existing.id },
        data: { status: 'accepted' },
      });

      const thread = await findOrCreateDirectThread(requesterId, targetUserId);

      emitToUser(targetUserId, 'friend:request:accepted', {
        requestId: accepted.id,
        threadId: thread.id,
        friend: formatUserPublic(requester),
      });

      void notifyUser({
        userId: targetUserId,
        title: 'تم قبول طلب الصداقة',
        body: `أصبح ${requester.name} صديقك الآن في صحبة`,
        type: 'friendAccepted',
        data: { requestId: accepted.id, threadId: thread.id, friendUserId: requester.id },
      });

      return {
        requestId: accepted.id,
        status: accepted.status,
        autoAccepted: true,
        threadId: thread.id,
        user: formatUserPublic(targetUser),
      };
    }

    // Previous declined request -> re-open as pending from requesterId -> targetUserId
    const reopened = await prisma.friendship.update({
      where: { id: existing.id },
      data: {
        requesterId,
        addresseeId: targetUserId,
        status: 'pending',
      },
    });

    emitToUser(targetUserId, 'friend:request:new', {
      requestId: reopened.id,
      from: formatUserPublic(requester),
      createdAt: reopened.updatedAt.toISOString(),
    });

    void notifyUser({
      userId: targetUserId,
      title: 'طلب صداقة جديد',
      body: `أرسل لك ${requester.name} طلب صداقة في صحبة`,
      type: 'friendRequest',
      data: { requestId: reopened.id, requesterId: requester.id },
    });

    return {
      requestId: reopened.id,
      status: reopened.status,
      autoAccepted: false,
      user: formatUserPublic(targetUser),
    };
  }

  const created = await prisma.friendship.create({
    data: {
      requesterId,
      addresseeId: targetUserId,
      status: 'pending',
    },
  });

  emitToUser(targetUserId, 'friend:request:new', {
    requestId: created.id,
    from: formatUserPublic(requester),
    createdAt: created.createdAt.toISOString(),
  });

  void notifyUser({
    userId: targetUserId,
    title: 'طلب صداقة جديد',
    body: `أرسل لك ${requester.name} طلب صداقة في صحبة`,
    type: 'friendRequest',
    data: { requestId: created.id, requesterId: requester.id },
  });

  return {
    requestId: created.id,
    status: created.status,
    autoAccepted: false,
    user: formatUserPublic(targetUser),
  };
};

// ============================================================================
// 6. PATCH /api/v1/friends/requests/:requestId/accept
// ============================================================================

export const acceptFriendRequest = async (userId, requestId) => {
  const existing = await prisma.friendship.findUnique({
    where: { id: requestId },
    include: {
      requester: { select: USER_PUBLIC_SELECT },
      addressee: { select: USER_PUBLIC_SELECT },
    },
  });

  if (!existing) {
    throw ApiError.notFound('Friend request not found');
  }

  if (existing.addresseeId !== userId) {
    throw ApiError.forbidden('Only the recipient can accept this friend request');
  }

  if (existing.status !== 'pending') {
    throw ApiError.badRequest(`Cannot accept a friend request with status "${existing.status}"`);
  }

  const accepted = await prisma.friendship.update({
    where: { id: requestId },
    data: { status: 'accepted' },
  });

  const thread = await findOrCreateDirectThread(existing.requesterId, existing.addresseeId);

  emitToUser(existing.requesterId, 'friend:request:accepted', {
    requestId: accepted.id,
    threadId: thread.id,
    friend: formatUserPublic(existing.addressee),
  });

  void notifyUser({
    userId: existing.requesterId,
    title: 'تم قبول طلب الصداقة',
    body: `قبل ${existing.addressee.name} طلب صداقتك`,
    type: 'friendAccepted',
    data: { requestId: accepted.id, threadId: thread.id, friendUserId: existing.addressee.id },
  });

  return {
    requestId: accepted.id,
    status: accepted.status,
    threadId: thread.id,
    friend: formatUserPublic(existing.requester),
  };
};

// ============================================================================
// 7. PATCH /api/v1/friends/requests/:requestId/decline
// ============================================================================

export const declineFriendRequest = async (userId, requestId) => {
  const existing = await prisma.friendship.findUnique({
    where: { id: requestId },
  });

  if (!existing) {
    throw ApiError.notFound('Friend request not found');
  }

  if (existing.addresseeId !== userId) {
    throw ApiError.forbidden('Only the recipient can decline this friend request');
  }

  if (existing.status !== 'pending') {
    throw ApiError.badRequest(`Cannot decline a friend request with status "${existing.status}"`);
  }

  const declined = await prisma.friendship.update({
    where: { id: requestId },
    data: { status: 'declined' },
  });

  return {
    requestId: declined.id,
    status: declined.status,
  };
};

// ============================================================================
// 8. DELETE /api/v1/friends/:userId — Unfriend or cancel pending request
// ============================================================================

export const removeFriendOrCancelRequest = async (userId, targetUserId) => {
  if (userId === targetUserId) {
    throw ApiError.badRequest('Invalid target user');
  }

  const existing = await findFriendshipBetween(userId, targetUserId);
  if (!existing) {
    throw ApiError.notFound('Friendship or pending request not found');
  }

  await prisma.friendship.delete({
    where: { id: existing.id },
  });

  return {
    removedUserId: targetUserId,
    previousStatus: existing.status,
  };
};

// ============================================================================
// 9. GET /api/v1/friends/:friendUserId/messages — Paginated chat history
// ============================================================================

export const listFriendMessages = async (userId, friendUserId, query = {}) => {
  if (userId === friendUserId) {
    throw ApiError.badRequest('Cannot open a friend chat with yourself');
  }

  const [peerUser, friendship] = await Promise.all([
    getActiveUserOrThrow(friendUserId),
    findFriendshipBetween(userId, friendUserId),
  ]);

  if (!friendship || friendship.status !== 'accepted') {
    throw ApiError.forbidden('You must be friends with this user to view messages');
  }

  const thread = await findOrCreateDirectThread(userId, friendUserId);

  // Mark messages as read for current user
  await prisma.chatParticipant.updateMany({
    where: {
      threadId: thread.id,
      userId,
    },
    data: {
      lastReadAt: new Date(),
    },
  });

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 30;
  const skip = (page - 1) * limit;

  const [total, messages] = await Promise.all([
    prisma.chatMessage.count({ where: { threadId: thread.id } }),
    prisma.chatMessage.findMany({
      where: { threadId: thread.id },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    threadId: thread.id,
    peer: {
      userId: peerUser.id,
      name: peerUser.name,
      bio: peerUser.bio ?? null,
      isOnline: isUserOnline(peerUser.id),
      lastSeenAt:
        peerUser.lastSeenAt instanceof Date
          ? peerUser.lastSeenAt.toISOString()
          : peerUser.lastSeenAt ?? null,
    },
    messages: messages.map((m) => formatChatMessage(m, userId)),
    pagination: buildPagination(page, limit, total),
  };
};

// ============================================================================
// 10. POST /api/v1/friends/:friendUserId/messages (+ reused by Socket.IO)
// ============================================================================

export const sendFriendMessage = async (
  senderId,
  friendUserId,
  payload,
  { emitToSender = false } = {}
) => {
  if (senderId === friendUserId) {
    throw ApiError.badRequest('Cannot send a message to yourself');
  }

  const [sender, , friendship] = await Promise.all([
    getActiveUserOrThrow(senderId),
    getActiveUserOrThrow(friendUserId),
    findFriendshipBetween(senderId, friendUserId),
  ]);

  if (!friendship || friendship.status !== 'accepted') {
    throw ApiError.forbidden('You must be friends with this user to send messages');
  }

  const thread = await findOrCreateDirectThread(senderId, friendUserId);
  const now = new Date();

  const [createdMessage] = await prisma.$transaction([
    prisma.chatMessage.create({
      data: {
        threadId: thread.id,
        senderId,
        text: payload.text,
      },
    }),
    prisma.chatThread.update({
      where: { id: thread.id },
      data: { updatedAt: now },
    }),
    prisma.chatParticipant.updateMany({
      where: {
        threadId: thread.id,
        userId: senderId,
      },
      data: { lastReadAt: now },
    }),
  ]);

  const messageForSender = formatChatMessage(createdMessage, senderId);
  const messageForRecipient = formatChatMessage(createdMessage, friendUserId);

  emitToUser(friendUserId, 'friend:message:new', messageForRecipient);
  if (emitToSender) {
    emitToUser(senderId, 'friend:message:new', messageForSender);
  }

  if (!isUserOnline(friendUserId)) {
    void notifyUser({
      userId: friendUserId,
      title: `رسالة جديدة من ${sender.name}`,
      body: payload.text.slice(0, 120),
      type: 'chat',
      data: { chatScope: 'friend', threadId: thread.id, peerUserId: senderId },
    });
  }

  return messageForSender;
};
