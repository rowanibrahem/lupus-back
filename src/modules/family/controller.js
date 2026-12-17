import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as familyService from './service.js';

export const getDashboard = asyncHandler(async (req, res) => {
  const result = await familyService.getFamilyDashboard(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Family dashboard retrieved successfully',
    data: result,
  });
});

export const updateAlerts = asyncHandler(async (req, res) => {
  const result = await familyService.updateAlertSettings(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Family alert settings updated successfully',
    data: result,
  });
});

export const createEncouragement = asyncHandler(async (req, res) => {
  const result = await familyService.sendEncouragementMessage(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Encouragement message sent successfully',
    data: result,
  });
});

export const listSentEncouragements = asyncHandler(async (req, res) => {
  const result = await familyService.listSentEncouragements(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Sent encouragement messages retrieved successfully',
    data: result,
  });
});

export const listTests = asyncHandler(async (req, res) => {
  const result = await familyService.listLinkedPatientTests(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Patient medical tests retrieved successfully',
    data: result,
  });
});

export const listReceivedEncouragements = asyncHandler(async (req, res) => {
  const result = await familyService.listReceivedEncouragements(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Received encouragement messages retrieved successfully',
    data: result,
  });
});

export const markEncouragementRead = asyncHandler(async (req, res) => {
  const result = await familyService.markEncouragementAsRead(req.user.id, req.params.messageId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Encouragement message marked as read',
    data: result,
  });
});
