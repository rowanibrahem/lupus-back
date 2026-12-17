import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as notificationsService from './service.js';

export const registerDeviceToken = asyncHandler(async (req, res) => {
  const deviceToken = await notificationsService.registerDeviceToken(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Device token registered successfully',
    data: { deviceToken },
  });
});

export const unregisterDeviceToken = asyncHandler(async (req, res) => {
  const result = await notificationsService.unregisterDeviceToken(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Device token unregistered successfully',
    data: result,
  });
});

export const listNotifications = asyncHandler(async (req, res) => {
  const result = await notificationsService.listNotifications(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Notifications retrieved successfully',
    data: result,
  });
});

export const markAsRead = asyncHandler(async (req, res) => {
  const notification = await notificationsService.markNotificationAsRead(req.user.id, req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Notification marked as read',
    data: { notification },
  });
});

export const markAllAsRead = asyncHandler(async (req, res) => {
  const result = await notificationsService.markAllNotificationsAsRead(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'All notifications marked as read',
    data: result,
  });
});

export const deleteNotification = asyncHandler(async (req, res) => {
  const result = await notificationsService.deleteNotification(req.user.id, req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Notification deleted successfully',
    data: result,
  });
});

export const clearAllNotifications = asyncHandler(async (req, res) => {
  const result = await notificationsService.clearAllNotifications(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'All notifications cleared successfully',
    data: result,
  });
});
