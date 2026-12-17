import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { uploadCommunityFiles } from '../../middlewares/upload.middleware.js';
import * as communitiesController from './controller.js';
import {
  caseIdParamSchema,
  contributionIdParamSchema,
  createContributionSchema,
  createFinancialCaseSchema,
  createMedicalCaseSchema,
  createPortalMedicalCaseSchema,
  donateToCaseSchema,
  listCharityChatMessagesSchema,
  listCommunitiesSchema,
  listContributionsSchema,
  listFinancialCasesSchema,
  listMedicalCasesSchema,
  listMyDonationsSchema,
  listPortalReceiptsSchema,
  organizationIdParamSchema,
  sendCharityChatMessageSchema,
  updatePortalProfileSchema,
} from './validation.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Communities
 *   description: Charities Directory, Financial Support, Donations, Medical Cases, Contributions, Charity Chat & Organization Portal
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     DonationPaymentMethod:
 *       type: string
 *       enum: [creditCard, vodafoneCash]
 *       example: vodafoneCash
 *     DonationItemCategory:
 *       type: string
 *       enum: [medicine, medicalSupplies, other]
 *       example: medicine
 *     ContributionStatus:
 *       type: string
 *       enum: [available, delivered]
 *       example: available
 *     MedicalCaseType:
 *       type: string
 *       enum: [medicine, bloodDonation]
 *       example: medicine
 *     CaseUrgency:
 *       type: string
 *       enum: [urgent, normal]
 *       example: urgent
 *     FinancialSupportCase:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         organizationId:
 *           type: string
 *           format: uuid
 *         title:
 *           type: string
 *           example: "دعم علاج مرضى الذئبة الحمراء"
 *         description:
 *           type: string
 *         targetAmount:
 *           type: number
 *           example: 15000
 *         collectedAmount:
 *           type: number
 *           example: 6000
 *         remainingAmount:
 *           type: number
 *           example: 9000
 *         progress:
 *           type: number
 *           example: 0.4
 *         percent:
 *           type: integer
 *           example: 40
 *         isCompleted:
 *           type: boolean
 *           example: false
 *         imageUrl:
 *           type: string
 *           nullable: true
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     DonationReceipt:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         caseId:
 *           type: string
 *           format: uuid
 *         organizationId:
 *           type: string
 *           format: uuid
 *         donorUserId:
 *           type: string
 *           format: uuid
 *         amount:
 *           type: number
 *           example: 500
 *         method:
 *           $ref: '#/components/schemas/DonationPaymentMethod'
 *         donatedAt:
 *           type: string
 *           format: date-time
 *     MedicalNeedCase:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         createdByUserId:
 *           type: string
 *           format: uuid
 *         organizationId:
 *           type: string
 *           format: uuid
 *           nullable: true
 *         title:
 *           type: string
 *         description:
 *           type: string
 *         caseType:
 *           $ref: '#/components/schemas/MedicalCaseType'
 *         urgency:
 *           $ref: '#/components/schemas/CaseUrgency'
 *         phone:
 *           type: string
 *         location:
 *           type: string
 *           nullable: true
 *         customQuickMessage:
 *           type: string
 *           nullable: true
 *         imageUrl:
 *           type: string
 *           nullable: true
 *         isLinkedToCharity:
 *           type: boolean
 *         organizationLabel:
 *           type: string
 *         requestTypeLabel:
 *           type: string
 *         urgencyLabel:
 *           type: string
 *         createdAt:
 *           type: string
 *           format: date-time
 *     ContributionItem:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         donorUserId:
 *           type: string
 *           format: uuid
 *         organizationId:
 *           type: string
 *           format: uuid
 *           nullable: true
 *         title:
 *           type: string
 *         description:
 *           type: string
 *         phone:
 *           type: string
 *         category:
 *           $ref: '#/components/schemas/DonationItemCategory'
 *         status:
 *           $ref: '#/components/schemas/ContributionStatus'
 *         itemName:
 *           type: string
 *           nullable: true
 *         quantity:
 *           type: string
 *           nullable: true
 *         expiryDate:
 *           type: string
 *           nullable: true
 *         location:
 *           type: string
 *           nullable: true
 *         imageUrl:
 *           type: string
 *           nullable: true
 *         attachmentUrl:
 *           type: string
 *           nullable: true
 *         attachmentName:
 *           type: string
 *           nullable: true
 *         donor:
 *           type: object
 *           properties:
 *             userId:
 *               type: string
 *               format: uuid
 *             name:
 *               type: string
 *               nullable: true
 *             phone:
 *               type: string
 *         isLinkedToCharity:
 *           type: boolean
 *         isDelivered:
 *           type: boolean
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     OrganizationSummary:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         userId:
 *           type: string
 *           format: uuid
 *         organizationName:
 *           type: string
 *         address:
 *           type: string
 *         contactNumber:
 *           type: string
 *         email:
 *           type: string
 *           nullable: true
 *         city:
 *           type: string
 *           nullable: true
 *         fieldOfWork:
 *           type: string
 *         websiteOrFacebookLink:
 *           type: string
 *           nullable: true
 *         description:
 *           type: string
 *           nullable: true
 *         availableServices:
 *           type: array
 *           items:
 *             type: string
 *         financialCasesCount:
 *           type: integer
 *         medicalCasesCount:
 *           type: integer
 *         contributionsCount:
 *           type: integer
 */

// ============================================================================
// A) Organization Portal Routes (ORGANIZATION role only)
// ============================================================================

/**
 * @swagger
 * /api/v1/communities/portal/dashboard:
 *   get:
 *     summary: Get organization portal dashboard metrics and recent receipts
 *     tags: [Communities]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (ORGANIZATION role required)
 */
router.get(
  '/portal/dashboard',
  authenticate,
  authorize('ORGANIZATION'),
  communitiesController.getPortalDashboard
);

/**
 * @swagger
 * /api/v1/communities/portal/profile:
 *   patch:
 *     summary: Update current organization profile & available services
 *     tags: [Communities]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               organizationName:
 *                 type: string
 *               description:
 *                 type: string
 *                 nullable: true
 *               address:
 *                 type: string
 *               contactNumber:
 *                 type: string
 *               fieldOfWork:
 *                 type: string
 *               websiteOrFacebookLink:
 *                 type: string
 *                 nullable: true
 *               availableServices:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Organization profile updated
 *       400:
 *         description: Validation failed or empty update body
 *       403:
 *         description: Forbidden (ORGANIZATION role required)
 */
router.patch(
  '/portal/profile',
  authenticate,
  authorize('ORGANIZATION'),
  validate(updatePortalProfileSchema),
  communitiesController.updatePortalProfile
);

/**
 * @swagger
 * /api/v1/communities/portal/financial-cases:
 *   post:
 *     summary: Create a financial support case for the current organization (JSON or multipart/form-data with optional `image`)
 *     tags: [Communities]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [title, description, targetAmount]
 *             properties:
 *               title: { type: string }
 *               description: { type: string }
 *               targetAmount: { type: number }
 *               image: { type: string, format: binary, description: 'jpg/png/webp, max 5MB' }
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, description, targetAmount]
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               targetAmount:
 *                 type: number
 *                 example: 25000
 *     responses:
 *       201:
 *         description: Financial support case created
 *       400:
 *         description: Validation failed
 *       403:
 *         description: Forbidden
 */
router.post(
  '/portal/financial-cases',
  authenticate,
  authorize('ORGANIZATION'),
  uploadCommunityFiles(['image']),
  validate(createFinancialCaseSchema),
  communitiesController.createPortalFinancialCase
);

/**
 * @swagger
 * /api/v1/communities/portal/financial-cases/{caseId}:
 *   delete:
 *     summary: Delete a financial support case owned by the current organization
 *     tags: [Communities]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: caseId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Deleted successfully
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Case not found
 */
router.delete(
  '/portal/financial-cases/:caseId',
  authenticate,
  authorize('ORGANIZATION'),
  validate(caseIdParamSchema),
  communitiesController.deletePortalFinancialCase
);

/**
 * @swagger
 * /api/v1/communities/portal/medical-cases:
 *   post:
 *     summary: Create a medical need case linked to the current organization (JSON or multipart/form-data with optional `image`)
 *     tags: [Communities]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [title, description, caseType, phone]
 *             properties:
 *               title: { type: string }
 *               description: { type: string }
 *               caseType: { $ref: '#/components/schemas/MedicalCaseType' }
 *               urgency: { $ref: '#/components/schemas/CaseUrgency' }
 *               phone: { type: string }
 *               location: { type: string }
 *               customQuickMessage: { type: string }
 *               image: { type: string, format: binary, description: 'jpg/png/webp, max 5MB' }
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, description, caseType, phone]
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               caseType:
 *                 $ref: '#/components/schemas/MedicalCaseType'
 *               urgency:
 *                 $ref: '#/components/schemas/CaseUrgency'
 *               phone:
 *                 type: string
 *               location:
 *                 type: string
 *               customQuickMessage:
 *                 type: string
 *     responses:
 *       201:
 *         description: Medical need case created
 *       400:
 *         description: Validation failed
 *       403:
 *         description: Forbidden
 */
router.post(
  '/portal/medical-cases',
  authenticate,
  authorize('ORGANIZATION'),
  uploadCommunityFiles(['image']),
  validate(createPortalMedicalCaseSchema),
  communitiesController.createPortalMedicalCase
);

/**
 * @swagger
 * /api/v1/communities/portal/medical-cases/{caseId}:
 *   delete:
 *     summary: Delete a medical need case owned by the current organization
 *     tags: [Communities]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: caseId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Deleted successfully
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Case not found
 */
router.delete(
  '/portal/medical-cases/:caseId',
  authenticate,
  authorize('ORGANIZATION'),
  validate(caseIdParamSchema),
  communitiesController.deletePortalMedicalCase
);

/**
 * @swagger
 * /api/v1/communities/portal/receipts:
 *   get:
 *     summary: List paginated donation receipts received by the current organization
 *     tags: [Communities]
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
 *         description: Receipts retrieved successfully
 *       403:
 *         description: Forbidden
 */
router.get(
  '/portal/receipts',
  authenticate,
  authorize('ORGANIZATION'),
  validate(listPortalReceiptsSchema),
  communitiesController.listPortalReceipts
);

// ============================================================================
// B) Financial Cases, Donations, Medical Cases & Contributions Routes
// ============================================================================

/**
 * @swagger
 * /api/v1/communities/financial-cases:
 *   get:
 *     summary: List financial support cases with optional filters
 *     tags: [Communities]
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
 *         name: organizationId
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: onlyActive
 *         schema:
 *           type: string
 *           enum: ['true', 'false']
 *     responses:
 *       200:
 *         description: Financial support cases retrieved
 */
router.get(
  '/financial-cases',
  authenticate,
  validate(listFinancialCasesSchema),
  communitiesController.listFinancialCases
);

/**
 * @swagger
 * /api/v1/communities/financial-cases/{caseId}/donate:
 *   post:
 *     summary: Donate to a financial support case
 *     tags: [Communities]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: caseId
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
 *             required: [amount, method]
 *             properties:
 *               amount:
 *                 type: number
 *                 example: 250
 *               method:
 *                 $ref: '#/components/schemas/DonationPaymentMethod'
 *     responses:
 *       201:
 *         description: Donation completed and receipt issued
 *       400:
 *         description: Invalid amount, completed case, or amount exceeds remaining needed
 *       404:
 *         description: Financial support case not found
 */
router.post(
  '/financial-cases/:caseId/donate',
  authenticate,
  validate(donateToCaseSchema),
  communitiesController.donateToFinancialCase
);

/**
 * @swagger
 * /api/v1/communities/donations/me:
 *   get:
 *     summary: Get current user's donation receipts history
 *     tags: [Communities]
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
 *         description: Donation history retrieved
 */
router.get(
  '/donations/me',
  authenticate,
  validate(listMyDonationsSchema),
  communitiesController.listMyDonations
);

/**
 * @swagger
 * /api/v1/communities/medical-cases:
 *   get:
 *     summary: List medical need cases (medicine & blood donation)
 *     tags: [Communities]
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
 *         name: caseType
 *         schema:
 *           $ref: '#/components/schemas/MedicalCaseType'
 *       - in: query
 *         name: urgency
 *         schema:
 *           $ref: '#/components/schemas/CaseUrgency'
 *       - in: query
 *         name: organizationId
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Medical cases retrieved
 */
router.get(
  '/medical-cases',
  authenticate,
  validate(listMedicalCasesSchema),
  communitiesController.listMedicalCases
);

/**
 * @swagger
 * /api/v1/communities/medical-cases:
 *   post:
 *     summary: Create a medical need case (medicine or blood donation) (JSON or multipart/form-data with optional `image`)
 *     tags: [Communities]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [title, description, caseType, phone]
 *             properties:
 *               title: { type: string }
 *               description: { type: string }
 *               caseType: { $ref: '#/components/schemas/MedicalCaseType' }
 *               urgency: { $ref: '#/components/schemas/CaseUrgency' }
 *               phone: { type: string }
 *               location: { type: string }
 *               customQuickMessage: { type: string }
 *               organizationId: { type: string, format: uuid }
 *               image: { type: string, format: binary, description: 'jpg/png/webp, max 5MB' }
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, description, caseType, phone]
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               caseType:
 *                 $ref: '#/components/schemas/MedicalCaseType'
 *               urgency:
 *                 $ref: '#/components/schemas/CaseUrgency'
 *               phone:
 *                 type: string
 *               location:
 *                 type: string
 *               customQuickMessage:
 *                 type: string
 *               organizationId:
 *                 type: string
 *                 format: uuid
 *                 nullable: true
 *     responses:
 *       201:
 *         description: Medical need case created
 *       400:
 *         description: Validation failed
 *       404:
 *         description: Linked organization not found
 */
router.post(
  '/medical-cases',
  authenticate,
  uploadCommunityFiles(['image']),
  validate(createMedicalCaseSchema),
  communitiesController.createMedicalCase
);

/**
 * @swagger
 * /api/v1/communities/medical-cases/{caseId}:
 *   delete:
 *     summary: Delete a medical need case (owner or linked organization only)
 *     tags: [Communities]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: caseId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Medical need case deleted
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Medical need case not found
 */
router.delete(
  '/medical-cases/:caseId',
  authenticate,
  validate(caseIdParamSchema),
  communitiesController.deleteMedicalCase
);

/**
 * @swagger
 * /api/v1/communities/contributions:
 *   get:
 *     summary: List community contributions (surplus medicine, supplies, etc.)
 *     tags: [Communities]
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
 *           $ref: '#/components/schemas/DonationItemCategory'
 *       - in: query
 *         name: status
 *         schema:
 *           $ref: '#/components/schemas/ContributionStatus'
 *       - in: query
 *         name: organizationId
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Contributions retrieved
 */
router.get(
  '/contributions',
  authenticate,
  validate(listContributionsSchema),
  communitiesController.listContributions
);

/**
 * @swagger
 * /api/v1/communities/contributions:
 *   post:
 *     summary: Offer a community contribution item (JSON or multipart/form-data with optional `image` and `attachment`)
 *     tags: [Communities]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [title, description, phone]
 *             properties:
 *               title: { type: string }
 *               description: { type: string }
 *               phone: { type: string }
 *               category: { $ref: '#/components/schemas/DonationItemCategory' }
 *               itemName: { type: string }
 *               quantity: { type: string }
 *               expiryDate: { type: string }
 *               location: { type: string }
 *               organizationId: { type: string, format: uuid }
 *               image: { type: string, format: binary, description: 'jpg/png/webp, max 5MB' }
 *               attachment: { type: string, format: binary, description: 'pdf/jpg/png/webp, max 5MB' }
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, description, phone]
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               phone:
 *                 type: string
 *               category:
 *                 $ref: '#/components/schemas/DonationItemCategory'
 *               itemName:
 *                 type: string
 *               quantity:
 *                 type: string
 *               expiryDate:
 *                 type: string
 *               location:
 *                 type: string
 *               organizationId:
 *                 type: string
 *                 format: uuid
 *                 nullable: true
 *     responses:
 *       201:
 *         description: Contribution created
 *       400:
 *         description: Validation failed
 *       404:
 *         description: Linked organization not found
 */
router.post(
  '/contributions',
  authenticate,
  uploadCommunityFiles(['image', 'attachment']),
  validate(createContributionSchema),
  communitiesController.createContribution
);

/**
 * @swagger
 * /api/v1/communities/contributions/{contributionId}/toggle-status:
 *   patch:
 *     summary: Toggle contribution status between available and delivered
 *     tags: [Communities]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: contributionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Contribution status toggled
 *       403:
 *         description: Forbidden (donor or ORGANIZATION only)
 *       404:
 *         description: Contribution not found
 */
router.patch(
  '/contributions/:contributionId/toggle-status',
  authenticate,
  validate(contributionIdParamSchema),
  communitiesController.toggleContributionStatus
);

/**
 * @swagger
 * /api/v1/communities/contributions/{contributionId}:
 *   delete:
 *     summary: Delete a contribution item (owner only)
 *     tags: [Communities]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: contributionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Contribution deleted
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Contribution not found
 */
router.delete(
  '/contributions/:contributionId',
  authenticate,
  validate(contributionIdParamSchema),
  communitiesController.deleteContribution
);

// ============================================================================
// C) Charity-Donor Chat Routes (reusing ChatThread / CHARITY_DONOR)
// ============================================================================

/**
 * @swagger
 * /api/v1/communities/chats:
 *   get:
 *     summary: List Charity-Donor chat threads for the current user
 *     tags: [Communities]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Charity chats retrieved
 */
router.get('/chats', authenticate, communitiesController.listCharityChats);

/**
 * @swagger
 * /api/v1/communities/chats/{peerUserId}/messages:
 *   get:
 *     summary: Get or initialize Charity-Donor chat messages with a peer user
 *     tags: [Communities]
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
 *         description: Messages retrieved and marked as read
 *       400:
 *         description: Invalid chat pair
 *       404:
 *         description: Peer user not found
 */
router.get(
  '/chats/:peerUserId/messages',
  authenticate,
  validate(listCharityChatMessagesSchema),
  communitiesController.getCharityChatMessages
);

/**
 * @swagger
 * /api/v1/communities/chats/{peerUserId}/messages:
 *   post:
 *     summary: Send a message (text and/or image/attachment) in Charity-Donor or direct donation chat and emit Socket.IO event
 *     tags: [Communities]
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
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               text: { type: string, maxLength: 2000, description: 'Optional when image/attachment is sent' }
 *               contextType: { type: string, enum: [contribution, medicalCase] }
 *               contextId: { type: string, format: uuid }
 *               image: { type: string, format: binary, description: 'jpg/png/webp, max 5MB' }
 *               attachment: { type: string, format: binary, description: 'pdf/jpg/png/webp, max 5MB' }
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               text:
 *                 type: string
 *                 maxLength: 2000
 *               contextType:
 *                 type: string
 *                 enum: [contribution, medicalCase]
 *               contextId:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       201:
 *         description: Message sent
 *       400:
 *         description: Validation failed or invalid chat pair
 *       404:
 *         description: Peer user not found
 */
router.post(
  '/chats/:peerUserId/messages',
  authenticate,
  uploadCommunityFiles(['image', 'attachment']),
  validate(sendCharityChatMessageSchema),
  communitiesController.sendCharityMessage
);

// ============================================================================
// D) Organizations Directory Routes (keep dynamic /:organizationId last!)
// ============================================================================

/**
 * @swagger
 * /api/v1/communities:
 *   get:
 *     summary: Browse registered charitable organizations
 *     tags: [Communities]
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
 *         name: fieldOfWork
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Organizations directory retrieved
 */
router.get(
  '/',
  authenticate,
  validate(listCommunitiesSchema),
  communitiesController.listCommunities
);

/**
 * @swagger
 * /api/v1/communities/{organizationId}:
 *   get:
 *     summary: Get full organization details with financial and medical cases
 *     tags: [Communities]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: organizationId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Organization details retrieved
 *       404:
 *         description: Organization not found
 */
router.get(
  '/:organizationId',
  authenticate,
  validate(organizationIdParamSchema),
  communitiesController.getCommunityDetails
);

export default router;
