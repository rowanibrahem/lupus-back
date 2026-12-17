import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as labsController from './controller.js';
import {
  adminListBookingsSchema,
  adminUpdateBookingStatusSchema,
  bulkCreateLabTestsSchema,
  createLabBookingSchema,
  createLabReviewSchema,
  createLabSchema,
  createLabTestSchema,
  deleteLabTestSchema,
  getLabDetailsSchema,
  labIdParamSchema,
  listLabsSchema,
  patientCancelBookingSchema,
  patientListBookingsSchema,
  toggleLabReviewHelpfulSchema,
  updateLabSchema,
  updateLabTestSchema,
} from './validation.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Labs
 *   description: Medical Labs Directory, Test Offers, Bookings, Reviews & Admin Dashboard
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     LabSampleMethod:
 *       type: string
 *       enum: [branch, homeSample]
 *       example: branch
 *     LabBookingStatus:
 *       type: string
 *       enum: [pending, confirmed, sampleCollected, completed, cancelled]
 *       example: pending
 *     LabTestOffer:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         labId:
 *           type: string
 *           format: uuid
 *         nameAr:
 *           type: string
 *           example: "تحليل الأجسام المضادة للنواة (ANA)"
 *         nameEn:
 *           type: string
 *           example: "Antinuclear Antibody (ANA)"
 *         code:
 *           type: string
 *           example: "ANA"
 *         category:
 *           type: string
 *           example: "lupus"
 *         originalPriceEgp:
 *           type: number
 *           example: 450
 *         discountedPriceEgp:
 *           type: number
 *           example: 360
 *         resultEtaAr:
 *           type: string
 *           example: "خلال 24 ساعة"
 *         resultEtaEn:
 *           type: string
 *           example: "Within 24 hours"
 *         createdAt:
 *           type: string
 *           format: date-time
 *     LabSummary:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         nameAr:
 *           type: string
 *           example: "معامل المختبر"
 *         nameEn:
 *           type: string
 *           example: "Al Mokhtabar Labs"
 *         cityAr:
 *           type: string
 *           example: "القاهرة"
 *         cityEn:
 *           type: string
 *           example: "Cairo"
 *         addressAr:
 *           type: string
 *           example: "15 شارع التحرير، الدقي"
 *         addressEn:
 *           type: string
 *           example: "15 El Tahrir St, Dokki"
 *         workingHoursAr:
 *           type: string
 *           example: "يومياً 8 ص - 11 م"
 *         workingHoursEn:
 *           type: string
 *           example: "Daily 8 AM - 11 PM"
 *         phone:
 *           type: string
 *           example: "19014"
 *         isOpenNow:
 *           type: boolean
 *           example: true
 *         hasHomeSample:
 *           type: boolean
 *           example: true
 *         homeSampleFeeEgp:
 *           type: number
 *           example: 50
 *         isPartner:
 *           type: boolean
 *           example: true
 *         discountPercent:
 *           type: integer
 *           example: 20
 *         promoCode:
 *           type: string
 *           nullable: true
 *           example: "LUPUS20"
 *         latitude:
 *           type: number
 *           nullable: true
 *           example: 30.0385
 *         longitude:
 *           type: number
 *           nullable: true
 *           example: 31.2121
 *         distanceKm:
 *           type: number
 *           nullable: true
 *           example: 2.4
 *         averageRating:
 *           type: number
 *           example: 4.7
 *         reviewsCount:
 *           type: integer
 *           example: 12
 *         testsCount:
 *           type: integer
 *           example: 45
 *         matchingTests:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/LabTestOffer'
 *     LabReview:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         labId:
 *           type: string
 *           format: uuid
 *         patientId:
 *           type: string
 *           format: uuid
 *         reviewerName:
 *           type: string
 *           nullable: true
 *           example: "نور محمد"
 *         patientName:
 *           type: string
 *           nullable: true
 *           example: "نور محمد"
 *         rating:
 *           type: integer
 *           minimum: 1
 *           maximum: 5
 *           example: 5
 *         comment:
 *           type: string
 *           example: "سحب العينة كان سريع ونتيجة التحليل دقيقة."
 *         tags:
 *           type: array
 *           items:
 *             type: string
 *           example: ["دقة النتائج", "سرعة الخدمة"]
 *         helpfulCount:
 *           type: integer
 *           example: 3
 *         isMarkedHelpfulByMe:
 *           type: boolean
 *           example: false
 *         createdAt:
 *           type: string
 *           format: date-time
 *     LabBooking:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         labId:
 *           type: string
 *           format: uuid
 *         testId:
 *           type: string
 *           format: uuid
 *           nullable: true
 *         patientId:
 *           type: string
 *           format: uuid
 *         testNameAr:
 *           type: string
 *         testNameEn:
 *           type: string
 *         sampleMethod:
 *           $ref: '#/components/schemas/LabSampleMethod'
 *         bookingDate:
 *           type: string
 *           format: date
 *           example: "2026-12-20"
 *         timeSlot:
 *           type: string
 *           example: "10:00 ص"
 *         originalPriceEgp:
 *           type: number
 *           example: 450
 *         appliedDiscountPercent:
 *           type: integer
 *           example: 20
 *         homeSampleFeeEgp:
 *           type: number
 *           example: 50
 *         finalPriceEgp:
 *           type: number
 *           example: 410
 *         promoCode:
 *           type: string
 *           nullable: true
 *           example: "LUPUS20"
 *         address:
 *           type: string
 *           nullable: true
 *           example: "22 شارع جامعة الدول، المهندسين"
 *         status:
 *           $ref: '#/components/schemas/LabBookingStatus'
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 */

router.use(authenticate);

// ============================================================================
// A) Admin Dashboard Routes (ADMIN only)
// ============================================================================

/**
 * @swagger
 * /api/v1/labs/admin:
 *   post:
 *     summary: Create a new lab (Admin only)
 *     tags: [Labs]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nameAr, nameEn, cityAr, cityEn, addressAr, addressEn, workingHoursAr, workingHoursEn, phone]
 *             properties:
 *               nameAr: { type: string, example: "معامل المختبر" }
 *               nameEn: { type: string, example: "Al Mokhtabar Labs" }
 *               cityAr: { type: string, example: "القاهرة" }
 *               cityEn: { type: string, example: "Cairo" }
 *               addressAr: { type: string, example: "15 شارع التحرير، الدقي" }
 *               addressEn: { type: string, example: "15 El Tahrir St, Dokki" }
 *               workingHoursAr: { type: string, example: "يومياً 8 ص - 11 م" }
 *               workingHoursEn: { type: string, example: "Daily 8 AM - 11 PM" }
 *               phone: { type: string, example: "19014" }
 *               isOpenNow: { type: boolean, default: true }
 *               hasHomeSample: { type: boolean, default: false }
 *               homeSampleFeeEgp: { type: number, default: 0 }
 *               isPartner: { type: boolean, default: true }
 *               discountPercent: { type: integer, minimum: 0, maximum: 100, default: 0 }
 *               promoCode: { type: string, nullable: true, example: "LUPUS20" }
 *               latitude: { type: number, nullable: true, example: 30.0385 }
 *               longitude: { type: number, nullable: true, example: 31.2121 }
 *     responses:
 *       201:
 *         description: Lab created successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (ADMIN role required)
 */
router.post('/admin', authorize('ADMIN'), validate(createLabSchema), labsController.createLab);

/**
 * @swagger
 * /api/v1/labs/admin/bookings:
 *   get:
 *     summary: List all lab bookings across labs (Admin only)
 *     tags: [Labs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20 }
 *       - in: query
 *         name: labId
 *         schema: { type: string, format: uuid }
 *       - in: query
 *         name: status
 *         schema: { $ref: '#/components/schemas/LabBookingStatus' }
 *       - in: query
 *         name: date
 *         schema: { type: string, format: date, example: "2026-12-20" }
 *     responses:
 *       200:
 *         description: Lab bookings retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (ADMIN role required)
 */
router.get(
  '/admin/bookings',
  authorize('ADMIN'),
  validate(adminListBookingsSchema),
  labsController.adminListBookings
);

/**
 * @swagger
 * /api/v1/labs/admin/bookings/{bookingId}/status:
 *   patch:
 *     summary: Update lab booking status (Admin only)
 *     tags: [Labs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: bookingId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [confirmed, sampleCollected, completed, cancelled]
 *                 example: confirmed
 *     responses:
 *       200:
 *         description: Lab booking status updated successfully
 *       400:
 *         description: Validation error or booking already cancelled
 *       404:
 *         description: Lab booking not found
 */
router.patch(
  '/admin/bookings/:bookingId/status',
  authorize('ADMIN'),
  validate(adminUpdateBookingStatusSchema),
  labsController.adminUpdateBookingStatus
);

/**
 * @swagger
 * /api/v1/labs/admin/{labId}:
 *   patch:
 *     summary: Update lab details (Admin only)
 *     tags: [Labs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: labId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               nameAr: { type: string }
 *               nameEn: { type: string }
 *               cityAr: { type: string }
 *               cityEn: { type: string }
 *               addressAr: { type: string }
 *               addressEn: { type: string }
 *               workingHoursAr: { type: string }
 *               workingHoursEn: { type: string }
 *               phone: { type: string }
 *               isOpenNow: { type: boolean }
 *               hasHomeSample: { type: boolean }
 *               homeSampleFeeEgp: { type: number }
 *               isPartner: { type: boolean }
 *               discountPercent: { type: integer, minimum: 0, maximum: 100 }
 *               promoCode: { type: string, nullable: true }
 *               latitude: { type: number, nullable: true }
 *               longitude: { type: number, nullable: true }
 *     responses:
 *       200:
 *         description: Lab updated successfully
 *       404:
 *         description: Lab not found
 */
router.patch(
  '/admin/:labId',
  authorize('ADMIN'),
  validate(updateLabSchema),
  labsController.updateLab
);

/**
 * @swagger
 * /api/v1/labs/admin/{labId}:
 *   delete:
 *     summary: Delete a lab (Admin only)
 *     tags: [Labs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: labId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Lab deleted successfully
 *       404:
 *         description: Lab not found
 */
router.delete(
  '/admin/:labId',
  authorize('ADMIN'),
  validate(labIdParamSchema),
  labsController.deleteLab
);

/**
 * @swagger
 * /api/v1/labs/admin/{labId}/tests:
 *   post:
 *     summary: Add a single test offer to a lab (Admin only)
 *     tags: [Labs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: labId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nameAr, nameEn, code, originalPriceEgp, resultEtaAr, resultEtaEn]
 *             properties:
 *               nameAr: { type: string, example: "تحليل الأجسام المضادة للنواة (ANA)" }
 *               nameEn: { type: string, example: "Antinuclear Antibody (ANA)" }
 *               code: { type: string, example: "ANA" }
 *               category: { type: string, default: "general", example: "lupus" }
 *               originalPriceEgp: { type: number, example: 450 }
 *               resultEtaAr: { type: string, example: "خلال 24 ساعة" }
 *               resultEtaEn: { type: string, example: "Within 24 hours" }
 *     responses:
 *       201:
 *         description: Lab test offer created successfully
 *       404:
 *         description: Lab not found
 */
router.post(
  '/admin/:labId/tests',
  authorize('ADMIN'),
  validate(createLabTestSchema),
  labsController.createLabTest
);

/**
 * @swagger
 * /api/v1/labs/admin/{labId}/tests/bulk:
 *   post:
 *     summary: Bulk import up to 200 test offers for a lab (Admin only)
 *     tags: [Labs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: labId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [tests]
 *             properties:
 *               tests:
 *                 type: array
 *                 minItems: 1
 *                 maxItems: 200
 *                 items:
 *                   type: object
 *                   required: [nameAr, nameEn, code, originalPriceEgp, resultEtaAr, resultEtaEn]
 *                   properties:
 *                     nameAr: { type: string }
 *                     nameEn: { type: string }
 *                     code: { type: string }
 *                     category: { type: string, default: "general" }
 *                     originalPriceEgp: { type: number }
 *                     resultEtaAr: { type: string }
 *                     resultEtaEn: { type: string }
 *     responses:
 *       201:
 *         description: Lab test offers created successfully
 *       400:
 *         description: Validation error (e.g. > 200 items)
 *       404:
 *         description: Lab not found
 */
router.post(
  '/admin/:labId/tests/bulk',
  authorize('ADMIN'),
  validate(bulkCreateLabTestsSchema),
  labsController.bulkCreateLabTests
);

/**
 * @swagger
 * /api/v1/labs/admin/{labId}/tests/{testId}:
 *   patch:
 *     summary: Update a lab test offer or price (Admin only)
 *     tags: [Labs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: labId
 *         required: true
 *         schema: { type: string, format: uuid }
 *       - in: path
 *         name: testId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               nameAr: { type: string }
 *               nameEn: { type: string }
 *               code: { type: string }
 *               category: { type: string }
 *               originalPriceEgp: { type: number }
 *               resultEtaAr: { type: string }
 *               resultEtaEn: { type: string }
 *     responses:
 *       200:
 *         description: Lab test offer updated successfully
 *       404:
 *         description: Lab or test offer not found
 */
router.patch(
  '/admin/:labId/tests/:testId',
  authorize('ADMIN'),
  validate(updateLabTestSchema),
  labsController.updateLabTest
);

/**
 * @swagger
 * /api/v1/labs/admin/{labId}/tests/{testId}:
 *   delete:
 *     summary: Delete a lab test offer (Admin only)
 *     tags: [Labs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: labId
 *         required: true
 *         schema: { type: string, format: uuid }
 *       - in: path
 *         name: testId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Lab test offer deleted successfully
 *       404:
 *         description: Lab or test offer not found
 */
router.delete(
  '/admin/:labId/tests/:testId',
  authorize('ADMIN'),
  validate(deleteLabTestSchema),
  labsController.deleteLabTest
);

// ============================================================================
// B) Patient Self Bookings (Static routes BEFORE /:labId)
// ============================================================================

/**
 * @swagger
 * /api/v1/labs/bookings/me:
 *   get:
 *     summary: List current patient's lab bookings
 *     tags: [Labs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20 }
 *       - in: query
 *         name: status
 *         schema: { $ref: '#/components/schemas/LabBookingStatus' }
 *     responses:
 *       200:
 *         description: Patient lab bookings retrieved successfully
 *       403:
 *         description: Forbidden (PATIENT role required)
 */
router.get(
  '/bookings/me',
  authorize('PATIENT'),
  validate(patientListBookingsSchema),
  labsController.listPatientBookings
);

/**
 * @swagger
 * /api/v1/labs/bookings/{bookingId}/cancel:
 *   patch:
 *     summary: Cancel a patient's lab booking (pending or confirmed only)
 *     tags: [Labs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: bookingId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Lab booking cancelled successfully
 *       400:
 *         description: Booking cannot be cancelled in its current status
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Booking not found
 */
router.patch(
  '/bookings/:bookingId/cancel',
  authorize('PATIENT'),
  validate(patientCancelBookingSchema),
  labsController.cancelPatientBooking
);

// ============================================================================
// C) Directory, Details, Bookings & Reviews
// ============================================================================

/**
 * @swagger
 * /api/v1/labs:
 *   get:
 *     summary: Search and filter medical labs directory (including test names & codes)
 *     tags: [Labs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20 }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *         description: Searches lab nameAr/En, cityAr/En, addressAr/En, and offered test nameAr/En/code
 *       - in: query
 *         name: city
 *         schema: { type: string }
 *       - in: query
 *         name: partnerOnly
 *         schema: { type: string, enum: ["true", "false"] }
 *       - in: query
 *         name: homeSampleOnly
 *         schema: { type: string, enum: ["true", "false"] }
 *       - in: query
 *         name: openNow
 *         schema: { type: string, enum: ["true", "false"] }
 *       - in: query
 *         name: lat
 *         schema: { type: number, example: 30.0444 }
 *       - in: query
 *         name: lng
 *         schema: { type: number, example: 31.2357 }
 *       - in: query
 *         name: sort
 *         schema: { type: string, enum: [highestDiscount, topRated, newest, nearest] }
 *     responses:
 *       200:
 *         description: Labs retrieved successfully
 */
router.get('/', validate(listLabsSchema), labsController.listLabs);

/**
 * @swagger
 * /api/v1/labs/{labId}:
 *   get:
 *     summary: Get lab details, test offers (with discountedPriceEgp), rating breakdown & reviews
 *     tags: [Labs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: labId
 *         required: true
 *         schema: { type: string, format: uuid }
 *       - in: query
 *         name: testSearch
 *         schema: { type: string }
 *       - in: query
 *         name: category
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Lab details retrieved successfully
 *       404:
 *         description: Lab not found
 */
router.get('/:labId', validate(getLabDetailsSchema), labsController.getLabDetails);

/**
 * @swagger
 * /api/v1/labs/{labId}/bookings:
 *   post:
 *     summary: Book a lab test (Patient only, server calculates finalPriceEgp)
 *     tags: [Labs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: labId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [testId, sampleMethod, bookingDate, timeSlot]
 *             properties:
 *               testId: { type: string, format: uuid }
 *               sampleMethod: { $ref: '#/components/schemas/LabSampleMethod' }
 *               bookingDate: { type: string, format: date, example: "2026-12-20" }
 *               timeSlot: { type: string, example: "10:00 ص" }
 *               address: { type: string, nullable: true, example: "22 شارع جامعة الدول، المهندسين" }
 *     responses:
 *       201:
 *         description: Lab booking created successfully
 *       400:
 *         description: Validation error or home sample not supported/missing address
 *       404:
 *         description: Lab or test offer not found
 */
router.post(
  '/:labId/bookings',
  authorize('PATIENT'),
  validate(createLabBookingSchema),
  labsController.createLabBooking
);

/**
 * @swagger
 * /api/v1/labs/{labId}/reviews:
 *   post:
 *     summary: Submit a review for a lab (Patient only)
 *     tags: [Labs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: labId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [rating, comment]
 *             properties:
 *               rating: { type: integer, minimum: 1, maximum: 5, example: 5 }
 *               comment: { type: string, example: "خدمة ممتازة وسرعة في تسليم النتائج" }
 *               reviewerName: { type: string, maxLength: 100, nullable: true, example: "سارة أحمد" }
 *               tags:
 *                 type: array
 *                 items: { type: string }
 *                 example: ["دقة النتائج", "نظافة المكان"]
 *     responses:
 *       201:
 *         description: Lab review submitted successfully
 *       404:
 *         description: Lab not found
 */
router.post(
  '/:labId/reviews',
  authorize('PATIENT'),
  validate(createLabReviewSchema),
  labsController.createLabReview
);

/**
 * @swagger
 * /api/v1/labs/{labId}/reviews/{reviewId}/helpful:
 *   post:
 *     summary: Toggle helpful vote on a lab review
 *     tags: [Labs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: labId
 *         required: true
 *         schema: { type: string, format: uuid }
 *       - in: path
 *         name: reviewId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Lab review helpful vote toggled successfully
 *       404:
 *         description: Lab review not found
 */
router.post(
  '/:labId/reviews/:reviewId/helpful',
  validate(toggleLabReviewHelpfulSchema),
  labsController.toggleLabReviewHelpful
);

export default router;
