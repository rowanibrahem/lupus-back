import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.middleware.js';
import { uploadMedicalTestFiles } from '../../middlewares/upload.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as medicalTestsController from './controller.js';
import {
  completeMedicalTestSchema,
  createOldTestSchema,
  createScheduledTestSchema,
  deleteMedicalTestFileSchema,
  deleteMedicalTestSchema,
  getMedicalTestByIdSchema,
  getPatientMedicalTestsSchema,
  listMedicalTestsSchema,
  rescheduleMedicalTestSchema,
  updateMedicalTestSchema,
  uploadMedicalTestFilesSchema,
} from './validation.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Medical Tests
 *   description: Patient Medical Tests (Old & Scheduled), File Uploads, Reminders & Caregiver/Doctor Access
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     MedicalTestTime:
 *       type: object
 *       required: [hour, minute]
 *       properties:
 *         hour:
 *           type: integer
 *           minimum: 0
 *           maximum: 23
 *           example: 9
 *         minute:
 *           type: integer
 *           minimum: 0
 *           maximum: 59
 *           example: 30
 *     MedicalTestFile:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         name:
 *           type: string
 *           example: "cbc-result.pdf"
 *         path:
 *           type: string
 *           example: "/uploads/medical-tests/patient-id/1733660000-uuid.pdf"
 *         extension:
 *           type: string
 *           enum: [pdf, jpg, jpeg, png, webp]
 *           example: "pdf"
 *         sizeBytes:
 *           type: integer
 *           example: 245120
 *         uploadedAt:
 *           type: string
 *           format: date-time
 *     MedicalTest:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         type:
 *           type: string
 *           enum: [oldTest, scheduledTest]
 *         testName:
 *           type: string
 *           example: "تحليل صورة دم كاملة (CBC)"
 *         doctorName:
 *           type: string
 *           nullable: true
 *           example: "د. أحمد محمود"
 *         date:
 *           type: string
 *           format: date
 *           example: "2026-12-08"
 *         time:
 *           allOf:
 *             - $ref: '#/components/schemas/MedicalTestTime'
 *           nullable: true
 *         recurrence:
 *           type: string
 *           nullable: true
 *           enum: ["مرة واحدة", "أسبوعياً", "شهرياً", "كل 3 شهور", "سنوياً"]
 *         location:
 *           type: string
 *           nullable: true
 *           example: "معمل المختبر - فرع المعادي"
 *         reminderBefore:
 *           type: string
 *           nullable: true
 *           enum: ["قبل الموعد بيوم", "قبل الموعد بساعة", "قبل الموعد بـ 30 دقيقة", "قبل الموعد بـ 15 دقيقة", "في نفس الموعد", "بدون تنبيه"]
 *         notes:
 *           type: string
 *           nullable: true
 *           example: "صيام 8 ساعات قبل التحليل"
 *         isCompleted:
 *           type: boolean
 *         createdAt:
 *           type: string
 *           format: date-time
 *         files:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/MedicalTestFile'
 *         hasResults:
 *           type: boolean
 *         isDueOrPast:
 *           type: boolean
 *         isDueAndPending:
 *           type: boolean
 *         statusLabel:
 *           type: string
 *           example: "قادم"
 *     ScheduledTestInput:
 *       type: object
 *       required: [testName, date, time]
 *       properties:
 *         testName:
 *           type: string
 *           example: "تحليل Anti-dsDNA"
 *         date:
 *           type: string
 *           format: date
 *           example: "2026-12-20"
 *         time:
 *           $ref: '#/components/schemas/MedicalTestTime'
 *         recurrence:
 *           type: string
 *           nullable: true
 *           enum: ["مرة واحدة", "أسبوعياً", "شهرياً", "كل 3 شهور", "سنوياً"]
 *           example: "كل 3 شهور"
 *         location:
 *           type: string
 *           nullable: true
 *           example: "معمل البرج"
 *         reminderBefore:
 *           type: string
 *           nullable: true
 *           enum: ["قبل الموعد بيوم", "قبل الموعد بساعة", "قبل الموعد بـ 30 دقيقة", "قبل الموعد بـ 15 دقيقة", "في نفس الموعد", "بدون تنبيه"]
 *           example: "قبل الموعد بيوم"
 *         notes:
 *           type: string
 *           nullable: true
 *           example: "إحضار التحاليل السابقة"
 */

/**
 * @swagger
 * /api/v1/medical-tests:
 *   get:
 *     summary: List patient's medical tests (sorted newest first) and upcoming reminders
 *     tags: [Medical Tests]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [oldTest, scheduledTest]
 *         description: Optional filter by test type
 *     responses:
 *       200:
 *         description: Medical tests and upcomingReminders retrieved successfully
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
  validate(listMedicalTestsSchema),
  medicalTestsController.listMedicalTests
);

/**
 * @swagger
 * /api/v1/medical-tests/old:
 *   post:
 *     summary: Add an old medical test with up to 5 optional result files (multipart/form-data)
 *     tags: [Medical Tests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [testName, date]
 *             properties:
 *               testName:
 *                 type: string
 *                 example: "تحليل وظائف كلى"
 *               date:
 *                 type: string
 *                 format: date
 *                 description: Must be today or earlier (YYYY-MM-DD)
 *                 example: "2026-11-25"
 *               doctorName:
 *                 type: string
 *                 example: "د. سارة علي"
 *               notes:
 *                 type: string
 *                 example: "النتائج طبيعية"
 *               files:
 *                 type: array
 *                 maxItems: 5
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Up to 5 files (pdf, jpg, jpeg, png, webp; max 5MB each)
 *     responses:
 *       201:
 *         description: Old medical test created successfully
 *       400:
 *         description: Validation failed or invalid/oversized file
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 */
router.post(
  '/old',
  authenticate,
  authorize('PATIENT'),
  uploadMedicalTestFiles,
  validate(createOldTestSchema),
  medicalTestsController.createOldTest
);

/**
 * @swagger
 * /api/v1/medical-tests/scheduled:
 *   post:
 *     summary: Schedule a new upcoming medical test
 *     tags: [Medical Tests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ScheduledTestInput'
 *     responses:
 *       201:
 *         description: Scheduled medical test created successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 */
router.post(
  '/scheduled',
  authenticate,
  authorize('PATIENT'),
  validate(createScheduledTestSchema),
  medicalTestsController.createScheduledTest
);

/**
 * @swagger
 * /api/v1/medical-tests/patient/{patientId}:
 *   get:
 *     summary: View a patient's medical tests and upcoming reminders (linked FAMILY or DOCTOR)
 *     tags: [Medical Tests]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: patientId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: PatientProfile ID
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [oldTest, scheduledTest]
 *         description: Optional filter by test type
 *     responses:
 *       200:
 *         description: Patient medical tests retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (role not allowed or FAMILY not linked to this patient)
 *       404:
 *         description: Patient not found
 */
router.get(
  '/patient/:patientId',
  authenticate,
  authorize('FAMILY', 'DOCTOR'),
  validate(getPatientMedicalTestsSchema),
  medicalTestsController.getPatientMedicalTests
);

/**
 * @swagger
 * /api/v1/medical-tests/{id}:
 *   get:
 *     summary: Get details and files of a specific medical test
 *     tags: [Medical Tests]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: MedicalTest ID
 *     responses:
 *       200:
 *         description: Medical test retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (not owner or not PATIENT)
 *       404:
 *         description: Medical test not found
 */
router.get(
  '/:id',
  authenticate,
  authorize('PATIENT'),
  validate(getMedicalTestByIdSchema),
  medicalTestsController.getMedicalTestById
);

/**
 * @swagger
 * /api/v1/medical-tests/{id}:
 *   patch:
 *     summary: Update notes or basic details of a medical test
 *     tags: [Medical Tests]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: MedicalTest ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               testName:
 *                 type: string
 *               doctorName:
 *                 type: string
 *                 nullable: true
 *               location:
 *                 type: string
 *                 nullable: true
 *               recurrence:
 *                 type: string
 *                 nullable: true
 *                 enum: ["مرة واحدة", "أسبوعياً", "شهرياً", "كل 3 شهور", "سنوياً"]
 *               reminderBefore:
 *                 type: string
 *                 nullable: true
 *                 enum: ["قبل الموعد بيوم", "قبل الموعد بساعة", "قبل الموعد بـ 30 دقيقة", "قبل الموعد بـ 15 دقيقة", "في نفس الموعد", "بدون تنبيه"]
 *               notes:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       200:
 *         description: Medical test updated successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Medical test not found
 */
router.patch(
  '/:id',
  authenticate,
  authorize('PATIENT'),
  validate(updateMedicalTestSchema),
  medicalTestsController.updateMedicalTest
);

/**
 * @swagger
 * /api/v1/medical-tests/{id}/reschedule:
 *   patch:
 *     summary: Reschedule a scheduled medical test (resets isCompleted to false)
 *     tags: [Medical Tests]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: MedicalTest ID (must be scheduledTest)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [date, time]
 *             properties:
 *               date:
 *                 type: string
 *                 format: date
 *                 example: "2026-12-25"
 *               time:
 *                 $ref: '#/components/schemas/MedicalTestTime'
 *               reminderBefore:
 *                 type: string
 *                 nullable: true
 *                 enum: ["قبل الموعد بيوم", "قبل الموعد بساعة", "قبل الموعد بـ 30 دقيقة", "قبل الموعد بـ 15 دقيقة", "في نفس الموعد", "بدون تنبيه"]
 *     responses:
 *       200:
 *         description: Medical test rescheduled successfully
 *       400:
 *         description: Validation failed or test is not a scheduledTest
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Medical test not found
 */
router.patch(
  '/:id/reschedule',
  authenticate,
  authorize('PATIENT'),
  validate(rescheduleMedicalTestSchema),
  medicalTestsController.rescheduleMedicalTest
);

/**
 * @swagger
 * /api/v1/medical-tests/{id}/complete:
 *   patch:
 *     summary: Mark a scheduled medical test as completed (isCompleted = true)
 *     tags: [Medical Tests]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: MedicalTest ID (must be scheduledTest)
 *     responses:
 *       200:
 *         description: Medical test marked as completed
 *       400:
 *         description: Test is not a scheduledTest
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Medical test not found
 */
router.patch(
  '/:id/complete',
  authenticate,
  authorize('PATIENT'),
  validate(completeMedicalTestSchema),
  medicalTestsController.completeMedicalTest
);

/**
 * @swagger
 * /api/v1/medical-tests/{id}/files:
 *   post:
 *     summary: Upload 1 to 5 result files to a medical test (auto-completes scheduledTest)
 *     tags: [Medical Tests]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: MedicalTest ID
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [files]
 *             properties:
 *               files:
 *                 type: array
 *                 minItems: 1
 *                 maxItems: 5
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: 1 to 5 files (pdf, jpg, jpeg, png, webp; max 5MB each)
 *     responses:
 *       201:
 *         description: Files uploaded successfully
 *       400:
 *         description: No files provided or invalid/oversized file
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Medical test not found
 */
router.post(
  '/:id/files',
  authenticate,
  authorize('PATIENT'),
  validate(uploadMedicalTestFilesSchema),
  uploadMedicalTestFiles,
  medicalTestsController.addMedicalTestFiles
);

/**
 * @swagger
 * /api/v1/medical-tests/{id}/files/{fileId}:
 *   delete:
 *     summary: Delete a single file from a medical test (removes from DB and storage)
 *     tags: [Medical Tests]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: MedicalTest ID
 *       - in: path
 *         name: fileId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: MedicalTestFile ID
 *     responses:
 *       200:
 *         description: Medical test file deleted successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Medical test or file not found
 */
router.delete(
  '/:id/files/:fileId',
  authenticate,
  authorize('PATIENT'),
  validate(deleteMedicalTestFileSchema),
  medicalTestsController.deleteMedicalTestFile
);

/**
 * @swagger
 * /api/v1/medical-tests/{id}:
 *   delete:
 *     summary: Delete a medical test and all its files from DB and storage
 *     tags: [Medical Tests]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: MedicalTest ID
 *     responses:
 *       200:
 *         description: Medical test deleted successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Medical test not found
 */
router.delete(
  '/:id',
  authenticate,
  authorize('PATIENT'),
  validate(deleteMedicalTestSchema),
  medicalTestsController.deleteMedicalTest
);

export default router;
