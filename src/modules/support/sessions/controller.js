import { asyncHandler } from '../../../utils/asyncHandler.js';
import { sendSuccess } from '../../../utils/apiResponse.js';
import * as sessionsService from './service.js';

export const getMyVolunteerStatus = asyncHandler(async (req, res) => {
  const result = await sessionsService.getMyVolunteerStatus(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Volunteer status retrieved successfully',
    data: result,
  });
});

export const applyVolunteer = asyncHandler(async (req, res) => {
  const profile = await sessionsService.applyVolunteer(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Volunteer application submitted successfully',
    data: { profile },
  });
});

export const listGroupSessions = asyncHandler(async (req, res) => {
  const result = await sessionsService.listGroupSessions(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Group therapy sessions retrieved successfully',
    data: result,
  });
});

export const getGroupSessionById = asyncHandler(async (req, res) => {
  const session = await sessionsService.getGroupSessionById(req.user.id, req.params.sessionId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Group therapy session retrieved successfully',
    data: { session },
  });
});

export const createGroupSession = asyncHandler(async (req, res) => {
  const session = await sessionsService.createGroupSession(req.user, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Group therapy session created successfully',
    data: { session },
  });
});

export const joinGroupSession = asyncHandler(async (req, res) => {
  const result = await sessionsService.joinGroupSession(req.user.id, req.params.sessionId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Joined group therapy session successfully',
    data: result,
  });
});

export const leaveGroupSession = asyncHandler(async (req, res) => {
  const result = await sessionsService.leaveGroupSession(req.user.id, req.params.sessionId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Left group therapy session successfully',
    data: result,
  });
});

export const toggleGroupSessionLive = asyncHandler(async (req, res) => {
  const session = await sessionsService.toggleGroupSessionLive(
    req.user.id,
    req.params.sessionId,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Group therapy session live status updated successfully',
    data: { session },
  });
});

export const deleteGroupSession = asyncHandler(async (req, res) => {
  const result = await sessionsService.deleteGroupSession(req.user.id, req.params.sessionId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Group therapy session deleted successfully',
    data: result,
  });
});

export const listAudioSessions = asyncHandler(async (req, res) => {
  const result = await sessionsService.listAudioSessions(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Recorded audio sessions retrieved successfully',
    data: result,
  });
});

export const createAudioSession = asyncHandler(async (req, res) => {
  const session = await sessionsService.createAudioSession(req.user, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Recorded audio session created successfully',
    data: { session },
  });
});

export const deleteAudioSession = asyncHandler(async (req, res) => {
  const result = await sessionsService.deleteAudioSession(req.user.id, req.params.audioId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Recorded audio session deleted successfully',
    data: result,
  });
});
