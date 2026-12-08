import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as symptomsController from './controller.js';
import {
  createSymptomLogSchema,
  listSymptomLogsSchema,
  patientSymptomReportSchema,
  symptomCalendarSchema,
  symptomLogIdSchema,
  symptomReportSchema,
  updateSymptomLogSchema,
} from './validation.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Symptoms
 *   description: Patient Symptom Tracker, Flare Monitoring, Calendar Charts & Doctor Reports
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     SymptomType:
 *       type: string
 *       enum:
 *         - skinRash
 *         - fever
 *         - headache
 *         - shortnessOfBreath
 *         - fatigue
 *         - jointPain
 *         - swelling
 *         - raynauds
 *         - generalMalaise
 *         - moodAnxiety
 *         - mouthUlcers
 *         - hairLoss
 *         - sunSensitivity
 *         - chestPain
 *       example: jointPain
 *     SymptomTrigger:
 *       type: string
 *       enum:
 *         - sunExposure
 *         - stress
 *         - poorSleep
 *         - physicalExertion
 *         - weatherChange
 *         - missedMedication
 *       example: stress
 *     SymptomMedicationAdherence:
 *       type: string
 *       enum: [yes, partial, no]
 *       example: yes
 *     SymptomLog:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *           example: "f1e2d3c4-1111-4222-8333-444455556666"
 *         dateTime:
 *           type: string
 *           format: date-time
 *           example: "2026-12-08T18:00:00.000Z"
 *         severity:
 *           type: integer
 *           minimum: 1
 *           maximum: 5
 *           example: 4
 *         isFlare:
 *           type: boolean
 *           description: Computed flag — true when severity >= 4
 *           example: true
 *         symptoms:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/SymptomType'
 *           example: ["jointPain", "fatigue"]
 *         customSymptoms:
 *           type: array
 *           items:
 *             type: string
 *           example: ["ألم أسفل الظهر"]
 *         triggers:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/SymptomTrigger'
 *           example: ["stress", "poorSleep"]
 *         medicationAdherence:
 *           $ref: '#/components/schemas/SymptomMedicationAdherence'
 *         notes:
 *           type: string
 *           nullable: true
 *           example: "الألم زاد بعد قلة النوم."
 *         createdAt:
 *           type: string
 *           format: date-time
 *           example: "2026-12-08T18:05:00.000Z"
 *         updatedAt:
 *           type: string
 *           format: date-time
 *           example: "2026-12-08T18:05:00.000Z"
 *     SymptomLogCreateInput:
 *       type: object
 *       required: [severity]
 *       properties:
 *         dateTime:
 *           type: string
 *           format: date-time
 *           description: ISO-8601 date-time (optional, defaults to now, cannot be in the future)
 *           example: "2026-12-08T18:00:00.000Z"
 *         severity:
 *           type: integer
 *           minimum: 1
 *           maximum: 5
 *           description: Severity scale 1..5 (if > 1, at least one symptom or customSymptom is required)
 *           example: 4
 *         symptoms:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/SymptomType'
 *           default: []
 *           example: ["jointPain", "fatigue"]
 *         customSymptoms:
 *           type: array
 *           items:
 *             type: string
 *           default: []
 *           example: ["ألم أسفل الظهر"]
 *         triggers:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/SymptomTrigger'
 *           default: []
 *           example: ["stress", "poorSleep"]
 *         medicationAdherence:
 *           $ref: '#/components/schemas/SymptomMedicationAdherence'
 *           default: yes
 *         notes:
 *           type: string
 *           nullable: true
 *           maxLength: 2000
 *           example: "الألم زاد بعد قلة النوم."
 *     SymptomLogUpdateInput:
 *       type: object
 *       properties:
 *         dateTime:
 *           type: string
 *           format: date-time
 *           description: ISO-8601 date-time (cannot be in the future)
 *         severity:
 *           type: integer
 *           minimum: 1
 *           maximum: 5
 *         symptoms:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/SymptomType'
 *         customSymptoms:
 *           type: array
 *           items:
 *             type: string
 *         triggers:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/SymptomTrigger'
 *         medicationAdherence:
 *           $ref: '#/components/schemas/SymptomMedicationAdherence'
 *         notes:
 *           type: string
 *           nullable: true
 *           maxLength: 2000
 *     SymptomPeriodSummary:
 *       type: object
 *       properties:
 *         periodDays:
 *           type: integer
 *           enum: [7, 30, 90]
 *           example: 30
 *         from:
 *           type: string
 *           format: date
 *           example: "2026-11-09"
 *         to:
 *           type: string
 *           format: date
 *           example: "2026-12-08"
 *         totalLogs:
 *           type: integer
 *           example: 12
 *         averageSeverity:
 *           type: number
 *           example: 2.8
 *         flareDaysCount:
 *           type: integer
 *           example: 3
 *         adherencePercentage:
 *           type: integer
 *           example: 88
 *         trend:
 *           type: string
 *           enum: [improving, stable, worsening, notEnoughData]
 *           example: improving
 *         topSymptoms:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 example: jointPain
 *               isCustom:
 *                 type: boolean
 *                 example: false
 *               count:
 *                 type: integer
 *                 example: 7
 *         topTriggers:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               trigger:
 *                 $ref: '#/components/schemas/SymptomTrigger'
 *               count:
 *                 type: integer
 *                 example: 5
 *         logs:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/SymptomLog'
 */

/**
 * @swagger
 * /api/v1/symptoms:
 *   get:
 *     summary: List the authenticated patient's symptom logs (newest first)
 *     tags: [Symptoms]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           format: date
 *         description: Specific day filter (YYYY-MM-DD)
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
 *         description: End date filter (YYYY-MM-DD, must be >= from)
 *       - in: query
 *         name: minSeverity
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 5
 *         description: Minimum severity level (1..5)
 *       - in: query
 *         name: flareOnly
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *         description: When "true", returns only flare logs (severity >= 4)
 *       - in: query
 *         name: symptom
 *         schema:
 *           $ref: '#/components/schemas/SymptomType'
 *         description: Filter logs containing this built-in symptom
 *       - in: query
 *         name: trigger
 *         schema:
 *           $ref: '#/components/schemas/SymptomTrigger'
 *         description: Filter logs containing this trigger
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
 *         description: Number of logs per page (default 20, max 100)
 *     responses:
 *       200:
 *         description: Paginated symptom logs retrieved successfully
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
  validate(listSymptomLogsSchema),
  symptomsController.listSymptomLogs
);

/**
 * @swagger
 * /api/v1/symptoms/calendar:
 *   get:
 *     summary: Get monthly calendar breakdown, current week (Sat-Fri) chart, and 30-day 5-day buckets
 *     tags: [Symptoms]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: month
 *         schema:
 *           type: string
 *           pattern: '^\d{4}-\d{2}$'
 *           example: "2026-12"
 *         description: Target month in YYYY-MM format (defaults to current month)
 *     responses:
 *       200:
 *         description: Symptom calendar retrieved successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 */
router.get(
  '/calendar',
  authenticate,
  authorize('PATIENT'),
  validate(symptomCalendarSchema),
  symptomsController.getSymptomCalendar
);

/**
 * @swagger
 * /api/v1/symptoms/report:
 *   get:
 *     summary: Generate the authenticated patient's Doctor Report summary for 7, 30, or 90 days
 *     tags: [Symptoms]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: days
 *         schema:
 *           type: integer
 *           enum: [7, 30, 90]
 *           default: 30
 *         description: Report window in days (7, 30, or 90)
 *     responses:
 *       200:
 *         description: Symptom report retrieved successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 */
router.get(
  '/report',
  authenticate,
  authorize('PATIENT'),
  validate(symptomReportSchema),
  symptomsController.getSymptomReport
);

/**
 * @swagger
 * /api/v1/symptoms/patient/{patientId}/report:
 *   get:
 *     summary: Get a patient's Doctor Report (DOCTOR or linked FAMILY caregiver only)
 *     tags: [Symptoms]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: patientId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Patient profile ID
 *       - in: query
 *         name: days
 *         schema:
 *           type: integer
 *           enum: [7, 30, 90]
 *           default: 30
 *         description: Report window in days (7, 30, or 90)
 *     responses:
 *       200:
 *         description: Patient symptom report retrieved successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (DOCTOR or linked FAMILY required)
 *       404:
 *         description: Patient not found
 */
router.get(
  '/patient/:patientId/report',
  authenticate,
  authorize('DOCTOR', 'FAMILY'),
  validate(patientSymptomReportSchema),
  symptomsController.getPatientSymptomReport
);

/**
 * @swagger
 * /api/v1/symptoms/{id}:
 *   get:
 *     summary: Get details of a single symptom log owned by the authenticated patient
 *     tags: [Symptoms]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Symptom log ID
 *     responses:
 *       200:
 *         description: Symptom log retrieved successfully
 *       400:
 *         description: Invalid UUID format
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 *       404:
 *         description: Symptom log not found
 */
router.get(
  '/:id',
  authenticate,
  authorize('PATIENT'),
  validate(symptomLogIdSchema),
  symptomsController.getSymptomLogById
);

/**
 * @swagger
 * /api/v1/symptoms:
 *   post:
 *     summary: Create a new symptom log
 *     tags: [Symptoms]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/SymptomLogCreateInput'
 *     responses:
 *       201:
 *         description: Symptom log created successfully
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
  validate(createSymptomLogSchema),
  symptomsController.createSymptomLog
);

/**
 * @swagger
 * /api/v1/symptoms/{id}:
 *   patch:
 *     summary: Update an existing symptom log owned by the authenticated patient
 *     tags: [Symptoms]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Symptom log ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/SymptomLogUpdateInput'
 *     responses:
 *       200:
 *         description: Symptom log updated successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 *       404:
 *         description: Symptom log not found
 */
router.patch(
  '/:id',
  authenticate,
  authorize('PATIENT'),
  validate(updateSymptomLogSchema),
  symptomsController.updateSymptomLog
);

/**
 * @swagger
 * /api/v1/symptoms/{id}:
 *   delete:
 *     summary: Delete a symptom log owned by the authenticated patient
 *     tags: [Symptoms]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Symptom log ID
 *     responses:
 *       200:
 *         description: Symptom log deleted successfully
 *       400:
 *         description: Invalid UUID format
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 *       404:
 *         description: Symptom log not found
 */
router.delete(
  '/:id',
  authenticate,
  authorize('PATIENT'),
  validate(symptomLogIdSchema),
  symptomsController.deleteSymptomLog
);

export default router;
