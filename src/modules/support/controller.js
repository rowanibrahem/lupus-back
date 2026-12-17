import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as supportService from './service.js';

export const listPosts = asyncHandler(async (req, res) => {
  const result = await supportService.listPosts(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Support posts retrieved successfully',
    data: result,
  });
});

export const getPostById = asyncHandler(async (req, res) => {
  const result = await supportService.getPostById(req.user.id, req.params.postId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Support post retrieved successfully',
    data: result,
  });
});

export const createPost = asyncHandler(async (req, res) => {
  const post = await supportService.createPost(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Support post created successfully',
    data: { post },
  });
});

export const updatePost = asyncHandler(async (req, res) => {
  const post = await supportService.updatePost(req.user.id, req.params.postId, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Support post updated successfully',
    data: { post },
  });
});

export const deletePost = asyncHandler(async (req, res) => {
  const result = await supportService.deletePost(req.user.id, req.params.postId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Support post deleted successfully',
    data: result,
  });
});

export const togglePostLike = asyncHandler(async (req, res) => {
  const result = await supportService.togglePostLike(req.user.id, req.params.postId);
  return sendSuccess(res, {
    statusCode: 200,
    message: result.isLikedByMe ? 'Post liked successfully' : 'Post unliked successfully',
    data: result,
  });
});

export const listPostLikes = asyncHandler(async (req, res) => {
  const result = await supportService.listPostLikes(req.user.id, req.params.postId, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Post likes retrieved successfully',
    data: result,
  });
});

export const listComments = asyncHandler(async (req, res) => {
  const result = await supportService.listComments(req.user.id, req.params.postId, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Post comments retrieved successfully',
    data: result,
  });
});

export const createComment = asyncHandler(async (req, res) => {
  const comment = await supportService.createComment(req.user.id, req.params.postId, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Comment added successfully',
    data: { comment },
  });
});

export const deleteComment = asyncHandler(async (req, res) => {
  const result = await supportService.deleteComment(
    req.user.id,
    req.params.postId,
    req.params.commentId
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Comment deleted successfully',
    data: result,
  });
});

export const toggleCommentLike = asyncHandler(async (req, res) => {
  const result = await supportService.toggleCommentLike(req.user.id, req.params.commentId);
  return sendSuccess(res, {
    statusCode: 200,
    message: result.isLikedByMe ? 'Comment liked successfully' : 'Comment unliked successfully',
    data: result,
  });
});

export const listGroupChatMessages = asyncHandler(async (req, res) => {
  const result = await supportService.listGroupChatMessages(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Support group chat messages retrieved successfully',
    data: result,
  });
});

export const sendGroupChatMessage = asyncHandler(async (req, res) => {
  const message = await supportService.sendGroupChatMessage(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Group chat message sent successfully',
    data: { message },
  });
});

export const listGroupChatMembers = asyncHandler(async (req, res) => {
  const result = await supportService.listGroupChatMembers(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Support group chat members retrieved successfully',
    data: result,
  });
});
