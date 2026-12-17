import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as supportController from './controller.js';
import sessionsRoutes from './sessions/routes.js';
import {
  commentIdParamSchema,
  createCommentSchema,
  createPostSchema,
  listCommentsSchema,
  listGroupChatMembersSchema,
  listGroupChatMessagesSchema,
  listPostLikesSchema,
  listPostsSchema,
  postCommentParamsSchema,
  postIdParamSchema,
  sendGroupChatMessageSchema,
  updatePostSchema,
} from './validation.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Support Community
 *   description: "Psychological Support Community — Posts, Stories, Discussions & Real-Time Group Chat"
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     SupportContentType:
 *       type: string
 *       enum: [post, discussion, story]
 *       example: post
 *     PostVisibility:
 *       type: string
 *       enum: [public, friends]
 *       example: public
 *     SupportAuthor:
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
 *         bio:
 *           type: string
 *           nullable: true
 *           example: "محاربة للذئبة الحمراء منذ 3 سنوات"
 *         isOnline:
 *           type: boolean
 *           example: true
 *     SupportPostItem:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         type:
 *           $ref: '#/components/schemas/SupportContentType'
 *         content:
 *           type: string
 *           example: "النهاردة حسيت بتحسن كبير بعد ما التزمت بالراحة وشرب المية."
 *         visibility:
 *           $ref: '#/components/schemas/PostVisibility'
 *         isFeatured:
 *           type: boolean
 *           example: false
 *         author:
 *           $ref: '#/components/schemas/SupportAuthor'
 *         likesCount:
 *           type: integer
 *           example: 12
 *         commentsCount:
 *           type: integer
 *           example: 4
 *         isLikedByMe:
 *           type: boolean
 *           example: true
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     SupportCommentItem:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         postId:
 *           type: string
 *           format: uuid
 *         content:
 *           type: string
 *           example: "ربنا يتمم شفاكي على خير يا حبيبتي!"
 *         author:
 *           $ref: '#/components/schemas/SupportAuthor'
 *         likesCount:
 *           type: integer
 *           example: 3
 *         isLikedByMe:
 *           type: boolean
 *           example: false
 *         isMe:
 *           type: boolean
 *           example: true
 *         createdAt:
 *           type: string
 *           format: date-time
 *     SupportGroupMessageItem:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         threadId:
 *           type: string
 *           format: uuid
 *         sender:
 *           $ref: '#/components/schemas/SupportAuthor'
 *         text:
 *           type: string
 *           example: "مساء الخير على كل أبطال الذئبة!"
 *         isMe:
 *           type: boolean
 *           example: true
 *         createdAt:
 *           type: string
 *           format: date-time
 */

// ============================================================================
// Posts, Stories & Discussions
// ============================================================================

/**
 * @swagger
 * /api/v1/support/posts:
 *   get:
 *     summary: List support community posts, discussions, or stories with privacy enforcement
 *     tags: [Support Community]
 *     security:
 *       - bearerAuth: []
 *     parameters:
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
 *       - in: query
 *         name: type
 *         schema:
 *           $ref: '#/components/schemas/SupportContentType'
 *         description: Filter by content type (post, discussion, story)
 *       - in: query
 *         name: authorId
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Filter posts by a specific author UUID
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Case-insensitive search in post content
 *       - in: query
 *         name: featuredOnly
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *         description: Return only featured posts/stories when true
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [latest, mostLiked]
 *           default: latest
 *         description: Sort order (latest by createdAt DESC, mostLiked by likesCount DESC then createdAt DESC)
 *       - in: query
 *         name: friendsOnly
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *         description: When true, return only posts authored by accepted friends
 *     responses:
 *       200:
 *         description: Support posts retrieved successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 */
router.get('/posts', authenticate, validate(listPostsSchema), supportController.listPosts);

/**
 * @swagger
 * /api/v1/support/posts/{postId}:
 *   get:
 *     summary: Get single post details along with its latest comments
 *     tags: [Support Community]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: postId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Support post retrieved successfully
 *       400:
 *         description: Invalid UUID format
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Post is restricted to friends of the author
 *       404:
 *         description: Support post not found
 */
router.get('/posts/:postId', authenticate, validate(postIdParamSchema), supportController.getPostById);

/**
 * @swagger
 * /api/v1/support/posts:
 *   post:
 *     summary: Create a new support post, discussion topic, or story
 *     tags: [Support Community]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [type, content]
 *             properties:
 *               type:
 *                 $ref: '#/components/schemas/SupportContentType'
 *               content:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 3000
 *                 example: "شاركونا تجربتكم مع تنظيم النوم وتقليل الإرهاق اليومي"
 *               visibility:
 *                 $ref: '#/components/schemas/PostVisibility'
 *                 default: public
 *     responses:
 *       201:
 *         description: Support post created successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 */
router.post('/posts', authenticate, validate(createPostSchema), supportController.createPost);

/**
 * @swagger
 * /api/v1/support/posts/{postId}:
 *   patch:
 *     summary: Update a post's content or visibility (author only)
 *     tags: [Support Community]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: postId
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
 *             properties:
 *               content:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 3000
 *               visibility:
 *                 $ref: '#/components/schemas/PostVisibility'
 *     responses:
 *       200:
 *         description: Support post updated successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Only the post author can edit this post
 *       404:
 *         description: Support post not found
 */
router.patch('/posts/:postId', authenticate, validate(updatePostSchema), supportController.updatePost);

/**
 * @swagger
 * /api/v1/support/posts/{postId}:
 *   delete:
 *     summary: Delete a support post (author only)
 *     tags: [Support Community]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: postId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Support post deleted successfully
 *       400:
 *         description: Invalid UUID format
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Only the post author can delete this post
 *       404:
 *         description: Support post not found
 */
router.delete('/posts/:postId', authenticate, validate(postIdParamSchema), supportController.deletePost);

/**
 * @swagger
 * /api/v1/support/posts/{postId}/like:
 *   post:
 *     summary: Toggle like on a support post
 *     tags: [Support Community]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: postId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Post like toggled successfully
 *       400:
 *         description: Invalid UUID format
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Post is restricted to friends of the author
 *       404:
 *         description: Support post not found
 */
router.post(
  '/posts/:postId/like',
  authenticate,
  validate(postIdParamSchema),
  supportController.togglePostLike
);

/**
 * @swagger
 * /api/v1/support/posts/{postId}/likes:
 *   get:
 *     summary: List users who liked a support post (Reactions Sheet)
 *     tags: [Support Community]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: postId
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
 *         description: Post likes retrieved successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Post is restricted to friends of the author
 *       404:
 *         description: Support post not found
 */
router.get(
  '/posts/:postId/likes',
  authenticate,
  validate(listPostLikesSchema),
  supportController.listPostLikes
);

// ============================================================================
// Comments & Discussion Replies
// ============================================================================

/**
 * @swagger
 * /api/v1/support/posts/{postId}/comments:
 *   get:
 *     summary: List paginated comments or discussion replies for a post
 *     tags: [Support Community]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: postId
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
 *       - in: query
 *         name: order
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *         description: Sort order by createdAt (use desc for posts, asc for DiscussionChatView)
 *     responses:
 *       200:
 *         description: Post comments retrieved successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Post is restricted to friends of the author
 *       404:
 *         description: Support post not found
 */
router.get(
  '/posts/:postId/comments',
  authenticate,
  validate(listCommentsSchema),
  supportController.listComments
);

/**
 * @swagger
 * /api/v1/support/posts/{postId}/comments:
 *   post:
 *     summary: Add a comment or discussion reply to a post
 *     tags: [Support Community]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: postId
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
 *             required: [content]
 *             properties:
 *               content:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 1500
 *                 example: "تجربة ملهمة جداً، شكراً لمشاركتك!"
 *     responses:
 *       201:
 *         description: Comment added successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Post is restricted to friends of the author
 *       404:
 *         description: Support post not found
 */
router.post(
  '/posts/:postId/comments',
  authenticate,
  validate(createCommentSchema),
  supportController.createComment
);

/**
 * @swagger
 * /api/v1/support/posts/{postId}/comments/{commentId}:
 *   delete:
 *     summary: Delete a comment (comment author or post author only)
 *     tags: [Support Community]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: postId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: commentId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Comment deleted successfully
 *       400:
 *         description: Invalid UUID format
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Only the comment author or post author can delete this comment
 *       404:
 *         description: Comment not found
 */
router.delete(
  '/posts/:postId/comments/:commentId',
  authenticate,
  validate(postCommentParamsSchema),
  supportController.deleteComment
);

/**
 * @swagger
 * /api/v1/support/comments/{commentId}/like:
 *   post:
 *     summary: Toggle like on a comment or discussion reply
 *     tags: [Support Community]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: commentId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Comment like toggled successfully
 *       400:
 *         description: Invalid UUID format
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Parent post is restricted to friends of the author
 *       404:
 *         description: Comment not found
 */
router.post(
  '/comments/:commentId/like',
  authenticate,
  validate(commentIdParamSchema),
  supportController.toggleCommentLike
);

// ============================================================================
// Public Support Group Chat
// ============================================================================

/**
 * @swagger
 * /api/v1/support/group-chat/messages:
 *   get:
 *     summary: Get paginated messages from the shared Support Group Chat (auto-creates SUPPORT_GROUP thread if needed)
 *     tags: [Support Community]
 *     security:
 *       - bearerAuth: []
 *     parameters:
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
 *         description: Support group chat messages retrieved successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 */
router.get(
  '/group-chat/messages',
  authenticate,
  validate(listGroupChatMessagesSchema),
  supportController.listGroupChatMessages
);

/**
 * @swagger
 * /api/v1/support/group-chat/messages:
 *   post:
 *     summary: Send a message to the Support Group Chat (broadcasts support:group:message:new to room support:group)
 *     tags: [Support Community]
 *     security:
 *       - bearerAuth: []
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
 *                 example: "أهلاً بالجميع، أتمنى لكم يوم مليان طاقة إيجابية!"
 *     responses:
 *       201:
 *         description: Group chat message sent successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/group-chat/messages',
  authenticate,
  validate(sendGroupChatMessageSchema),
  supportController.sendGroupChatMessage
);

/**
 * @swagger
 * /api/v1/support/group-chat/members:
 *   get:
 *     summary: List active members in the Support Group Chat (online members sorted first)
 *     tags: [Support Community]
 *     security:
 *       - bearerAuth: []
 *     parameters:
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
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search members by name or bio
 *     responses:
 *       200:
 *         description: Support group chat members retrieved successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 */
router.get(
  '/group-chat/members',
  authenticate,
  validate(listGroupChatMembersSchema),
  supportController.listGroupChatMembers
);

router.use('/', sessionsRoutes);

export default router;
