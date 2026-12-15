import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as friendsController from './controller.js';
import {
  listFriendMessagesSchema,
  listFriendsSchema,
  listSuggestionsSchema,
  requestIdParamSchema,
  sendFriendMessageSchema,
  userIdParamSchema,
} from './validation.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Friends
 *   description: "Sohba (صحبة) — Friends Directory, Friend Requests & Real-Time Friend Chat"
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     FriendshipStatus:
 *       type: string
 *       enum: [pending, accepted, declined]
 *       example: pending
 *     ChatThreadType:
 *       type: string
 *       enum: [FRIEND_DIRECT, DOCTOR_PATIENT, PHARMACY_PATIENT, CHARITY_DONOR, SUPPORT_GROUP]
 *       example: FRIEND_DIRECT
 *     FriendListItem:
 *       type: object
 *       properties:
 *         userId:
 *           type: string
 *           format: uuid
 *         name:
 *           type: string
 *           example: "نور محمد"
 *         role:
 *           type: string
 *           example: "PATIENT"
 *         city:
 *           type: string
 *           nullable: true
 *           example: "القاهرة"
 *         bio:
 *           type: string
 *           nullable: true
 *           example: "محاربة للذئبة الحمراء منذ 3 سنوات"
 *         isOnline:
 *           type: boolean
 *           example: true
 *         lastSeenAt:
 *           type: string
 *           format: date-time
 *           nullable: true
 *         threadId:
 *           type: string
 *           format: uuid
 *           nullable: true
 *         lastMessage:
 *           type: object
 *           nullable: true
 *           properties:
 *             id:
 *               type: string
 *               format: uuid
 *             text:
 *               type: string
 *             senderId:
 *               type: string
 *               format: uuid
 *             createdAt:
 *               type: string
 *               format: date-time
 *         unreadCount:
 *           type: integer
 *           example: 2
 *     ChatMessageItem:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         threadId:
 *           type: string
 *           format: uuid
 *         senderId:
 *           type: string
 *           format: uuid
 *         text:
 *           type: string
 *           example: "أهلاً بيكي، عاملة إيه النهاردة؟"
 *         isMe:
 *           type: boolean
 *           example: true
 *         createdAt:
 *           type: string
 *           format: date-time
 */

/**
 * @swagger
 * /api/v1/friends:
 *   get:
 *     summary: List accepted friends with online status, last message, and unread count
 *     tags: [Friends]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Filter friends by name
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Friends retrieved successfully
 *       401:
 *         description: Unauthorized
 */
router.get('/', authenticate, validate(listFriendsSchema), friendsController.listFriends);

/**
 * @swagger
 * /api/v1/friends/suggestions:
 *   get:
 *     summary: Discover suggested members (default PATIENT role, excluding self and accepted friends)
 *     tags: [Friends]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Friend suggestions retrieved successfully
 *       401:
 *         description: Unauthorized
 */
router.get(
  '/suggestions',
  authenticate,
  validate(listSuggestionsSchema),
  friendsController.listSuggestions
);

/**
 * @swagger
 * /api/v1/friends/requests:
 *   get:
 *     summary: Get incoming and outgoing pending friend requests
 *     tags: [Friends]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Friend requests retrieved successfully
 *       401:
 *         description: Unauthorized
 */
router.get('/requests', authenticate, friendsController.listFriendRequests);

/**
 * @swagger
 * /api/v1/friends/members/{userId}:
 *   get:
 *     summary: Get a member's public profile and friendship status
 *     tags: [Friends]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Member profile retrieved successfully
 *       400:
 *         description: Invalid UUID format
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User not found
 */
router.get(
  '/members/:userId',
  authenticate,
  validate(userIdParamSchema),
  friendsController.getMemberProfile
);

/**
 * @swagger
 * /api/v1/friends/requests/{userId}:
 *   post:
 *     summary: Send a friend request (auto-accepts if target already sent a pending request)
 *     tags: [Friends]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       201:
 *         description: Friend request sent (or auto-accepted) successfully
 *       400:
 *         description: Cannot send request to yourself or invalid UUID
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Target user not found
 *       409:
 *         description: Already friends or request already sent
 */
router.post(
  '/requests/:userId',
  authenticate,
  validate(userIdParamSchema),
  friendsController.sendFriendRequest
);

/**
 * @swagger
 * /api/v1/friends/requests/{requestId}/accept:
 *   patch:
 *     summary: Accept an incoming pending friend request and create direct chat thread
 *     tags: [Friends]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: requestId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Friend request accepted successfully
 *       400:
 *         description: Request is not pending or invalid UUID
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Only the recipient can accept this request
 *       404:
 *         description: Friend request not found
 */
router.patch(
  '/requests/:requestId/accept',
  authenticate,
  validate(requestIdParamSchema),
  friendsController.acceptFriendRequest
);

/**
 * @swagger
 * /api/v1/friends/requests/{requestId}/decline:
 *   patch:
 *     summary: Decline an incoming pending friend request
 *     tags: [Friends]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: requestId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Friend request declined successfully
 *       400:
 *         description: Request is not pending or invalid UUID
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Only the recipient can decline this request
 *       404:
 *         description: Friend request not found
 */
router.patch(
  '/requests/:requestId/decline',
  authenticate,
  validate(requestIdParamSchema),
  friendsController.declineFriendRequest
);

/**
 * @swagger
 * /api/v1/friends/{friendUserId}/messages:
 *   get:
 *     summary: Get paginated chat messages with an accepted friend and mark thread as read
 *     tags: [Friends]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: friendUserId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 30
 *     responses:
 *       200:
 *         description: Friend messages retrieved successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Not friends with this user
 *       404:
 *         description: User not found
 */
router.get(
  '/:friendUserId/messages',
  authenticate,
  validate(listFriendMessagesSchema),
  friendsController.listFriendMessages
);

/**
 * @swagger
 * /api/v1/friends/{friendUserId}/messages:
 *   post:
 *     summary: Send a chat message to an accepted friend (also emits Socket.IO friend:message:new)
 *     tags: [Friends]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: friendUserId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [text]
 *             properties:
 *               text:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 2000
 *                 example: "أهلاً بيكي، طمنيني عليكي!"
 *     responses:
 *       201:
 *         description: Message sent successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Not friends with this user
 *       404:
 *         description: User not found
 */
router.post(
  '/:friendUserId/messages',
  authenticate,
  validate(sendFriendMessageSchema),
  friendsController.sendFriendMessage
);

/**
 * @swagger
 * /api/v1/friends/{userId}:
 *   delete:
 *     summary: Unfriend a user or withdraw/cancel a pending friend request
 *     tags: [Friends]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Friendship or request removed successfully
 *       400:
 *         description: Invalid UUID or self user
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Friendship or request not found
 */
router.delete(
  '/:userId',
  authenticate,
  validate(userIdParamSchema),
  friendsController.removeFriendOrCancelRequest
);

export default router;
