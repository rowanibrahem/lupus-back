import { Router } from 'express';
import { authenticate } from '../../../middlewares/auth.middleware.js';
import { validate } from '../../../middlewares/validate.middleware.js';
import * as sessionsController from './controller.js';
import {
  applyVolunteerSchema,
  audioIdParamSchema,
  createAudioSessionSchema,
  createGroupSessionSchema,
  listAudioSessionsSchema,
  listGroupSessionsSchema,
  sessionIdParamSchema,
  toggleLiveSchema,
} from './validation.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Support Sessions
 *   description: "Psychological Support — Volunteers, Group Therapy Sessions & Recorded Audio Sessions"
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     VolunteerRole:
 *       type: string
 *       enum: [therapist, audioCreator]
 *       example: therapist
 *     VolunteerProfileItem:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         userId:
 *           type: string
 *           format: uuid
 *         volunteerRole:
 *           $ref: '#/components/schemas/VolunteerRole'
 *         bio:
 *           type: string
 *           example: "أخصائي دعم نفسي بخبرة 5 سنوات في التعامل مع الأمراض المزمنة"
 *         phone:
 *           type: string
 *           example: "01012345678"
 *         email:
 *           type: string
 *           format: email
 *           example: "volunteer@lupuscare.com"
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     SessionCreator:
 *       type: object
 *       properties:
 *         userId:
 *           type: string
 *           format: uuid
 *         name:
 *           type: string
 *           example: "د. سارة أحمد"
 *         role:
 *           type: string
 *           example: "DOCTOR"
 *     GroupTherapySessionItem:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         title:
 *           type: string
 *           example: "جلسة التعامل مع القلق والتوتر"
 *         description:
 *           type: string
 *           example: "جلسة دعم جماعي لمناقشة طرق الاسترخاء والتكيف النفسي."
 *         hostName:
 *           type: string
 *           example: "د. سارة أحمد"
 *         scheduledAt:
 *           type: string
 *           format: date-time
 *           nullable: true
 *         scheduleLabel:
 *           type: string
 *           nullable: true
 *           example: "الخميس • 8:00 م"
 *         durationMinutes:
 *           type: integer
 *           example: 45
 *         capacity:
 *           type: integer
 *           nullable: true
 *           example: 25
 *         isFree:
 *           type: boolean
 *           example: true
 *         isVideo:
 *           type: boolean
 *           example: true
 *         isLive:
 *           type: boolean
 *           example: false
 *         participantsCount:
 *           type: integer
 *           example: 8
 *         isJoinedByMe:
 *           type: boolean
 *           example: true
 *         isFull:
 *           type: boolean
 *           example: false
 *         createdBy:
 *           $ref: '#/components/schemas/SessionCreator'
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     RecordedAudioSessionItem:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         title:
 *           type: string
 *           example: "تأمل مسائي للنوم الهادئ"
 *         description:
 *           type: string
 *           nullable: true
 *           example: "تمرين تنفس واسترخاء تدريجي قبل النوم"
 *         category:
 *           type: string
 *           nullable: true
 *           example: "استرخاء"
 *         durationMinutes:
 *           type: integer
 *           example: 10
 *         speakerName:
 *           type: string
 *           example: "نور محمد"
 *         audioUrl:
 *           type: string
 *           format: uri
 *           nullable: true
 *         createdBy:
 *           $ref: '#/components/schemas/SessionCreator'
 *         createdAt:
 *           type: string
 *           format: date-time
 */

// ============================================================================
// Volunteers
// ============================================================================

/**
 * @swagger
 * /api/v1/support/volunteers/me:
 *   get:
 *     summary: Get current user's volunteer status and profile
 *     tags: [Support Sessions]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Volunteer status retrieved successfully
 *       401:
 *         description: Unauthorized
 */
router.get('/volunteers/me', authenticate, sessionsController.getMyVolunteerStatus);

/**
 * @swagger
 * /api/v1/support/volunteers/apply:
 *   post:
 *     summary: Apply or update volunteer profile (therapist or audioCreator)
 *     tags: [Support Sessions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [volunteerRole, bio, phone, email]
 *             properties:
 *               volunteerRole:
 *                 $ref: '#/components/schemas/VolunteerRole'
 *               bio:
 *                 type: string
 *                 minLength: 5
 *                 example: "أخصائي دعم نفسي بخبرة في مساعدة مرضى الذئبة الحمراء"
 *               phone:
 *                 type: string
 *                 minLength: 6
 *                 example: "01012345678"
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "volunteer@lupuscare.com"
 *     responses:
 *       201:
 *         description: Volunteer application submitted successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/volunteers/apply',
  authenticate,
  validate(applyVolunteerSchema),
  sessionsController.applyVolunteer
);

// ============================================================================
// Group Therapy Sessions
// ============================================================================

/**
 * @swagger
 * /api/v1/support/sessions/group:
 *   get:
 *     summary: List group therapy sessions with optional filters
 *     tags: [Support Sessions]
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
 *         name: liveOnly
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *         description: Return only currently live sessions
 *       - in: query
 *         name: isFree
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *         description: Filter by free or paid sessions
 *       - in: query
 *         name: mine
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *         description: Return only sessions created by the current user
 *     responses:
 *       200:
 *         description: Group therapy sessions retrieved successfully
 *       401:
 *         description: Unauthorized
 */
router.get(
  '/sessions/group',
  authenticate,
  validate(listGroupSessionsSchema),
  sessionsController.listGroupSessions
);

/**
 * @swagger
 * /api/v1/support/sessions/group/{sessionId}:
 *   get:
 *     summary: Get group therapy session details
 *     tags: [Support Sessions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sessionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Group therapy session retrieved successfully
 *       400:
 *         description: Invalid UUID format
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Group therapy session not found
 */
router.get(
  '/sessions/group/:sessionId',
  authenticate,
  validate(sessionIdParamSchema),
  sessionsController.getGroupSessionById
);

/**
 * @swagger
 * /api/v1/support/sessions/group:
 *   post:
 *     summary: Create a group therapy session (DOCTOR or therapist volunteer only)
 *     tags: [Support Sessions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, description]
 *             properties:
 *               title:
 *                 type: string
 *                 example: "جلسة التعامل مع القلق والتوتر"
 *               description:
 *                 type: string
 *                 example: "جلسة دعم جماعي لمناقشة طرق الاسترخاء والتكيف النفسي."
 *               hostName:
 *                 type: string
 *                 example: "د. سارة أحمد"
 *               scheduledAt:
 *                 type: string
 *                 format: date-time
 *               scheduleLabel:
 *                 type: string
 *                 example: "الخميس • 8:00 م"
 *               durationMinutes:
 *                 type: integer
 *                 minimum: 10
 *                 maximum: 180
 *                 default: 45
 *               capacity:
 *                 type: integer
 *                 minimum: 2
 *                 maximum: 500
 *                 nullable: true
 *                 default: 25
 *               isFree:
 *                 type: boolean
 *                 default: true
 *               isVideo:
 *                 type: boolean
 *                 default: false
 *               isLive:
 *                 type: boolean
 *                 default: false
 *     responses:
 *       201:
 *         description: Group therapy session created successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Only doctors or therapist volunteers can create group therapy sessions
 */
router.post(
  '/sessions/group',
  authenticate,
  validate(createGroupSessionSchema),
  sessionsController.createGroupSession
);

/**
 * @swagger
 * /api/v1/support/sessions/group/{sessionId}/join:
 *   post:
 *     summary: Join a group therapy session (checks capacity)
 *     tags: [Support Sessions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sessionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Joined group therapy session successfully
 *       400:
 *         description: Session is full or invalid UUID
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Group therapy session not found
 */
router.post(
  '/sessions/group/:sessionId/join',
  authenticate,
  validate(sessionIdParamSchema),
  sessionsController.joinGroupSession
);

/**
 * @swagger
 * /api/v1/support/sessions/group/{sessionId}/join:
 *   delete:
 *     summary: Leave a group therapy session
 *     tags: [Support Sessions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sessionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Left group therapy session successfully
 *       400:
 *         description: Invalid UUID format
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Group therapy session not found
 */
router.delete(
  '/sessions/group/:sessionId/join',
  authenticate,
  validate(sessionIdParamSchema),
  sessionsController.leaveGroupSession
);

/**
 * @swagger
 * /api/v1/support/sessions/group/{sessionId}/live:
 *   patch:
 *     summary: Toggle live status of a group therapy session (creator only)
 *     tags: [Support Sessions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sessionId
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
 *             required: [isLive]
 *             properties:
 *               isLive:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       200:
 *         description: Live status updated successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Only the session creator can update live status
 *       404:
 *         description: Group therapy session not found
 */
router.patch(
  '/sessions/group/:sessionId/live',
  authenticate,
  validate(toggleLiveSchema),
  sessionsController.toggleGroupSessionLive
);

/**
 * @swagger
 * /api/v1/support/sessions/group/{sessionId}:
 *   delete:
 *     summary: Delete a group therapy session (creator only)
 *     tags: [Support Sessions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sessionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Group therapy session deleted successfully
 *       400:
 *         description: Invalid UUID format
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Only the session creator can delete this session
 *       404:
 *         description: Group therapy session not found
 */
router.delete(
  '/sessions/group/:sessionId',
  authenticate,
  validate(sessionIdParamSchema),
  sessionsController.deleteGroupSession
);

// ============================================================================
// Recorded Audio Sessions
// ============================================================================

/**
 * @swagger
 * /api/v1/support/sessions/audio:
 *   get:
 *     summary: List recorded audio sessions with optional category and search filters
 *     tags: [Support Sessions]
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
 *         name: category
 *         schema:
 *           type: string
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Recorded audio sessions retrieved successfully
 *       401:
 *         description: Unauthorized
 */
router.get(
  '/sessions/audio',
  authenticate,
  validate(listAudioSessionsSchema),
  sessionsController.listAudioSessions
);

/**
 * @swagger
 * /api/v1/support/sessions/audio:
 *   post:
 *     summary: Create a recorded audio session (DOCTOR or audioCreator volunteer only)
 *     tags: [Support Sessions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title]
 *             properties:
 *               title:
 *                 type: string
 *                 example: "تأمل مسائي للنوم الهادئ"
 *               description:
 *                 type: string
 *                 example: "تمرين تنفس واسترخاء تدريجي قبل النوم"
 *               category:
 *                 type: string
 *                 example: "استرخاء"
 *               durationMinutes:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 180
 *                 default: 10
 *               speakerName:
 *                 type: string
 *                 example: "نور محمد"
 *               audioUrl:
 *                 type: string
 *                 format: uri
 *                 example: "https://cdn.example.com/audio/relax-10m.mp3"
 *     responses:
 *       201:
 *         description: Recorded audio session created successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Only doctors or audio creator volunteers can create audio sessions
 */
router.post(
  '/sessions/audio',
  authenticate,
  validate(createAudioSessionSchema),
  sessionsController.createAudioSession
);

/**
 * @swagger
 * /api/v1/support/sessions/audio/{audioId}:
 *   delete:
 *     summary: Delete a recorded audio session (creator only)
 *     tags: [Support Sessions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: audioId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Recorded audio session deleted successfully
 *       400:
 *         description: Invalid UUID format
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Only the audio session creator can delete this session
 *       404:
 *         description: Recorded audio session not found
 */
router.delete(
  '/sessions/audio/:audioId',
  authenticate,
  validate(audioIdParamSchema),
  sessionsController.deleteAudioSession
);

export default router;
