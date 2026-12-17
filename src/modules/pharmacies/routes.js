import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.middleware.js';
import { uploadPrescriptionFile } from '../../middlewares/upload.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as pharmaciesController from './controller.js';
import {
  createMedicineSchema,
  createPrescriptionOrderSchema,
  createReservationSchema,
  getPharmacyDetailsSchema,
  listMyReservationsSchema,
  listPharmaciesSchema,
  listPharmacyChatMessagesSchema,
  listPortalMedicinesSchema,
  listPortalOrdersSchema,
  medicineIdParamSchema,
  orderIdParamSchema,
  sendPharmacyChatMessageSchema,
  updateMedicineSchema,
  updatePortalOrderSchema,
  updatePortalProfileSchema,
  updatePortalStatusSchema,
} from './validation.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Pharmacies
 *   description: Pharmacies Directory, Medicine Reservations, Prescription Upload, Pharmacy-Patient Chat & Pharmacy Portal
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     MedicineAvailability:
 *       type: string
 *       enum: [inStock, lowStock, outOfStock]
 *       example: inStock
 *     PharmacyMedicineCategory:
 *       type: string
 *       enum: [lupusCore, immunosuppressant, supplements, painRelief, general]
 *       example: lupusCore
 *     ReservationFulfillment:
 *       type: string
 *       enum: [pickup, delivery]
 *       example: delivery
 *     ReservationStatus:
 *       type: string
 *       enum: [pending, confirmed, preparing, ready, cancelled]
 *       example: pending
 *     PharmacyMedicine:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         pharmacyId:
 *           type: string
 *           format: uuid
 *         name:
 *           type: string
 *           example: "بلاكوينيل 200 مجم"
 *         nameEn:
 *           type: string
 *           nullable: true
 *           example: "Plaquenil 200mg"
 *         scientificName:
 *           type: string
 *           example: "Hydroxychloroquine"
 *         strength:
 *           type: string
 *           example: "200 mg • 60 قرص"
 *         priceEgp:
 *           type: number
 *           example: 185
 *         availability:
 *           $ref: '#/components/schemas/MedicineAvailability'
 *         isAvailable:
 *           type: boolean
 *           example: true
 *         category:
 *           $ref: '#/components/schemas/PharmacyMedicineCategory'
 *         requiresPrescription:
 *           type: boolean
 *           example: true
 *         alternative:
 *           type: string
 *           nullable: true
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     PharmacySummary:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         userId:
 *           type: string
 *           format: uuid
 *         pharmacyName:
 *           type: string
 *           example: "صيدلية الشفاء التخصصية"
 *         pharmacistName:
 *           type: string
 *           nullable: true
 *           example: "د. أحمد محمود"
 *         area:
 *           type: string
 *           nullable: true
 *           example: "المعادي"
 *         contactNumber:
 *           type: string
 *           example: "01012345678"
 *         address:
 *           type: string
 *           example: "شارع 9، المعادي، القاهرة"
 *         workingHours:
 *           type: string
 *           nullable: true
 *           example: "9 ص - 12 ص"
 *         isOpenNow:
 *           type: boolean
 *         is24Hours:
 *           type: boolean
 *         hasDelivery:
 *           type: boolean
 *         deliveryFee:
 *           type: number
 *           example: 20
 *         deliveryEta:
 *           type: string
 *           nullable: true
 *           example: "30 - 45 دقيقة"
 *         isLupusPartner:
 *           type: boolean
 *         lupusDiscountPercent:
 *           type: integer
 *           example: 10
 *         rating:
 *           type: number
 *           example: 4.8
 *         reviewsCount:
 *           type: integer
 *           example: 42
 *         latitude:
 *           type: number
 *           nullable: true
 *           example: 29.9602
 *         longitude:
 *           type: number
 *           nullable: true
 *           example: 31.2569
 *         distanceKm:
 *           type: number
 *           nullable: true
 *           example: 2.4
 *         availableMedsCount:
 *           type: integer
 *           example: 15
 *         hasLupusCoreMedsAvailable:
 *           type: boolean
 *           example: true
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     PharmacyReservation:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         pharmacyId:
 *           type: string
 *           format: uuid
 *         patientId:
 *           type: string
 *           format: uuid
 *         medicineId:
 *           type: string
 *           format: uuid
 *           nullable: true
 *         medicineName:
 *           type: string
 *           example: "بلاكوينيل 200 مجم"
 *         strength:
 *           type: string
 *           nullable: true
 *           example: "200 mg • 60 قرص"
 *         quantity:
 *           type: integer
 *           example: 1
 *         unitPriceEgp:
 *           type: number
 *           example: 185
 *         deliveryFeeEgp:
 *           type: number
 *           example: 20
 *         totalPriceEgp:
 *           type: number
 *           example: 205
 *         fulfillment:
 *           $ref: '#/components/schemas/ReservationFulfillment'
 *         status:
 *           $ref: '#/components/schemas/ReservationStatus'
 *         deliveryAddress:
 *           type: string
 *           nullable: true
 *         notes:
 *           type: string
 *           nullable: true
 *         isPrescriptionOrder:
 *           type: boolean
 *           example: false
 *         prescriptionFileUrl:
 *           type: string
 *           nullable: true
 *         prescriptionFileName:
 *           type: string
 *           nullable: true
 *         pharmacistReply:
 *           type: string
 *           nullable: true
 *         suggestedAlternative:
 *           type: string
 *           nullable: true
 *         pharmacy:
 *           type: object
 *           properties:
 *             id:
 *               type: string
 *               format: uuid
 *             userId:
 *               type: string
 *               format: uuid
 *             pharmacyName:
 *               type: string
 *             address:
 *               type: string
 *             contactNumber:
 *               type: string
 *         patient:
 *           type: object
 *           properties:
 *             id:
 *               type: string
 *               format: uuid
 *             userId:
 *               type: string
 *               format: uuid
 *             name:
 *               type: string
 *               nullable: true
 *             phone:
 *               type: string
 *               nullable: true
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 */

// ============================================================================
// A) Pharmacy Portal Routes (PHARMACY only) — static prefix /portal/*
// ============================================================================

/**
 * @swagger
 * /api/v1/pharmacies/portal/dashboard:
 *   get:
 *     summary: Get pharmacy portal dashboard summary & recent orders
 *     tags: [Pharmacies]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Portal dashboard retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (PHARMACY role required)
 */
router.get(
  '/portal/dashboard',
  authenticate,
  authorize('PHARMACY'),
  pharmaciesController.getPortalDashboard
);

/**
 * @swagger
 * /api/v1/pharmacies/portal/status:
 *   patch:
 *     summary: Toggle pharmacy open/closed status
 *     tags: [Pharmacies]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [isOpenNow]
 *             properties:
 *               isOpenNow:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       200:
 *         description: Open status updated successfully
 */
router.patch(
  '/portal/status',
  authenticate,
  authorize('PHARMACY'),
  validate(updatePortalStatusSchema),
  pharmaciesController.updatePortalStatus
);

/**
 * @swagger
 * /api/v1/pharmacies/portal/profile:
 *   patch:
 *     summary: Update pharmacy portal profile & delivery settings
 *     tags: [Pharmacies]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               pharmacyName:
 *                 type: string
 *               pharmacistName:
 *                 type: string
 *                 nullable: true
 *               area:
 *                 type: string
 *                 nullable: true
 *               address:
 *                 type: string
 *               contactNumber:
 *                 type: string
 *               workingHours:
 *                 type: string
 *                 nullable: true
 *               is24Hours:
 *                 type: boolean
 *               hasDelivery:
 *                 type: boolean
 *               deliveryFee:
 *                 type: number
 *               deliveryEta:
 *                 type: string
 *                 nullable: true
 *               isLupusPartner:
 *                 type: boolean
 *               lupusDiscountPercent:
 *                 type: integer
 *                 minimum: 0
 *                 maximum: 100
 *               latitude:
 *                 type: number
 *                 nullable: true
 *               longitude:
 *                 type: number
 *                 nullable: true
 *     responses:
 *       200:
 *         description: Pharmacy profile updated successfully
 *       400:
 *         description: Validation failed or empty body
 */
router.patch(
  '/portal/profile',
  authenticate,
  authorize('PHARMACY'),
  validate(updatePortalProfileSchema),
  pharmaciesController.updatePortalProfile
);

/**
 * @swagger
 * /api/v1/pharmacies/portal/medicines:
 *   get:
 *     summary: List medicines in the pharmacy inventory
 *     tags: [Pharmacies]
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
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: category
 *         schema:
 *           $ref: '#/components/schemas/PharmacyMedicineCategory'
 *       - in: query
 *         name: availability
 *         schema:
 *           $ref: '#/components/schemas/MedicineAvailability'
 *     responses:
 *       200:
 *         description: Medicines list retrieved successfully
 */
router.get(
  '/portal/medicines',
  authenticate,
  authorize('PHARMACY'),
  validate(listPortalMedicinesSchema),
  pharmaciesController.listPortalMedicines
);

/**
 * @swagger
 * /api/v1/pharmacies/portal/medicines:
 *   post:
 *     summary: Add a new medicine to pharmacy inventory
 *     tags: [Pharmacies]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, scientificName, strength, priceEgp]
 *             properties:
 *               name:
 *                 type: string
 *                 example: "بلاكوينيل 200 مجم"
 *               nameEn:
 *                 type: string
 *                 nullable: true
 *                 example: "Plaquenil 200mg"
 *               scientificName:
 *                 type: string
 *                 example: "Hydroxychloroquine"
 *               strength:
 *                 type: string
 *                 example: "200 mg • 60 قرص"
 *               priceEgp:
 *                 type: number
 *                 example: 185
 *               availability:
 *                 $ref: '#/components/schemas/MedicineAvailability'
 *               category:
 *                 $ref: '#/components/schemas/PharmacyMedicineCategory'
 *               requiresPrescription:
 *                 type: boolean
 *                 default: false
 *               alternative:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       201:
 *         description: Medicine created successfully
 */
router.post(
  '/portal/medicines',
  authenticate,
  authorize('PHARMACY'),
  validate(createMedicineSchema),
  pharmaciesController.createPortalMedicine
);

/**
 * @swagger
 * /api/v1/pharmacies/portal/medicines/{medicineId}:
 *   patch:
 *     summary: Update a medicine in pharmacy inventory (including quick availability toggle)
 *     tags: [Pharmacies]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: medicineId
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
 *               name:
 *                 type: string
 *               nameEn:
 *                 type: string
 *                 nullable: true
 *               scientificName:
 *                 type: string
 *               strength:
 *                 type: string
 *               priceEgp:
 *                 type: number
 *               availability:
 *                 $ref: '#/components/schemas/MedicineAvailability'
 *               category:
 *                 $ref: '#/components/schemas/PharmacyMedicineCategory'
 *               requiresPrescription:
 *                 type: boolean
 *               alternative:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       200:
 *         description: Medicine updated successfully
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Medicine not found
 */
router.patch(
  '/portal/medicines/:medicineId',
  authenticate,
  authorize('PHARMACY'),
  validate(updateMedicineSchema),
  pharmaciesController.updatePortalMedicine
);

/**
 * @swagger
 * /api/v1/pharmacies/portal/medicines/{medicineId}:
 *   delete:
 *     summary: Delete a medicine from pharmacy inventory
 *     tags: [Pharmacies]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: medicineId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Medicine deleted successfully
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Medicine not found
 */
router.delete(
  '/portal/medicines/:medicineId',
  authenticate,
  authorize('PHARMACY'),
  validate(medicineIdParamSchema),
  pharmaciesController.deletePortalMedicine
);

/**
 * @swagger
 * /api/v1/pharmacies/portal/orders:
 *   get:
 *     summary: List medicine reservations and prescription orders for the pharmacy
 *     tags: [Pharmacies]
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
 *         name: status
 *         schema:
 *           $ref: '#/components/schemas/ReservationStatus'
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [medicine, prescription]
 *     responses:
 *       200:
 *         description: Orders retrieved successfully
 */
router.get(
  '/portal/orders',
  authenticate,
  authorize('PHARMACY'),
  validate(listPortalOrdersSchema),
  pharmaciesController.listPortalOrders
);

/**
 * @swagger
 * /api/v1/pharmacies/portal/orders/{orderId}:
 *   patch:
 *     summary: Update order status, unit price (for prescriptions), reply, or suggested alternative
 *     tags: [Pharmacies]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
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
 *               status:
 *                 type: string
 *                 enum: [confirmed, preparing, ready, cancelled]
 *               unitPriceEgp:
 *                 type: number
 *                 minimum: 0
 *               pharmacistReply:
 *                 type: string
 *                 nullable: true
 *               suggestedAlternative:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       200:
 *         description: Order updated successfully
 *       400:
 *         description: Cannot update cancelled order or empty body
 *       404:
 *         description: Order not found
 */
router.patch(
  '/portal/orders/:orderId',
  authenticate,
  authorize('PHARMACY'),
  validate(updatePortalOrderSchema),
  pharmaciesController.updatePortalOrder
);

// ============================================================================
// B) Patient Reservations Routes (PATIENT only) — static prefix /reservations/*
// ============================================================================

/**
 * @swagger
 * /api/v1/pharmacies/reservations/me:
 *   get:
 *     summary: List current patient's pharmacy reservations and prescription orders
 *     tags: [Pharmacies]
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
 *         name: status
 *         schema:
 *           $ref: '#/components/schemas/ReservationStatus'
 *     responses:
 *       200:
 *         description: Reservations retrieved successfully
 */
router.get(
  '/reservations/me',
  authenticate,
  authorize('PATIENT'),
  validate(listMyReservationsSchema),
  pharmaciesController.listMyReservations
);

/**
 * @swagger
 * /api/v1/pharmacies/reservations/{orderId}/cancel:
 *   patch:
 *     summary: Cancel a pending or confirmed reservation (PATIENT only)
 *     tags: [Pharmacies]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Reservation cancelled successfully
 *       400:
 *         description: Reservation cannot be cancelled in its current status
 *       404:
 *         description: Reservation not found
 */
router.patch(
  '/reservations/:orderId/cancel',
  authenticate,
  authorize('PATIENT'),
  validate(orderIdParamSchema),
  pharmaciesController.cancelMyReservation
);

// ============================================================================
// C) Pharmacy-Patient Chat Routes (PHARMACY & PATIENT) — static prefix /chats/*
// ============================================================================

/**
 * @swagger
 * /api/v1/pharmacies/chats:
 *   get:
 *     summary: List Pharmacy-Patient chat threads for the current user
 *     tags: [Pharmacies]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Pharmacy chats retrieved successfully
 */
router.get(
  '/chats',
  authenticate,
  authorize('PHARMACY', 'PATIENT'),
  pharmaciesController.listPharmacyChats
);

/**
 * @swagger
 * /api/v1/pharmacies/chats/{peerUserId}/messages:
 *   get:
 *     summary: Get or initialize chat thread with a pharmacy/patient peer and retrieve messages
 *     tags: [Pharmacies]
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
 *         description: Invalid peer role pair
 */
router.get(
  '/chats/:peerUserId/messages',
  authenticate,
  authorize('PHARMACY', 'PATIENT'),
  validate(listPharmacyChatMessagesSchema),
  pharmaciesController.getPharmacyChatMessages
);

/**
 * @swagger
 * /api/v1/pharmacies/chats/{peerUserId}/messages:
 *   post:
 *     summary: Send a message in a Pharmacy-Patient chat thread (also emits pharmacy:message:new via Socket.IO)
 *     tags: [Pharmacies]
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
 *                 example: "هل دواء بلاكوينيل 200 متوفر حالياً؟"
 *               attachedMedicineId:
 *                 type: string
 *                 format: uuid
 *                 nullable: true
 *     responses:
 *       201:
 *         description: Message sent successfully
 */
router.post(
  '/chats/:peerUserId/messages',
  authenticate,
  authorize('PHARMACY', 'PATIENT'),
  validate(sendPharmacyChatMessageSchema),
  pharmaciesController.sendPharmacyMessage
);

// ============================================================================
// D) Pharmacies Directory, Details, Reservation & Prescription Routes
//    (Dynamic /:pharmacyId routes MUST come after all static routes!)
// ============================================================================

/**
 * @swagger
 * /api/v1/pharmacies:
 *   get:
 *     summary: Browse & search pharmacies directory (searches pharmacy name, area, address, and available medicines)
 *     tags: [Pharmacies]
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
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: area
 *         schema:
 *           type: string
 *       - in: query
 *         name: openNow
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *       - in: query
 *         name: open24Hours
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *       - in: query
 *         name: hasDelivery
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *       - in: query
 *         name: lupusMeds
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *       - in: query
 *         name: lat
 *         schema:
 *           type: number
 *           example: 30.0444
 *       - in: query
 *         name: lng
 *         schema:
 *           type: number
 *           example: 31.2357
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [topRated, newest, nearest]
 *           default: topRated
 *     responses:
 *       200:
 *         description: Pharmacies directory retrieved successfully
 */
router.get(
  '/',
  authenticate,
  validate(listPharmaciesSchema),
  pharmaciesController.listPharmacies
);

/**
 * @swagger
 * /api/v1/pharmacies/{pharmacyId}:
 *   get:
 *     summary: Get pharmacy profile details and its medicine inventory
 *     tags: [Pharmacies]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: pharmacyId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: medicineSearch
 *         schema:
 *           type: string
 *       - in: query
 *         name: category
 *         schema:
 *           $ref: '#/components/schemas/PharmacyMedicineCategory'
 *     responses:
 *       200:
 *         description: Pharmacy details retrieved successfully
 *       404:
 *         description: Pharmacy not found
 */
router.get(
  '/:pharmacyId',
  authenticate,
  validate(getPharmacyDetailsSchema),
  pharmaciesController.getPharmacyDetails
);

/**
 * @swagger
 * /api/v1/pharmacies/{pharmacyId}/reservations:
 *   post:
 *     summary: Reserve an available medicine from a pharmacy (PATIENT only)
 *     tags: [Pharmacies]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: pharmacyId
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
 *             required: [medicineId, quantity, fulfillment]
 *             properties:
 *               medicineId:
 *                 type: string
 *                 format: uuid
 *               quantity:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 20
 *                 example: 1
 *               fulfillment:
 *                 $ref: '#/components/schemas/ReservationFulfillment'
 *               deliveryAddress:
 *                 type: string
 *                 nullable: true
 *                 example: "15 شارع التحرير، الدقي، الجيزة"
 *               notes:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       201:
 *         description: Medicine reservation created successfully
 *       400:
 *         description: Pharmacy closed, medicine out of stock, or missing deliveryAddress
 *       404:
 *         description: Pharmacy or medicine not found
 */
router.post(
  '/:pharmacyId/reservations',
  authenticate,
  authorize('PATIENT'),
  validate(createReservationSchema),
  pharmaciesController.createReservation
);

/**
 * @swagger
 * /api/v1/pharmacies/{pharmacyId}/prescriptions:
 *   post:
 *     summary: Upload a medical prescription file for fulfillment (PATIENT only)
 *     tags: [Pharmacies]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: pharmacyId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [prescription, fulfillment]
 *             properties:
 *               prescription:
 *                 type: string
 *                 format: binary
 *                 description: Prescription file (pdf, jpg, jpeg, png, webp; max 5MB)
 *               fulfillment:
 *                 $ref: '#/components/schemas/ReservationFulfillment'
 *               deliveryAddress:
 *                 type: string
 *               notes:
 *                 type: string
 *     responses:
 *       201:
 *         description: Prescription order submitted successfully
 *       400:
 *         description: Invalid file, pharmacy closed, or missing deliveryAddress
 *       404:
 *         description: Pharmacy not found
 */
router.post(
  '/:pharmacyId/prescriptions',
  authenticate,
  authorize('PATIENT'),
  uploadPrescriptionFile,
  validate(createPrescriptionOrderSchema),
  pharmaciesController.createPrescriptionOrder
);

export default router;
