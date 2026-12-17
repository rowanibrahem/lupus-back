import { isUserOnline } from '../../config/socket.js';

export const AUTHOR_SELECT = {
  id: true,
  name: true,
  role: true,
  bio: true,
  isActive: true,
};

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

export const formatSupportAuthor = (user) => ({
  userId: user.id,
  name: user.name,
  role: user.role,
  bio: user.bio ?? null,
  isOnline: isUserOnline(user.id),
});

export const formatSupportPost = (post, viewerUserId) => ({
  id: post.id,
  type: post.type,
  content: post.content,
  visibility: post.visibility,
  isFeatured: post.isFeatured,
  author: formatSupportAuthor(post.author),
  likesCount: post._count?.likes ?? 0,
  commentsCount: post._count?.comments ?? 0,
  isLikedByMe: Array.isArray(post.likes) ? post.likes.length > 0 : Boolean(post.isLikedByMe),
  createdAt: post.createdAt instanceof Date ? post.createdAt.toISOString() : post.createdAt,
  updatedAt: post.updatedAt instanceof Date ? post.updatedAt.toISOString() : post.updatedAt,
});

export const formatSupportComment = (comment, viewerUserId) => ({
  id: comment.id,
  postId: comment.postId,
  content: comment.content,
  author: formatSupportAuthor(comment.author),
  likesCount: comment._count?.likes ?? 0,
  isLikedByMe: Array.isArray(comment.likes)
    ? comment.likes.length > 0
    : Boolean(comment.isLikedByMe),
  isMe: comment.authorId === viewerUserId,
  createdAt:
    comment.createdAt instanceof Date ? comment.createdAt.toISOString() : comment.createdAt,
});

export const formatGroupChatMessage = (message, viewerUserId) => ({
  id: message.id,
  threadId: message.threadId,
  sender: formatSupportAuthor(message.sender),
  text: message.text,
  isMe: viewerUserId ? message.senderId === viewerUserId : false,
  createdAt:
    message.createdAt instanceof Date ? message.createdAt.toISOString() : message.createdAt,
});
