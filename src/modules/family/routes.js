import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as familyController from './controller.js';
import {
  createEncouragementSchema,
  listEncouragementsSchema,
  listTestsSchema,
  messageIdParamSchema,
  updateAlertsSchema,
} from './validation.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Family Portal
 *   description: "Phase 12 — Family / Caregiver Portal (Dashboard, Alert Settings & Real-Time Encouragement Messages)"
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     FamilyCaregiverSummary:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         name:
 *           type: string
 *           example: "أحمد محمود"
 *         kinship:
 *           type: string
 *           example: "أخ"
 *         notifyMissedDose:
 *           type: boolean
 *           example: true
 *         notifyUpcomingTest:
 *           type: boolean
 *           example: true
 *     FamilyLinkedPatient:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         userId:
 *           type: string
 *           format: uuid
 *         name:
 *           type: string
 *           example: "سارة محمود"
 *         lupusType:
 *           type: string
 *           nullable: true
 *           enum: [SLE, CUTANEOUS, DRUG_INDUCED, NEONATAL]
 *           example: SLE
 *         linkingCode:
 *           type: string
 *           example: "LUPUS-8492"
 *     FamilyTodaySummary:
 *       type: object
 *       properties:
 *         takenCount:
 *           type: integer
 *           example: 2
 *         overdueCount:
 *           type: integer
 *           example: 1
 *         missedCount:
 *           type: integer
 *           example: 0
 *         totalTodayDoses:
 *           type: integer
 *           example: 4
 *         adherencePercent:
 *           type: integer
 *           example: 50
 *         upcomingTestsCount:
 *           type: integer
 *           example: 2
 *         last30DaysFlareDays:
 *           type: integer
 *           example: 3
 *         unreadMessagesByPatientCount:
 *           type: integer
 *           example: 1
 *     FamilyEncouragementItem:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         text:
 *           type: string
 *           example: "ربنا يشفيكي ويعافيكي، ما تنسيش جرعة الصبح ❤️"
 *         isRead:
 *           type: boolean
 *           example: false
 *         sentAt:
 *           type: string
 *           format: date-time
 *     PatientReceivedEncouragementItem:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         text:
 *           type: string
 *           example: "ربنا يشفيكي ويعافيكي، ما تنسيش جرعة الصبح ❤️"
 *         isRead:
 *           type: boolean
 *           example: false
 *         sentAt:
 *           type: string
 *           format: date-time
 *         sender:
 *           type: object
 *           properties:
 *             name:
 *               type: string
 *               example: "أحمد محمود"
 *             kinship:
 *               type: string
 *               example: "أخ"
 *     FamilyAlertSettings:
 *       type: object
 *       properties:
 *         notifyMissedDose:
 *           type: boolean
 *           example: true
 *         notifyUpcomingTest:
 *           type: boolean
 *           example: false
 */

router.use(authenticate);

/**
 * @swagger
 * /api/v1/family/dashboard:
 *   get:
 *     summary: Get caregiver dashboard with linked patient doses, upcoming tests, flare days & recent encouragements
 *     tags: [Family Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Family dashboard retrieved successfully (supports both linked and unlinked states)
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (FAMILY role required)
 *       404:
 *         description: Family profile not found
 */
router.get('/dashboard', authorize('FAMILY'), familyController.getDashboard);

/**
 * @swagger
 * /api/v1/family/alerts:
 *   patch:
 *     summary: Update caregiver alert preferences (missed dose & upcoming test notifications)
 *     tags: [Family Portal]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               notifyMissedDose:
 *                 type: boolean
 *                 example: true
 *               notifyUpcomingTest:
 *                 type: boolean
 *                 example: false
 *     responses:
 *       200:
 *         description: Family alert settings updated successfully
 *       400:
 *         description: Validation failed (e.g. empty body)
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (FAMILY role required)
 *       404:
 *         description: Family profile not found
 */
router.patch(
  '/alerts',
  authorize('FAMILY'),
  validate(updateAlertsSchema),
  familyController.updateAlerts
);

/**
 * @swagger
 * /api/v1/family/encouragements:
 *   post:
 *     summary: Send an encouragement message to the linked patient (emits Socket.IO family:encouragement:new)
 *     tags: [Family Portal]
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
 *                 maxLength: 500
 *                 example: "فخور بيكي جداً، كملي التزامك بالدواء النهاردة!"
 *     responses:
 *       201:
 *         description: Encouragement message sent successfully
 *       400:
 *         description: Validation failed or caregiver is not linked to a patient
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (FAMILY role required)
 *       404:
 *         description: Family profile not found
 */
router.post(
  '/encouragements',
  authorize('FAMILY'),
  validate(createEncouragementSchema),
  familyController.createEncouragement
);

/**
 * @swagger
 * /api/v1/family/encouragements:
 *   get:
 *     summary: List sent encouragement messages history for the linked patient
 *     tags: [Family Portal]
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
 *     responses:
 *       200:
 *         description: Sent encouragement messages retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (FAMILY role required)
 *       404:
 *         description: Family profile not found
 */
router.get(
  '/encouragements',
  authorize('FAMILY'),
  validate(listEncouragementsSchema),
  familyController.listSentEncouragements
);

/**
 * @swagger
 * /api/v1/family/tests:
 *   get:
 *     summary: List all medical tests (upcoming and completed) for the linked patient with pagination
 *     tags: [Family Portal]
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
 *     responses:
 *       200:
 *         description: Patient medical tests retrieved successfully
 *       400:
 *         description: Invalid pagination query parameters
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (FAMILY role required)
 *       404:
 *         description: Family profile not found
 */
router.get(
  '/tests',
  authorize('FAMILY'),
  validate(listTestsSchema),
  familyController.listTests
);

/**
 * @swagger
 * /api/v1/family/encouragements/received:
 *   get:
 *     summary: List encouragement messages received by the current patient from linked family members
 *     tags: [Family Portal]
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
 *     responses:
 *       200:
 *         description: Received encouragement messages retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 *       404:
 *         description: Patient profile not found
 */
router.get(
  '/encouragements/received',
  authorize('PATIENT'),
  validate(listEncouragementsSchema),
  familyController.listReceivedEncouragements
);

/**
 * @swagger
 * /api/v1/family/encouragements/{messageId}/read:
 *   patch:
 *     summary: Mark a received encouragement message as read by the patient
 *     tags: [Family Portal]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: messageId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Encouragement message marked as read
 *       400:
 *         description: Invalid messageId UUID
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 *       404:
 *         description: Encouragement message not found
 */
router.patch(
  '/encouragements/:messageId/read',
  authorize('PATIENT'),
  validate(messageIdParamSchema),
  familyController.markEncouragementRead
);

export default router;
