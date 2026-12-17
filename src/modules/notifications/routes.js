import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as notificationsController from './controller.js';
import {
  listNotificationsSchema,
  notificationIdParamSchema,
  registerDeviceTokenSchema,
  unregisterDeviceTokenSchema,
} from './validation.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Notifications
 *   description: In-App Notifications, Real-Time Socket.IO Events & Firebase Cloud Messaging (FCM) Device Tokens
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     AppNotificationType:
 *       type: string
 *       enum:
 *         - chat
 *         - friendRequest
 *         - friendAccepted
 *         - doctorBooking
 *         - doctorInquiry
 *         - pharmacyOrder
 *         - labBooking
 *         - careOrder
 *         - familyEncouragement
 *         - communityDonation
 *         - supportSession
 *         - supportInteraction
 *         - general
 *       example: doctorBooking
 *     AppNotification:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         userId:
 *           type: string
 *           format: uuid
 *         title:
 *           type: string
 *           example: "تم تأكيد حجزك"
 *         body:
 *           type: string
 *           example: "قام د. أحمد بتأكيد موعدك الطبي"
 *         type:
 *           $ref: '#/components/schemas/AppNotificationType'
 *         data:
 *           type: object
 *           additionalProperties: true
 *           example: { "bookingId": "uuid-here", "status": "confirmed" }
 *         isRead:
 *           type: boolean
 *           example: false
 *         createdAt:
 *           type: string
 *           format: date-time
 */

router.use(authenticate);

/**
 * @swagger
 * /api/v1/notifications/device-token:
 *   post:
 *     summary: Register or update an FCM device token for push notifications
 *     tags: [Notifications]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token]
 *             properties:
 *               token:
 *                 type: string
 *                 minLength: 10
 *                 example: "fcm_device_token_example_1234567890"
 *               platform:
 *                 type: string
 *                 enum: [android, ios, web]
 *                 default: android
 *     responses:
 *       200:
 *         description: Device token registered successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/device-token',
  validate(registerDeviceTokenSchema),
  notificationsController.registerDeviceToken
);

/**
 * @swagger
 * /api/v1/notifications/device-token:
 *   delete:
 *     summary: Unregister an FCM device token (called on logout)
 *     tags: [Notifications]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token]
 *             properties:
 *               token:
 *                 type: string
 *                 minLength: 10
 *                 example: "fcm_device_token_example_1234567890"
 *     responses:
 *       200:
 *         description: Device token unregistered successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 */
router.delete(
  '/device-token',
  validate(unregisterDeviceTokenSchema),
  notificationsController.unregisterDeviceToken
);

/**
 * @swagger
 * /api/v1/notifications:
 *   get:
 *     summary: List current user's notifications with pagination and unread count
 *     tags: [Notifications]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *       - in: query
 *         name: unreadOnly
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *         description: Filter to unread notifications only when set to "true"
 *     responses:
 *       200:
 *         description: Notifications retrieved successfully
 *       401:
 *         description: Unauthorized
 */
router.get('/', validate(listNotificationsSchema), notificationsController.listNotifications);

/**
 * @swagger
 * /api/v1/notifications/read-all:
 *   patch:
 *     summary: Mark all of the current user's notifications as read
 *     tags: [Notifications]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All notifications marked as read
 *       401:
 *         description: Unauthorized
 */
router.patch('/read-all', notificationsController.markAllAsRead);

/**
 * @swagger
 * /api/v1/notifications/{id}/read:
 *   patch:
 *     summary: Mark a single notification as read
 *     tags: [Notifications]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Notification marked as read
 *       400:
 *         description: Invalid notification id
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Notification not found
 */
router.patch(
  '/:id/read',
  validate(notificationIdParamSchema),
  notificationsController.markAsRead
);

/**
 * @swagger
 * /api/v1/notifications/{id}:
 *   delete:
 *     summary: Delete a single notification owned by the current user
 *     tags: [Notifications]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Notification deleted successfully
 *       400:
 *         description: Invalid notification id
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Notification not found
 */
router.delete(
  '/:id',
  validate(notificationIdParamSchema),
  notificationsController.deleteNotification
);

/**
 * @swagger
 * /api/v1/notifications:
 *   delete:
 *     summary: Clear all notifications for the current user
 *     tags: [Notifications]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All notifications cleared successfully
 *       401:
 *         description: Unauthorized
 */
router.delete('/', notificationsController.clearAllNotifications);

export default router;
