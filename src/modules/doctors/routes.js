import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as doctorsController from './controller.js';
import {
  createBookingSchema,
  createInquirySchema,
  createReviewSchema,
  doctorIdParamSchema,
  listDoctorChatMessagesSchema,
  listDoctorsSchema,
  patientCancelBookingSchema,
  patientListBookingsSchema,
  patientListInquiriesSchema,
  portalListBookingsSchema,
  portalListInquiriesSchema,
  portalListReviewsSchema,
  portalPatientProfileSchema,
  portalReplyInquirySchema,
  portalUpdateBookingStatusSchema,
  sendDoctorChatMessageSchema,
  toggleReviewHelpfulSchema,
  updateAvailabilitySchema,
  updatePricingScheduleSchema,
} from './validation.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Doctors
 *   description: Doctors Directory, Bookings, Reviews, Inquiries & Doctor Portal
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     ConsultationMode:
 *       type: string
 *       enum: [clinic, onlineVideo, onlineChat, freeConsultation]
 *       example: clinic
 *     BookingStatus:
 *       type: string
 *       enum: [pending, confirmed, completed, rejected, cancelled]
 *       example: pending
 *     DoctorPricingSchedule:
 *       type: object
 *       properties:
 *         clinicPrice:
 *           type: integer
 *           nullable: true
 *           example: 400
 *         onlineVideoPrice:
 *           type: integer
 *           nullable: true
 *           example: 300
 *         onlineChatPrice:
 *           type: integer
 *           nullable: true
 *           example: 200
 *         fees:
 *           type: integer
 *           nullable: true
 *           example: 400
 *         offersFreeConsultation:
 *           type: boolean
 *           example: true
 *         weeklyFreeLimit:
 *           type: integer
 *           example: 5
 *         weeklyFreeUsed:
 *           type: integer
 *           description: Dynamically counted freeConsultation bookings in current Sat-Fri week (excluding rejected/cancelled)
 *           example: 2
 *         remainingFreeThisWeek:
 *           type: integer
 *           example: 3
 *         workDays:
 *           type: array
 *           items:
 *             type: string
 *           example: ["السبت", "الاثنين", "الأربعاء"]
 *         workingHours:
 *           type: string
 *           nullable: true
 *           example: "4:00 م - 9:00 م"
 *         availableSlots:
 *           type: array
 *           items:
 *             type: string
 *           example: ["4:30 م", "5:30 م", "6:30 م"]
 *         supportsOnline:
 *           type: boolean
 *           example: true
 *         waitingTime:
 *           type: string
 *           nullable: true
 *           example: "20 دقيقة"
 *     DoctorSummary:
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
 *           example: "د. سارة أحمد"
 *         city:
 *           type: string
 *           nullable: true
 *           example: "القاهرة"
 *         specialization:
 *           type: string
 *           example: "روماتيزم ومناعة"
 *         academicDegree:
 *           type: string
 *           example: "استشاري"
 *         experienceYears:
 *           type: string
 *           nullable: true
 *           example: "12 سنة"
 *         workPlace:
 *           type: string
 *           nullable: true
 *           example: "عيادة النيل التخصصية - المهندسين"
 *         bio:
 *           type: string
 *           nullable: true
 *         isAvailable:
 *           type: boolean
 *           example: true
 *         supportsOnline:
 *           type: boolean
 *           example: true
 *         isVerifiedLupusSpecialist:
 *           type: boolean
 *           example: true
 *         waitingTime:
 *           type: string
 *           example: "20 دقيقة"
 *         averageRating:
 *           type: number
 *           example: 4.8
 *         reviewsCount:
 *           type: integer
 *           example: 24
 *         remainingFreeThisWeek:
 *           type: integer
 *           example: 3
 *         availableSlots:
 *           type: array
 *           items:
 *             type: string
 *         pricingSchedule:
 *           $ref: '#/components/schemas/DoctorPricingSchedule'
 *     DoctorBooking:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         doctorId:
 *           type: string
 *           format: uuid
 *         patientId:
 *           type: string
 *           format: uuid
 *         mode:
 *           $ref: '#/components/schemas/ConsultationMode'
 *         appointmentDate:
 *           type: string
 *           format: date
 *           example: "2026-12-20"
 *         timeSlot:
 *           type: string
 *           example: "6:30 م"
 *         priceEgp:
 *           type: integer
 *           example: 400
 *         patientNote:
 *           type: string
 *           nullable: true
 *           example: "ألم في المفاصل منذ أسبوع"
 *         status:
 *           $ref: '#/components/schemas/BookingStatus'
 *         isToday:
 *           type: boolean
 *           example: false
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     DoctorReview:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         doctorId:
 *           type: string
 *           format: uuid
 *         patientId:
 *           type: string
 *           format: uuid
 *         rating:
 *           type: integer
 *           minimum: 1
 *           maximum: 5
 *           example: 5
 *         comment:
 *           type: string
 *           example: "دكتورة ممتازة ومستمعة جيدة جداً."
 *         tags:
 *           type: array
 *           items:
 *             type: string
 *           example: ["حسن الاستماع", "دقة التشخيص"]
 *         helpfulCount:
 *           type: integer
 *           example: 4
 *         isMarkedHelpfulByMe:
 *           type: boolean
 *           example: true
 *         createdAt:
 *           type: string
 *           format: date-time
 *     DoctorInquiry:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         doctorId:
 *           type: string
 *           format: uuid
 *         patientId:
 *           type: string
 *           format: uuid
 *         question:
 *           type: string
 *           example: "هل يمكن أخذ فيتامين د مع البلاكونيل؟"
 *         doctorReply:
 *           type: string
 *           nullable: true
 *           example: "نعم يمكن ذلك مع الالتزام بالجرعة المحددة."
 *         suggestedBooking:
 *           type: boolean
 *           example: false
 *         isAnswered:
 *           type: boolean
 *           example: true
 *         repliedAt:
 *           type: string
 *           format: date-time
 *           nullable: true
 *         createdAt:
 *           type: string
 *           format: date-time
 */

// ============================================================================
// A) Doctor Portal Routes (DOCTOR role) — registered BEFORE /:doctorId
// ============================================================================

/**
 * @swagger
 * /api/v1/doctors/portal/dashboard:
 *   get:
 *     summary: Get the authenticated doctor's portal dashboard overview
 *     tags: [Doctors]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Doctor portal dashboard retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (DOCTOR role required)
 */
router.get(
  '/portal/dashboard',
  authenticate,
  authorize('DOCTOR'),
  doctorsController.getPortalDashboard
);

/**
 * @swagger
 * /api/v1/doctors/portal/availability:
 *   patch:
 *     summary: Toggle the authenticated doctor's availability status
 *     tags: [Doctors]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [isAvailable]
 *             properties:
 *               isAvailable:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       200:
 *         description: Doctor availability updated successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (DOCTOR role required)
 */
router.patch(
  '/portal/availability',
  authenticate,
  authorize('DOCTOR'),
  validate(updateAvailabilitySchema),
  doctorsController.updatePortalAvailability
);

/**
 * @swagger
 * /api/v1/doctors/portal/pricing-schedule:
 *   patch:
 *     summary: Update the authenticated doctor's pricing, free consultation quota, and schedule
 *     tags: [Doctors]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               clinicPrice:
 *                 type: integer
 *                 nullable: true
 *                 example: 450
 *               onlineVideoPrice:
 *                 type: integer
 *                 nullable: true
 *                 example: 300
 *               onlineChatPrice:
 *                 type: integer
 *                 nullable: true
 *                 example: 200
 *               offersFreeConsultation:
 *                 type: boolean
 *                 example: true
 *               weeklyFreeLimit:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 20
 *                 example: 5
 *               workDays:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["السبت", "الاثنين", "الأربعاء"]
 *               workingHours:
 *                 type: string
 *                 nullable: true
 *                 example: "4:00 م - 9:00 م"
 *               availableSlots:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["4:30 م", "5:30 م", "6:30 م"]
 *               supportsOnline:
 *                 type: boolean
 *                 example: true
 *               waitingTime:
 *                 type: string
 *                 nullable: true
 *                 example: "15 دقيقة"
 *     responses:
 *       200:
 *         description: Doctor pricing and schedule updated successfully
 *       400:
 *         description: Validation failed or empty body
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (DOCTOR role required)
 */
router.patch(
  '/portal/pricing-schedule',
  authenticate,
  authorize('DOCTOR'),
  validate(updatePricingScheduleSchema),
  doctorsController.updatePortalPricingSchedule
);

/**
 * @swagger
 * /api/v1/doctors/portal/bookings:
 *   get:
 *     summary: List bookings for the authenticated doctor
 *     tags: [Doctors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           $ref: '#/components/schemas/BookingStatus'
 *       - in: query
 *         name: todayOnly
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           format: date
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
 *         description: Doctor bookings retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (DOCTOR role required)
 */
router.get(
  '/portal/bookings',
  authenticate,
  authorize('DOCTOR'),
  validate(portalListBookingsSchema),
  doctorsController.listPortalBookings
);

/**
 * @swagger
 * /api/v1/doctors/portal/bookings/{bookingId}/status:
 *   patch:
 *     summary: Update booking status (confirmed, completed, or rejected)
 *     tags: [Doctors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: bookingId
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
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [confirmed, completed, rejected]
 *                 example: confirmed
 *     responses:
 *       200:
 *         description: Booking status updated successfully
 *       400:
 *         description: Validation failed or booking is cancelled
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (DOCTOR role required)
 *       404:
 *         description: Booking not found
 */
router.patch(
  '/portal/bookings/:bookingId/status',
  authenticate,
  authorize('DOCTOR'),
  validate(portalUpdateBookingStatusSchema),
  doctorsController.updatePortalBookingStatus
);

/**
 * @swagger
 * /api/v1/doctors/portal/inquiries:
 *   get:
 *     summary: List patient inquiries received by the authenticated doctor
 *     tags: [Doctors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: answered
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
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
 *         description: Doctor inquiries retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (DOCTOR role required)
 */
router.get(
  '/portal/inquiries',
  authenticate,
  authorize('DOCTOR'),
  validate(portalListInquiriesSchema),
  doctorsController.listPortalInquiries
);

/**
 * @swagger
 * /api/v1/doctors/portal/inquiries/{inquiryId}/reply:
 *   patch:
 *     summary: Reply to a patient inquiry
 *     tags: [Doctors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: inquiryId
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
 *             required: [doctorReply]
 *             properties:
 *               doctorReply:
 *                 type: string
 *                 minLength: 1
 *                 example: "أنصح بعمل تحليل CBC وحجز موعد متابعة."
 *               suggestedBooking:
 *                 type: boolean
 *                 default: false
 *                 example: true
 *     responses:
 *       200:
 *         description: Inquiry reply sent successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (DOCTOR role required)
 *       404:
 *         description: Inquiry not found
 */
router.patch(
  '/portal/inquiries/:inquiryId/reply',
  authenticate,
  authorize('DOCTOR'),
  validate(portalReplyInquirySchema),
  doctorsController.replyPortalInquiry
);

/**
 * @swagger
 * /api/v1/doctors/portal/reviews:
 *   get:
 *     summary: List reviews and rating stats for the authenticated doctor
 *     tags: [Doctors]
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
 *     responses:
 *       200:
 *         description: Doctor reviews retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (DOCTOR role required)
 */
router.get(
  '/portal/reviews',
  authenticate,
  authorize('DOCTOR'),
  validate(portalListReviewsSchema),
  doctorsController.listPortalReviews
);

/**
 * @swagger
 * /api/v1/doctors/portal/patients/{patientId}/profile:
 *   get:
 *     summary: Get comprehensive medical profile for a patient (demographics, medications, last 10 tests, recent symptoms & 30-day summary)
 *     tags: [Doctors]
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
 *     responses:
 *       200:
 *         description: Patient medical profile retrieved successfully
 *       400:
 *         description: Invalid UUID format
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (DOCTOR role required)
 *       404:
 *         description: Patient not found
 */
router.get(
  '/portal/patients/:patientId/profile',
  authenticate,
  authorize('DOCTOR'),
  validate(portalPatientProfileSchema),
  doctorsController.getPortalPatientProfile
);

// ============================================================================
// B) Patient Self Bookings & Inquiries Routes (PATIENT role)
// ============================================================================

/**
 * @swagger
 * /api/v1/doctors/bookings/me:
 *   get:
 *     summary: List the authenticated patient's bookings
 *     tags: [Doctors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           $ref: '#/components/schemas/BookingStatus'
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
 *         description: Patient bookings retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 */
router.get(
  '/bookings/me',
  authenticate,
  authorize('PATIENT'),
  validate(patientListBookingsSchema),
  doctorsController.listPatientBookings
);

/**
 * @swagger
 * /api/v1/doctors/bookings/{bookingId}/cancel:
 *   patch:
 *     summary: Cancel a patient's own booking (allowed only when pending or confirmed)
 *     tags: [Doctors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: bookingId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Booking cancelled successfully
 *       400:
 *         description: Booking cannot be cancelled in its current status
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 *       404:
 *         description: Booking not found
 */
router.patch(
  '/bookings/:bookingId/cancel',
  authenticate,
  authorize('PATIENT'),
  validate(patientCancelBookingSchema),
  doctorsController.cancelPatientBooking
);

/**
 * @swagger
 * /api/v1/doctors/inquiries/me:
 *   get:
 *     summary: List the authenticated patient's inquiries and doctor replies
 *     tags: [Doctors]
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
 *     responses:
 *       200:
 *         description: Patient inquiries retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 */
router.get(
  '/inquiries/me',
  authenticate,
  authorize('PATIENT'),
  validate(patientListInquiriesSchema),
  doctorsController.listPatientInquiries
);

// ============================================================================
// C) Directory, Details, Booking, Reviews & Inquiries Routes
// ============================================================================

/**
 * @swagger
 * /api/v1/doctors:
 *   get:
 *     summary: Search, filter, and sort doctors directory
 *     tags: [Doctors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search in name, specialization, workPlace, city, or bio
 *       - in: query
 *         name: city
 *         schema:
 *           type: string
 *       - in: query
 *         name: specialization
 *         schema:
 *           type: string
 *       - in: query
 *         name: onlineOnly
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *       - in: query
 *         name: availableOnly
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *       - in: query
 *         name: offersFreeConsultation
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [topRated, lowestFee, mostExperienced]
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
 *         description: Doctors retrieved successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 */
router.get('/', authenticate, validate(listDoctorsSchema), doctorsController.listDoctors);

/**
 * @swagger
 * /api/v1/doctors/chats:
 *   get:
 *     summary: List Doctor-Patient chat threads for the authenticated DOCTOR or PATIENT
 *     tags: [Doctors]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Doctor chats retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (DOCTOR or PATIENT role required)
 */
router.get(
  '/chats',
  authenticate,
  authorize('DOCTOR', 'PATIENT'),
  doctorsController.listDoctorChats
);

/**
 * @swagger
 * /api/v1/doctors/chats/{peerUserId}/messages:
 *   get:
 *     summary: Get paginated chat messages with a doctor/patient peer (marks messages as read)
 *     tags: [Doctors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: peerUserId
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
 *         description: Chat messages retrieved successfully
 *       400:
 *         description: Validation failed or invalid doctor-patient pair
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (DOCTOR or PATIENT role required)
 *       404:
 *         description: Peer user not found
 */
router.get(
  '/chats/:peerUserId/messages',
  authenticate,
  authorize('DOCTOR', 'PATIENT'),
  validate(listDoctorChatMessagesSchema),
  doctorsController.getDoctorChatMessages
);

/**
 * @swagger
 * /api/v1/doctors/chats/{peerUserId}/messages:
 *   post:
 *     summary: Send a chat message to a doctor/patient peer (also emits doctor:message:new via Socket.IO)
 *     tags: [Doctors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: peerUserId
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
 *                 example: "مرحباً دكتور، هل يمكنني تقليل جرعة الكورتيزون؟"
 *     responses:
 *       201:
 *         description: Message sent successfully
 *       400:
 *         description: Validation failed or invalid doctor-patient pair
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (DOCTOR or PATIENT role required)
 *       404:
 *         description: Peer user not found
 */
router.post(
  '/chats/:peerUserId/messages',
  authenticate,
  authorize('DOCTOR', 'PATIENT'),
  validate(sendDoctorChatMessageSchema),
  doctorsController.sendDoctorChatMessage
);

/**
 * @swagger
 * /api/v1/doctors/{doctorId}:
 *   get:
 *     summary: Get full doctor profile details, rating breakdown, and recent reviews
 *     tags: [Doctors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: doctorId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Doctor details retrieved successfully
 *       400:
 *         description: Invalid UUID format
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Doctor not found
 */
router.get(
  '/:doctorId',
  authenticate,
  validate(doctorIdParamSchema),
  doctorsController.getDoctorDetails
);

/**
 * @swagger
 * /api/v1/doctors/{doctorId}/bookings:
 *   post:
 *     summary: Create a new booking with a doctor (PATIENT only)
 *     tags: [Doctors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: doctorId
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
 *             required: [mode, appointmentDate, timeSlot]
 *             properties:
 *               mode:
 *                 $ref: '#/components/schemas/ConsultationMode'
 *               appointmentDate:
 *                 type: string
 *                 format: date
 *                 example: "2026-12-20"
 *               timeSlot:
 *                 type: string
 *                 example: "6:30 م"
 *               patientNote:
 *                 type: string
 *                 nullable: true
 *                 example: "متابعة نتائج التحاليل"
 *     responses:
 *       201:
 *         description: Booking created successfully
 *       400:
 *         description: Validation failed, doctor unavailable, past date, online unsupported, or free quota exhausted
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 *       404:
 *         description: Doctor not found
 *       409:
 *         description: Time slot already booked
 */
router.post(
  '/:doctorId/bookings',
  authenticate,
  authorize('PATIENT'),
  validate(createBookingSchema),
  doctorsController.createBooking
);

/**
 * @swagger
 * /api/v1/doctors/{doctorId}/reviews:
 *   post:
 *     summary: Submit a review for a doctor (PATIENT only)
 *     tags: [Doctors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: doctorId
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
 *             required: [rating, comment]
 *             properties:
 *               rating:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 5
 *                 example: 5
 *               comment:
 *                 type: string
 *                 minLength: 1
 *                 example: "طبيبة متعاونة جداً وتشخيصها دقيق."
 *               reviewerName:
 *                 type: string
 *                 maxLength: 100
 *                 nullable: true
 *                 description: Optional display name or pseudonym for the review (falls back to patient name if omitted)
 *                 example: "مريضة ممتنة"
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["حسن الاستماع", "دقة التشخيص"]
 *     responses:
 *       201:
 *         description: Review submitted successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 *       404:
 *         description: Doctor not found
 */
router.post(
  '/:doctorId/reviews',
  authenticate,
  authorize('PATIENT'),
  validate(createReviewSchema),
  doctorsController.createReview
);

/**
 * @swagger
 * /api/v1/doctors/{doctorId}/reviews/{reviewId}/helpful:
 *   post:
 *     summary: Toggle helpful vote on a doctor review (Authenticated)
 *     tags: [Doctors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: doctorId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: reviewId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Review helpful vote updated successfully
 *       400:
 *         description: Invalid UUID format
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Review not found
 */
router.post(
  '/:doctorId/reviews/:reviewId/helpful',
  authenticate,
  validate(toggleReviewHelpfulSchema),
  doctorsController.toggleReviewHelpful
);

/**
 * @swagger
 * /api/v1/doctors/{doctorId}/inquiries:
 *   post:
 *     summary: Send a quick medical inquiry to a doctor (PATIENT only)
 *     tags: [Doctors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: doctorId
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
 *             required: [question]
 *             properties:
 *               question:
 *                 type: string
 *                 minLength: 1
 *                 example: "هل التعرض الخفيف للشمس مع واقي شمس آمن؟"
 *     responses:
 *       201:
 *         description: Inquiry sent successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PATIENT role required)
 *       404:
 *         description: Doctor not found
 */
router.post(
  '/:doctorId/inquiries',
  authenticate,
  authorize('PATIENT'),
  validate(createInquirySchema),
  doctorsController.createInquiry
);

export default router;
