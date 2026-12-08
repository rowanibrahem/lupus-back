import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as medicationsController from './controller.js';
import {
  adherenceQuerySchema,
  checkDoseSchema,
  createMedicationSchema,
  deleteMedicationSchema,
  doctorCreateMedicationSchema,
  getMedicationByIdSchema,
  getPatientMedicationsSchema,
  listMedicationsSchema,
  uncheckDoseSchema,
  updateMedicationSchema,
} from './validation.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Medications
 *   description: Phase 2 — Patient Medications, Multi-Phase Tapering, Dose Logs, Adherence & Caregiver/Doctor Access
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     DoseTime:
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
 *           example: 0
 *     MedicationPhaseInput:
 *       type: object
 *       required: [startDate, dosage, quantityCount, doseTimes]
 *       properties:
 *         startDate:
 *           type: string
 *           format: date
 *           example: "2026-12-01"
 *         endDate:
 *           type: string
 *           format: date
 *           nullable: true
 *           example: "2026-12-14"
 *         dosage:
 *           type: string
 *           example: "400 ملغ"
 *         quantityCount:
 *           type: number
 *           example: 1
 *         quantityUnit:
 *           type: string
 *           enum: ["قرص", "كبسولة", "مل", "حقنة"]
 *           default: "قرص"
 *         frequency:
 *           type: string
 *           enum: [daily, everyOtherDay, weekly, asNeeded]
 *           default: daily
 *         doseTimes:
 *           type: array
 *           minItems: 1
 *           items:
 *             $ref: '#/components/schemas/DoseTime'
 *         mealTiming:
 *           type: string
 *           enum: ["قبل الفطار", "بعد الفطار", "قبل الغداء", "بعد الغداء", "قبل العشاء", "بعد العشاء", "قبل النوم", "في أي وقت"]
 *           default: "قبل الفطار"
 *     MedicationInput:
 *       type: object
 *       required: [name, phases]
 *       properties:
 *         name:
 *           type: string
 *           example: "بلاكونيل"
 *         scientificName:
 *           type: string
 *           nullable: true
 *           example: "Hydroxychloroquine"
 *         reminderBeforeMinutes:
 *           type: integer
 *           enum: [10, 15, 30, 60]
 *           default: 15
 *         repeatReminderEveryMinutes:
 *           type: integer
 *           enum: [15, 30, 60]
 *           default: 15
 *         notes:
 *           type: string
 *           nullable: true
 *           example: "يؤخذ مع كوب ماء كامل بعد الأكل"
 *         phases:
 *           type: array
 *           minItems: 1
 *           items:
 *             $ref: '#/components/schemas/MedicationPhaseInput'
 */

/**
 * @swagger
 * /api/v1/medications:
 *   post:
 *     summary: Add a new medication (supports single or multi-phase tapering)
 *     tags: [Medications]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/MedicationInput'
 *     responses:
 *       201:
 *         description: Medication created successfully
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
  validate(createMedicationSchema),
  medicationsController.createMedication
);

/**
 * @swagger
 * /api/v1/medications:
 *   get:
 *     summary: Get all medications, dose logs, and scheduled doses for a date
 *     tags: [Medications]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           format: date
 *         description: Target date for dosesForDate (YYYY-MM-DD, defaults to today)
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date
 *         description: Optional start date filter for doseLogs (YYYY-MM-DD)
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date
 *         description: Optional end date filter for doseLogs (YYYY-MM-DD)
 *     responses:
 *       200:
 *         description: Medications, doseLogs, and dosesForDate retrieved successfully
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
  validate(listMedicationsSchema),
  medicationsController.listMedications
);

/**
 * @swagger
 * /api/v1/medications/adherence:
 *   get:
 *     summary: Get weekly (Saturday-Friday) or monthly adherence statistics
 *     tags: [Medications]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: range
 *         schema:
 *           type: string
 *           enum: [week, month]
 *           default: week
 *         description: Period range (week starts Saturday and ends Friday)
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           format: date
 *         description: Reference date inside the target week or month (YYYY-MM-DD, defaults to today)
 *     responses:
 *       200:
 *         description: Adherence statistics calculated successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 */
router.get(
  '/adherence',
  authenticate,
  authorize('PATIENT'),
  validate(adherenceQuerySchema),
  medicationsController.getAdherence
);

/**
 * @swagger
 * /api/v1/medications/patient/{patientId}:
 *   get:
 *     summary: View a patient's medications, adherence, and doses for a date (linked FAMILY or DOCTOR)
 *     tags: [Medications]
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
 *         name: date
 *         schema:
 *           type: string
 *           format: date
 *         description: Target date (YYYY-MM-DD, defaults to today)
 *       - in: query
 *         name: range
 *         schema:
 *           type: string
 *           enum: [week, month]
 *           default: week
 *         description: Adherence range (week or month)
 *     responses:
 *       200:
 *         description: Patient medications and adherence retrieved successfully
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
  validate(getPatientMedicationsSchema),
  medicationsController.getPatientMedications
);

/**
 * @swagger
 * /api/v1/medications/patient/{patientId}:
 *   post:
 *     summary: Prescribe a medication to a patient (DOCTOR only)
 *     tags: [Medications]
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
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/MedicationInput'
 *     responses:
 *       201:
 *         description: Medication prescribed successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (DOCTOR role required)
 *       404:
 *         description: Patient or doctor profile not found
 */
router.post(
  '/patient/:patientId',
  authenticate,
  authorize('DOCTOR'),
  validate(doctorCreateMedicationSchema),
  medicationsController.doctorCreateMedication
);

/**
 * @swagger
 * /api/v1/medications/{id}:
 *   get:
 *     summary: Get full medication details, treatment progress, adherence, monthly calendar, and selected day doses
 *     tags: [Medications]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Medication ID
 *       - in: query
 *         name: month
 *         schema:
 *           type: string
 *           example: "2026-12"
 *         description: Calendar month in YYYY-MM format (defaults to current month)
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           format: date
 *         description: Selected date for selectedDayDoses (YYYY-MM-DD, defaults to today)
 *     responses:
 *       200:
 *         description: Medication details retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (not owner or not PATIENT)
 *       404:
 *         description: Medication not found
 */
router.get(
  '/:id',
  authenticate,
  authorize('PATIENT'),
  validate(getMedicationByIdSchema),
  medicationsController.getMedicationById
);

/**
 * @swagger
 * /api/v1/medications/{id}:
 *   patch:
 *     summary: Update a medication (replaces phases inside a transaction if phases are provided)
 *     tags: [Medications]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Medication ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               scientificName:
 *                 type: string
 *                 nullable: true
 *               reminderBeforeMinutes:
 *                 type: integer
 *                 enum: [10, 15, 30, 60]
 *               repeatReminderEveryMinutes:
 *                 type: integer
 *                 enum: [15, 30, 60]
 *               notes:
 *                 type: string
 *                 nullable: true
 *               phases:
 *                 type: array
 *                 minItems: 1
 *                 items:
 *                   $ref: '#/components/schemas/MedicationPhaseInput'
 *     responses:
 *       200:
 *         description: Medication updated successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Medication not found
 */
router.patch(
  '/:id',
  authenticate,
  authorize('PATIENT'),
  validate(updateMedicationSchema),
  medicationsController.updateMedication
);

/**
 * @swagger
 * /api/v1/medications/{id}:
 *   delete:
 *     summary: Delete a medication along with its phases and dose logs
 *     tags: [Medications]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Medication ID
 *     responses:
 *       200:
 *         description: Medication deleted successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Medication not found
 */
router.delete(
  '/:id',
  authenticate,
  authorize('PATIENT'),
  validate(deleteMedicationSchema),
  medicationsController.deleteMedication
);

/**
 * @swagger
 * /api/v1/medications/{id}/doses/check:
 *   post:
 *     summary: Mark a scheduled dose as taken (idempotent upsert)
 *     tags: [Medications]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Medication ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [date, timeIndex]
 *             properties:
 *               date:
 *                 type: string
 *                 format: date
 *                 example: "2026-12-08"
 *               timeIndex:
 *                 type: integer
 *                 minimum: 0
 *                 example: 0
 *     responses:
 *       200:
 *         description: Dose marked as taken
 *       400:
 *         description: Validation failed or dose not scheduled for that date/timeIndex
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Medication not found
 */
router.post(
  '/:id/doses/check',
  authenticate,
  authorize('PATIENT'),
  validate(checkDoseSchema),
  medicationsController.checkDose
);

/**
 * @swagger
 * /api/v1/medications/{id}/doses/check:
 *   delete:
 *     summary: Uncheck (remove) a taken dose log (accepts date & timeIndex via query or body)
 *     tags: [Medications]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Medication ID
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           format: date
 *         description: Dose date (YYYY-MM-DD) — can also be sent in JSON body
 *       - in: query
 *         name: timeIndex
 *         schema:
 *           type: integer
 *           minimum: 0
 *         description: Index of dose time in phase.doseTimes — can also be sent in JSON body
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               date:
 *                 type: string
 *                 format: date
 *                 example: "2026-12-08"
 *               timeIndex:
 *                 type: integer
 *                 minimum: 0
 *                 example: 0
 *     responses:
 *       200:
 *         description: Dose log removed successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Medication not found
 */
router.delete(
  '/:id/doses/check',
  authenticate,
  authorize('PATIENT'),
  validate(uncheckDoseSchema),
  medicationsController.uncheckDose
);

export default router;
