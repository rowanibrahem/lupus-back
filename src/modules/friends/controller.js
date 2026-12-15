import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as friendsService from './service.js';

export const listFriends = asyncHandler(async (req, res) => {
  const result = await friendsService.listFriends(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Friends retrieved successfully',
    data: result,
  });
});

export const listSuggestions = asyncHandler(async (req, res) => {
  const result = await friendsService.listSuggestions(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Friend suggestions retrieved successfully',
    data: result,
  });
});

export const listFriendRequests = asyncHandler(async (req, res) => {
  const result = await friendsService.listFriendRequests(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Friend requests retrieved successfully',
    data: result,
  });
});

export const getMemberProfile = asyncHandler(async (req, res) => {
  const member = await friendsService.getMemberProfile(req.user.id, req.params.userId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Member profile retrieved successfully',
    data: { member },
  });
});

export const sendFriendRequest = asyncHandler(async (req, res) => {
  const result = await friendsService.sendFriendRequest(req.user.id, req.params.userId);
  return sendSuccess(res, {
    statusCode: 201,
    message: result.autoAccepted
      ? 'Friend request auto-accepted; you are now friends'
      : 'Friend request sent successfully',
    data: result,
  });
});

export const acceptFriendRequest = asyncHandler(async (req, res) => {
  const result = await friendsService.acceptFriendRequest(req.user.id, req.params.requestId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Friend request accepted successfully',
    data: result,
  });
});

export const declineFriendRequest = asyncHandler(async (req, res) => {
  const result = await friendsService.declineFriendRequest(req.user.id, req.params.requestId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Friend request declined successfully',
    data: result,
  });
});

export const removeFriendOrCancelRequest = asyncHandler(async (req, res) => {
  const result = await friendsService.removeFriendOrCancelRequest(req.user.id, req.params.userId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Friendship or request removed successfully',
    data: result,
  });
});

export const listFriendMessages = asyncHandler(async (req, res) => {
  const result = await friendsService.listFriendMessages(
    req.user.id,
    req.params.friendUserId,
    req.query
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Friend messages retrieved successfully',
    data: result,
  });
});

export const sendFriendMessage = asyncHandler(async (req, res) => {
  const message = await friendsService.sendFriendMessage(
    req.user.id,
    req.params.friendUserId,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Message sent successfully',
    data: { message },
  });
});
