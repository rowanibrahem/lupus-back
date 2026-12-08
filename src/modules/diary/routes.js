import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as diaryController from './controller.js';
import {
  createDiaryEntrySchema,
  diaryEntryIdSchema,
  listDiaryEntriesSchema,
  updateDiaryEntrySchema,
} from './validation.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Diary
 *   description: Phase 4 — Private Patient Daily Diary, Mood Tracking, Tags & Hero Card Statistics (PATIENT only)
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     DiaryMood:
 *       type: string
 *       enum: [great, good, okay, sad, bad]
 *       example: good
 *     DiaryTag:
 *       type: string
 *       enum: [sleep, medication, pain, fatigue, family, work, exercise, food, gratitude]
 *       example: gratitude
 *     DiaryEntry:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *           example: "a1b2c3d4-1111-4222-8333-444455556666"
 *         dateTime:
 *           type: string
 *           format: date-time
 *           example: "2026-12-08T19:30:00.000Z"
 *         mood:
 *           $ref: '#/components/schemas/DiaryMood'
 *         title:
 *           type: string
 *           nullable: true
 *           example: "يوم هادئ ومريح"
 *         content:
 *           type: string
 *           example: "التزمت بكل الجرعات النهاردة وحسيت بنشاط أفضل بعد المشي."
 *         tags:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/DiaryTag'
 *           example: ["medication", "exercise", "gratitude"]
 *         isFavorite:
 *           type: boolean
 *           example: false
 *         wordCount:
 *           type: integer
 *           example: 10
 *         createdAt:
 *           type: string
 *           format: date-time
 *           example: "2026-12-08T19:35:00.000Z"
 *         updatedAt:
 *           type: string
 *           format: date-time
 *           example: "2026-12-08T19:35:00.000Z"
 *     DiaryEntryCreateInput:
 *       type: object
 *       required: [mood, content]
 *       properties:
 *         dateTime:
 *           type: string
 *           format: date-time
 *           description: ISO-8601 date-time (optional, defaults to now, cannot be in the future)
 *           example: "2026-12-08T19:30:00.000Z"
 *         mood:
 *           $ref: '#/components/schemas/DiaryMood'
 *         title:
 *           type: string
 *           nullable: true
 *           maxLength: 200
 *           example: "يوم هادئ ومريح"
 *         content:
 *           type: string
 *           minLength: 1
 *           maxLength: 10000
 *           example: "التزمت بكل الجرعات النهاردة وحسيت بنشاط أفضل بعد المشي."
 *         tags:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/DiaryTag'
 *           default: []
 *           example: ["medication", "exercise", "gratitude"]
 *         isFavorite:
 *           type: boolean
 *           default: false
 *           example: false
 *     DiaryEntryUpdateInput:
 *       type: object
 *       properties:
 *         dateTime:
 *           type: string
 *           format: date-time
 *           description: ISO-8601 date-time (cannot be in the future)
 *           example: "2026-12-08T19:30:00.000Z"
 *         mood:
 *           $ref: '#/components/schemas/DiaryMood'
 *         title:
 *           type: string
 *           nullable: true
 *           maxLength: 200
 *           example: "تحديث عنوان اليوم"
 *         content:
 *           type: string
 *           minLength: 1
 *           maxLength: 10000
 *           example: "النص المحدث للمذكرة اليومية."
 *         tags:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/DiaryTag'
 *           example: ["sleep", "gratitude"]
 *         isFavorite:
 *           type: boolean
 *           example: true
 *     DiaryStats:
 *       type: object
 *       properties:
 *         totalCount:
 *           type: integer
 *           example: 14
 *         favoritesCount:
 *           type: integer
 *           example: 3
 *         thisMonthCount:
 *           type: integer
 *           example: 6
 *         totalWords:
 *           type: integer
 *           example: 420
 *         hasEntryToday:
 *           type: boolean
 *           example: true
 *         streak:
 *           type: integer
 *           example: 4
 *         dominantMood:
 *           $ref: '#/components/schemas/DiaryMood'
 *           nullable: true
 *         weekAverageScore:
 *           type: number
 *           nullable: true
 *           example: 4.25
 *         lastSevenDays:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               date:
 *                 type: string
 *                 format: date
 *                 example: "2026-12-08"
 *               mood:
 *                 $ref: '#/components/schemas/DiaryMood'
 *                 nullable: true
 *         topTags:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               tag:
 *                 $ref: '#/components/schemas/DiaryTag'
 *               count:
 *                 type: integer
 *                 example: 5
 *     DiaryPagination:
 *       type: object
 *       properties:
 *         page:
 *           type: integer
 *           example: 1
 *         limit:
 *           type: integer
 *           example: 20
 *         total:
 *           type: integer
 *           example: 45
 *         totalPages:
 *           type: integer
 *           example: 3
 *         hasNextPage:
 *           type: boolean
 *           example: true
 */

/**
 * @swagger
 * /api/v1/diary:
 *   get:
 *     summary: List the authenticated patient's private diary entries (newest first)
 *     tags: [Diary]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: mood
 *         schema:
 *           $ref: '#/components/schemas/DiaryMood'
 *         description: Filter by mood
 *       - in: query
 *         name: tag
 *         schema:
 *           $ref: '#/components/schemas/DiaryTag'
 *         description: Filter entries containing this tag
 *       - in: query
 *         name: favoritesOnly
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *         description: When "true", returns only favorite entries
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Case-insensitive search in title and content
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date
 *         description: Start date filter (YYYY-MM-DD)
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date
 *         description: End date filter (YYYY-MM-DD)
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number (1-based, default 1)
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *         description: Number of entries per page (default 20, max 100)
 *     responses:
 *       200:
 *         description: Paginated diary entries retrieved successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 */
router.get(
  '/',
  authenticate,
  authorize('PATIENT'),
  validate(listDiaryEntriesSchema),
  diaryController.listDiaryEntries
);

/**
 * @swagger
 * /api/v1/diary/stats:
 *   get:
 *     summary: Get Hero Card diary statistics (counts, streak, dominant mood, 7-day trend, top tags)
 *     tags: [Diary]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Diary statistics retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 */
router.get('/stats', authenticate, authorize('PATIENT'), diaryController.getDiaryStats);

/**
 * @swagger
 * /api/v1/diary/{id}:
 *   get:
 *     summary: Get details of a single diary entry owned by the authenticated patient
 *     tags: [Diary]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Diary entry ID
 *     responses:
 *       200:
 *         description: Diary entry retrieved successfully
 *       400:
 *         description: Invalid UUID format
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 *       404:
 *         description: Diary entry not found
 */
router.get(
  '/:id',
  authenticate,
  authorize('PATIENT'),
  validate(diaryEntryIdSchema),
  diaryController.getDiaryEntryById
);

/**
 * @swagger
 * /api/v1/diary:
 *   post:
 *     summary: Create a new private diary entry
 *     tags: [Diary]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/DiaryEntryCreateInput'
 *     responses:
 *       201:
 *         description: Diary entry created successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 */
router.post(
  '/',
  authenticate,
  authorize('PATIENT'),
  validate(createDiaryEntrySchema),
  diaryController.createDiaryEntry
);

/**
 * @swagger
 * /api/v1/diary/{id}:
 *   patch:
 *     summary: Update an existing diary entry owned by the authenticated patient
 *     tags: [Diary]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Diary entry ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/DiaryEntryUpdateInput'
 *     responses:
 *       200:
 *         description: Diary entry updated successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 *       404:
 *         description: Diary entry not found
 */
router.patch(
  '/:id',
  authenticate,
  authorize('PATIENT'),
  validate(updateDiaryEntrySchema),
  diaryController.updateDiaryEntry
);

/**
 * @swagger
 * /api/v1/diary/{id}/favorite:
 *   patch:
 *     summary: Toggle isFavorite flag on a diary entry
 *     tags: [Diary]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Diary entry ID
 *     responses:
 *       200:
 *         description: Diary entry favorite status updated successfully
 *       400:
 *         description: Invalid UUID format
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 *       404:
 *         description: Diary entry not found
 */
router.patch(
  '/:id/favorite',
  authenticate,
  authorize('PATIENT'),
  validate(diaryEntryIdSchema),
  diaryController.toggleDiaryEntryFavorite
);

/**
 * @swagger
 * /api/v1/diary/{id}:
 *   delete:
 *     summary: Delete a diary entry owned by the authenticated patient
 *     tags: [Diary]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Diary entry ID
 *     responses:
 *       200:
 *         description: Diary entry deleted successfully
 *       400:
 *         description: Invalid UUID format
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 *       404:
 *         description: Diary entry not found
 */
router.delete(
  '/:id',
  authenticate,
  authorize('PATIENT'),
  validate(diaryEntryIdSchema),
  diaryController.deleteDiaryEntry
);

export default router;
