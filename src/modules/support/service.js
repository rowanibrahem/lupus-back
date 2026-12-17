import { prisma } from '../../config/prisma.js';
import { ApiError } from '../../utils/apiError.js';
import { emitToRoom, getOnlineUsersCount, isUserOnline } from '../../config/socket.js';
import { notifyUser } from '../notifications/notificationDispatcher.js';
import {
  AUTHOR_SELECT,
  buildPagination,
  formatGroupChatMessage,
  formatSupportAuthor,
  formatSupportComment,
  formatSupportPost,
} from './helpers.js';

export const SUPPORT_GROUP_ROOM = 'support:group';

/**
 * Returns accepted friend IDs for the given user.
 */
const getAcceptedFriendIds = async (userId) => {
  const friendships = await prisma.friendship.findMany({
    where: {
      status: 'accepted',
      OR: [{ requesterId: userId }, { addresseeId: userId }],
    },
    select: {
      requesterId: true,
      addresseeId: true,
    },
  });

  return friendships.map((f) => (f.requesterId === userId ? f.addresseeId : f.requesterId));
};

/**
 * Checks whether two users have an accepted friendship.
 */
const areAcceptedFriends = async (userAId, userBId) => {
  const friendship = await prisma.friendship.findFirst({
    where: {
      status: 'accepted',
      OR: [
        { requesterId: userAId, addresseeId: userBId },
        { requesterId: userBId, addresseeId: userAId },
      ],
    },
    select: { id: true },
  });

  return Boolean(friendship);
};

/**
 * Enforces PostVisibility privacy rule on a single post.
 */
const assertCanAccessPost = async (post, viewerUserId) => {
  if (post.visibility === 'public') return;
  if (post.authorId === viewerUserId) return;

  const isFriend = await areAcceptedFriends(viewerUserId, post.authorId);
  if (!isFriend) {
    throw ApiError.forbidden('This post is only visible to friends of the author');
  }
};

/**
 * Finds or auto-creates the single SUPPORT_GROUP ChatThread.
 */
const findOrCreateSupportGroupThread = async () => {
  const existing = await prisma.chatThread.findFirst({
    where: { type: 'SUPPORT_GROUP' },
    orderBy: { createdAt: 'asc' },
  });

  if (existing) return existing;

  return prisma.chatThread.create({
    data: {
      type: 'SUPPORT_GROUP',
    },
  });
};

// ============================================================================
// 1. GET /api/v1/support/posts
// ============================================================================

export const listPosts = async (viewerUserId, query = {}) => {
  const acceptedFriendIds = await getAcceptedFriendIds(viewerUserId);
  const allowedFriendAuthors = [viewerUserId, ...acceptedFriendIds];

  const where = {
    OR: [
      { visibility: 'public' },
      { visibility: 'friends', authorId: { in: allowedFriendAuthors } },
    ],
  };

  if (query.type) {
    where.type = query.type;
  }

  if (query.friendsOnly === true) {
    if (query.authorId) {
      where.authorId = acceptedFriendIds.includes(query.authorId)
        ? query.authorId
        : { in: [] };
    } else {
      where.authorId = { in: acceptedFriendIds };
    }
  } else if (query.authorId) {
    where.authorId = query.authorId;
  }

  if (query.search) {
    where.content = { contains: query.search, mode: 'insensitive' };
  }

  if (query.featuredOnly === true) {
    where.isFeatured = true;
  }

  const orderBy =
    query.sort === 'mostLiked'
      ? [{ likes: { _count: 'desc' } }, { createdAt: 'desc' }]
      : [{ createdAt: 'desc' }];

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const [total, posts] = await Promise.all([
    prisma.supportPost.count({ where }),
    prisma.supportPost.findMany({
      where,
      include: {
        author: { select: AUTHOR_SELECT },
        likes: {
          where: { userId: viewerUserId },
          select: { id: true },
        },
        _count: {
          select: {
            likes: true,
            comments: true,
          },
        },
      },
      orderBy,
      skip,
      take: limit,
    }),
  ]);

  return {
    posts: posts.map((post) => formatSupportPost(post, viewerUserId)),
    pagination: buildPagination(page, limit, total),
  };
};

// ============================================================================
// 2. GET /api/v1/support/posts/:postId
// ============================================================================

export const getPostById = async (viewerUserId, postId) => {
  const post = await prisma.supportPost.findUnique({
    where: { id: postId },
    include: {
      author: { select: AUTHOR_SELECT },
      likes: {
        where: { userId: viewerUserId },
        select: { id: true },
      },
      _count: {
        select: {
          likes: true,
          comments: true,
        },
      },
      comments: {
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: {
          author: { select: AUTHOR_SELECT },
          likes: {
            where: { userId: viewerUserId },
            select: { id: true },
          },
          _count: {
            select: { likes: true },
          },
        },
      },
    },
  });

  if (!post) {
    throw ApiError.notFound('Support post not found');
  }

  await assertCanAccessPost(post, viewerUserId);

  return {
    post: formatSupportPost(post, viewerUserId),
    comments: post.comments.map((c) => formatSupportComment(c, viewerUserId)),
  };
};

// ============================================================================
// 3. POST /api/v1/support/posts
// ============================================================================

export const createPost = async (authorId, payload) => {
  const post = await prisma.supportPost.create({
    data: {
      authorId,
      type: payload.type,
      content: payload.content,
      visibility: payload.visibility ?? 'public',
    },
    include: {
      author: { select: AUTHOR_SELECT },
      _count: {
        select: {
          likes: true,
          comments: true,
        },
      },
    },
  });

  return formatSupportPost({ ...post, likes: [] }, authorId);
};

// ============================================================================
// 4. PATCH /api/v1/support/posts/:postId
// ============================================================================

export const updatePost = async (userId, postId, payload) => {
  const existing = await prisma.supportPost.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true },
  });

  if (!existing) {
    throw ApiError.notFound('Support post not found');
  }

  if (existing.authorId !== userId) {
    throw ApiError.forbidden('Only the post author can edit this post');
  }

  const updateData = {};
  if (payload.content !== undefined) updateData.content = payload.content;
  if (payload.visibility !== undefined) updateData.visibility = payload.visibility;

  const updated = await prisma.supportPost.update({
    where: { id: postId },
    data: updateData,
    include: {
      author: { select: AUTHOR_SELECT },
      likes: {
        where: { userId },
        select: { id: true },
      },
      _count: {
        select: {
          likes: true,
          comments: true,
        },
      },
    },
  });

  return formatSupportPost(updated, userId);
};

// ============================================================================
// 5. DELETE /api/v1/support/posts/:postId
// ============================================================================

export const deletePost = async (userId, postId) => {
  const existing = await prisma.supportPost.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true },
  });

  if (!existing) {
    throw ApiError.notFound('Support post not found');
  }

  if (existing.authorId !== userId) {
    throw ApiError.forbidden('Only the post author can delete this post');
  }

  await prisma.supportPost.delete({
    where: { id: postId },
  });

  return { deletedPostId: postId };
};

// ============================================================================
// 6. POST /api/v1/support/posts/:postId/like
// ============================================================================

export const togglePostLike = async (userId, postId) => {
  const post = await prisma.supportPost.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true, visibility: true },
  });

  if (!post) {
    throw ApiError.notFound('Support post not found');
  }

  await assertCanAccessPost(post, userId);

  const existingLike = await prisma.supportPostLike.findUnique({
    where: {
      postId_userId: {
        postId,
        userId,
      },
    },
  });

  let isLikedByMe;
  if (existingLike) {
    await prisma.supportPostLike.delete({
      where: { id: existingLike.id },
    });
    isLikedByMe = false;
  } else {
    await prisma.supportPostLike.create({
      data: {
        postId,
        userId,
      },
    });
    isLikedByMe = true;
  }

  const likesCount = await prisma.supportPostLike.count({
    where: { postId },
  });

  return {
    postId,
    likesCount,
    isLikedByMe,
  };
};

// ============================================================================
// 6b. GET /api/v1/support/posts/:postId/likes
// ============================================================================

export const listPostLikes = async (viewerUserId, postId, query = {}) => {
  const post = await prisma.supportPost.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true, visibility: true },
  });

  if (!post) {
    throw ApiError.notFound('Support post not found');
  }

  await assertCanAccessPost(post, viewerUserId);

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 30;
  const skip = (page - 1) * limit;

  const [total, likes] = await Promise.all([
    prisma.supportPostLike.count({ where: { postId } }),
    prisma.supportPostLike.findMany({
      where: { postId },
      include: {
        user: { select: AUTHOR_SELECT },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    likes: likes.map((like) => formatSupportAuthor(like.user)),
    pagination: buildPagination(page, limit, total),
  };
};

// ============================================================================
// 7. GET /api/v1/support/posts/:postId/comments
// ============================================================================

export const listComments = async (viewerUserId, postId, query = {}) => {
  const post = await prisma.supportPost.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true, visibility: true },
  });

  if (!post) {
    throw ApiError.notFound('Support post not found');
  }

  await assertCanAccessPost(post, viewerUserId);

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 30;
  const order = query.order === 'asc' ? 'asc' : 'desc';
  const skip = (page - 1) * limit;

  const [total, comments] = await Promise.all([
    prisma.supportComment.count({ where: { postId } }),
    prisma.supportComment.findMany({
      where: { postId },
      include: {
        author: { select: AUTHOR_SELECT },
        likes: {
          where: { userId: viewerUserId },
          select: { id: true },
        },
        _count: {
          select: { likes: true },
        },
      },
      orderBy: { createdAt: order },
      skip,
      take: limit,
    }),
  ]);

  return {
    comments: comments.map((c) => formatSupportComment(c, viewerUserId)),
    pagination: buildPagination(page, limit, total),
  };
};

// ============================================================================
// 8. POST /api/v1/support/posts/:postId/comments
// ============================================================================

export const createComment = async (authorId, postId, payload) => {
  const post = await prisma.supportPost.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true, visibility: true },
  });

  if (!post) {
    throw ApiError.notFound('Support post not found');
  }

  await assertCanAccessPost(post, authorId);

  const comment = await prisma.supportComment.create({
    data: {
      postId,
      authorId,
      content: payload.content,
    },
    include: {
      author: { select: AUTHOR_SELECT },
      _count: {
        select: { likes: true },
      },
    },
  });

  if (post.authorId !== authorId) {
    void notifyUser({
      userId: post.authorId,
      title: 'تعليق جديد على منشورك',
      body: `علّق ${comment.author?.name || 'أحد الأعضاء'}: ${payload.content.slice(0, 100)}`,
      type: 'supportInteraction',
      data: { postId, commentId: comment.id },
    });
  }

  return formatSupportComment({ ...comment, likes: [] }, authorId);
};

// ============================================================================
// 9. DELETE /api/v1/support/posts/:postId/comments/:commentId
// ============================================================================

export const deleteComment = async (userId, postId, commentId) => {
  const comment = await prisma.supportComment.findFirst({
    where: { id: commentId, postId },
    select: {
      id: true,
      authorId: true,
      post: {
        select: { authorId: true },
      },
    },
  });

  if (!comment) {
    throw ApiError.notFound('Comment not found');
  }

  if (comment.authorId !== userId && comment.post.authorId !== userId) {
    throw ApiError.forbidden('Only the comment author or the post author can delete this comment');
  }

  await prisma.supportComment.delete({
    where: { id: commentId },
  });

  return {
    deletedCommentId: commentId,
    postId,
  };
};

// ============================================================================
// 10. POST /api/v1/support/comments/:commentId/like
// ============================================================================

export const toggleCommentLike = async (userId, commentId) => {
  const comment = await prisma.supportComment.findUnique({
    where: { id: commentId },
    select: {
      id: true,
      post: {
        select: {
          id: true,
          authorId: true,
          visibility: true,
        },
      },
    },
  });

  if (!comment) {
    throw ApiError.notFound('Comment not found');
  }

  await assertCanAccessPost(comment.post, userId);

  const existingLike = await prisma.supportCommentLike.findUnique({
    where: {
      commentId_userId: {
        commentId,
        userId,
      },
    },
  });

  let isLikedByMe;
  if (existingLike) {
    await prisma.supportCommentLike.delete({
      where: { id: existingLike.id },
    });
    isLikedByMe = false;
  } else {
    await prisma.supportCommentLike.create({
      data: {
        commentId,
        userId,
      },
    });
    isLikedByMe = true;
  }

  const likesCount = await prisma.supportCommentLike.count({
    where: { commentId },
  });

  return {
    commentId,
    likesCount,
    isLikedByMe,
  };
};

// ============================================================================
// 11. GET /api/v1/support/group-chat/messages
// ============================================================================

export const listGroupChatMessages = async (viewerUserId, query = {}) => {
  const thread = await findOrCreateSupportGroupThread();

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 30;
  const skip = (page - 1) * limit;

  const [total, messages] = await Promise.all([
    prisma.chatMessage.count({ where: { threadId: thread.id } }),
    prisma.chatMessage.findMany({
      where: { threadId: thread.id },
      include: {
        sender: { select: AUTHOR_SELECT },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    threadId: thread.id,
    onlineMembersCount: getOnlineUsersCount(),
    messages: messages.map((m) => formatGroupChatMessage(m, viewerUserId)),
    pagination: buildPagination(page, limit, total),
  };
};

// ============================================================================
// 12. POST /api/v1/support/group-chat/messages (+ reused by Socket.IO)
// ============================================================================

export const sendGroupChatMessage = async (senderId, payload) => {
  const thread = await findOrCreateSupportGroupThread();
  const now = new Date();

  const [createdMessage] = await prisma.$transaction([
    prisma.chatMessage.create({
      data: {
        threadId: thread.id,
        senderId,
        text: payload.text,
      },
      include: {
        sender: { select: AUTHOR_SELECT },
      },
    }),
    prisma.chatThread.update({
      where: { id: thread.id },
      data: { updatedAt: now },
    }),
  ]);

  const broadcastMessage = formatGroupChatMessage(createdMessage, null);
  emitToRoom(SUPPORT_GROUP_ROOM, 'support:group:message:new', broadcastMessage);

  return formatGroupChatMessage(createdMessage, senderId);
};

// ============================================================================
// 13. GET /api/v1/support/group-chat/members
// ============================================================================

export const listGroupChatMembers = async (query = {}) => {
  const where = {
    isActive: true,
  };

  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { bio: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const users = await prisma.user.findMany({
    where,
    select: {
      ...AUTHOR_SELECT,
      lastSeenAt: true,
      createdAt: true,
    },
    orderBy: [{ lastSeenAt: 'desc' }, { createdAt: 'desc' }],
  });

  // Sort online members first so active participants appear at the top of the sheet
  const sorted = users
    .map((u) => ({
      user: u,
      online: isUserOnline(u.id),
    }))
    .sort((a, b) => Number(b.online) - Number(a.online));

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 30;
  const total = sorted.length;
  const start = (page - 1) * limit;
  const members = sorted.slice(start, start + limit).map(({ user }) => formatSupportAuthor(user));

  return {
    onlineMembersCount: getOnlineUsersCount(),
    members,
    pagination: buildPagination(page, limit, total),
  };
};
