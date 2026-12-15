import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as authController from './controller.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  linkPatientSchema,
  loginSchema,
  logoutSchema,
  refreshTokenSchema,
  registerDoctorSchema,
  registerFamilySchema,
  registerOrganizationSchema,
  registerPatientSchema,
  registerPharmacySchema,
  resetPasswordSchema,
  updateMeSchema,
} from './validation.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Auth
 *   description: Authentication, Role-Based Registration, Profile Management, Password Reset, and Family-Patient Linking
 */

/**
 * @swagger
 * /api/v1/auth/register/patient:
 *   post:
 *     summary: Register a new Patient account (auto-generates unique linkingCode)
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, phone, password]
 *             properties:
 *               name:
 *                 type: string
 *                 example: Sara Ahmed
 *               email:
 *                 type: string
 *                 format: email
 *                 example: sara.patient@example.com
 *               phone:
 *                 type: string
 *                 example: "+201001234567"
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 example: StrongPass123!
 *               country:
 *                 type: string
 *                 enum: [EG, SA, AE, QA, KW, BH, OM, JO, PS, IQ, SY, LB, LY, TN, DZ, MA, SD, YE]
 *                 example: EG
 *               city:
 *                 type: string
 *                 example: القاهرة
 *               birthDate:
 *                 type: string
 *                 format: date
 *                 example: "1996-05-14"
 *               gender:
 *                 type: string
 *                 enum: [MALE, FEMALE]
 *                 example: FEMALE
 *               diagnosisDate:
 *                 type: string
 *                 format: date
 *                 example: "2022-03-10"
 *               lupusType:
 *                 type: string
 *                 enum: [SLE, CUTANEOUS, DRUG_INDUCED, NEONATAL]
 *                 example: SLE
 *               symptoms:
 *                 type: string
 *                 example: Joint pain and fatigue
 *               otherDiseases:
 *                 type: string
 *                 example: None
 *               drugAllergies:
 *                 type: string
 *                 example: Penicillin
 *               specialNeeds:
 *                 type: string
 *                 example: Avoid direct sun exposure
 *     responses:
 *       201:
 *         description: Patient registered successfully
 *       400:
 *         description: Validation failed
 *       409:
 *         description: Email already exists
 */
router.post(
  '/register/patient',
  validate(registerPatientSchema),
  authController.registerPatient
);

/**
 * @swagger
 * /api/v1/auth/register/doctor:
 *   post:
 *     summary: Register a new Doctor account
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, phone, password, specialization, academicDegree]
 *             properties:
 *               name:
 *                 type: string
 *                 example: Dr. Tarek Hassan
 *               email:
 *                 type: string
 *                 format: email
 *                 example: dr.tarek@example.com
 *               phone:
 *                 type: string
 *                 example: "+201009876543"
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 example: StrongPass123!
 *               country:
 *                 type: string
 *                 enum: [EG, SA, AE, QA, KW, BH, OM, JO, PS, IQ, SY, LB, LY, TN, DZ, MA, SD, YE]
 *                 example: EG
 *               city:
 *                 type: string
 *                 example: الجيزة
 *               birthDate:
 *                 type: string
 *                 format: date
 *                 example: "1982-09-20"
 *               specialization:
 *                 type: string
 *                 example: Rheumatology & Immunology
 *               academicDegree:
 *                 type: string
 *                 example: MD, PhD Rheumatology
 *               experienceYears:
 *                 type: string
 *                 example: "12"
 *               availability:
 *                 type: string
 *                 example: Saturday, Monday, Wednesday
 *               consultationType:
 *                 type: string
 *                 example: Clinic & Online
 *               workPlace:
 *                 type: string
 *                 example: Cairo University Hospital
 *               workingHours:
 *                 type: string
 *                 example: "16:00 - 21:00"
 *               fees:
 *                 type: integer
 *                 example: 450
 *               bio:
 *                 type: string
 *                 example: Specialized in Systemic Lupus Erythematosus (SLE)
 *               clinicPrice:
 *                 type: integer
 *                 example: 450
 *               onlineVideoPrice:
 *                 type: integer
 *                 example: 350
 *               onlineChatPrice:
 *                 type: integer
 *                 example: 200
 *               offersFreeConsultation:
 *                 type: boolean
 *                 example: true
 *               weeklyFreeLimit:
 *                 type: integer
 *                 example: 3
 *     responses:
 *       201:
 *         description: Doctor registered successfully
 *       400:
 *         description: Validation failed
 *       409:
 *         description: Email already exists
 */
router.post(
  '/register/doctor',
  validate(registerDoctorSchema),
  authController.registerDoctor
);

/**
 * @swagger
 * /api/v1/auth/register/pharmacy:
 *   post:
 *     summary: Register a new Pharmacy account
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, phone, password, pharmacyName, contactNumber, address]
 *             properties:
 *               name:
 *                 type: string
 *                 example: Mohamed Ali
 *               email:
 *                 type: string
 *                 format: email
 *                 example: alshifa.pharmacy@example.com
 *               phone:
 *                 type: string
 *                 example: "+201112223334"
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 example: StrongPass123!
 *               country:
 *                 type: string
 *                 enum: [EG, SA, AE, QA, KW, BH, OM, JO, PS, IQ, SY, LB, LY, TN, DZ, MA, SD, YE]
 *                 example: EG
 *               city:
 *                 type: string
 *                 example: الجيزة
 *               pharmacyName:
 *                 type: string
 *                 example: Al-Shifa Care Pharmacy
 *               contactNumber:
 *                 type: string
 *                 example: "+20233344455"
 *               address:
 *                 type: string
 *                 example: 15 El-Tahrir St, Dokki, Giza
 *               workingHours:
 *                 type: string
 *                 example: "09:00 - 23:00"
 *               hasDelivery:
 *                 type: boolean
 *                 example: true
 *               deliveryFee:
 *                 type: number
 *                 example: 25
 *     responses:
 *       201:
 *         description: Pharmacy registered successfully
 *       400:
 *         description: Validation failed
 *       409:
 *         description: Email already exists
 */
router.post(
  '/register/pharmacy',
  validate(registerPharmacySchema),
  authController.registerPharmacy
);

/**
 * @swagger
 * /api/v1/auth/register/family:
 *   post:
 *     summary: Register a new Family Member account (optionally link via patient linkingCode)
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, phone, password, kinship]
 *             properties:
 *               name:
 *                 type: string
 *                 example: Mona Ahmed
 *               email:
 *                 type: string
 *                 format: email
 *                 example: mona.family@example.com
 *               phone:
 *                 type: string
 *                 example: "+201223334445"
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 example: StrongPass123!
 *               country:
 *                 type: string
 *                 enum: [EG, SA, AE, QA, KW, BH, OM, JO, PS, IQ, SY, LB, LY, TN, DZ, MA, SD, YE]
 *                 example: EG
 *               city:
 *                 type: string
 *                 example: القاهرة
 *               kinship:
 *                 type: string
 *                 example: Sister
 *               age:
 *                 type: integer
 *                 example: 32
 *               linkingCode:
 *                 type: string
 *                 description: Optional patient linking code (e.g. LUP-9F4K2M)
 *                 example: LUP-9F4K2M
 *               notifyMissedDose:
 *                 type: boolean
 *                 example: true
 *               notifyUpcomingTest:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       201:
 *         description: Family member registered successfully
 *       400:
 *         description: Validation failed
 *       404:
 *         description: No patient found with the provided linking code
 *       409:
 *         description: Email already exists
 */
router.post(
  '/register/family',
  validate(registerFamilySchema),
  authController.registerFamily
);

/**
 * @swagger
 * /api/v1/auth/register/organization:
 *   post:
 *     summary: Register a new Charity Organization account
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, phone, password, organizationName, address, contactNumber, fieldOfWork]
 *             properties:
 *               name:
 *                 type: string
 *                 example: Nadia Mahmoud
 *               email:
 *                 type: string
 *                 format: email
 *                 example: hope.lupus@example.org
 *               phone:
 *                 type: string
 *                 example: "+201556667778"
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 example: StrongPass123!
 *               country:
 *                 type: string
 *                 enum: [EG, SA, AE, QA, KW, BH, OM, JO, PS, IQ, SY, LB, LY, TN, DZ, MA, SD, YE]
 *                 example: EG
 *               city:
 *                 type: string
 *                 example: القاهرة
 *               organizationName:
 *                 type: string
 *                 example: Lupus Hope Foundation Egypt
 *               address:
 *                 type: string
 *                 example: 22 Street 9, Maadi, Cairo
 *               contactNumber:
 *                 type: string
 *                 example: "+20227778889"
 *               fieldOfWork:
 *                 type: string
 *                 example: Lupus Patient Support & Medication Aid
 *               websiteOrFacebookLink:
 *                 type: string
 *                 example: https://facebook.com/lupushopeegypt
 *               description:
 *                 type: string
 *                 example: Supporting lupus patients with awareness, medication assistance, and community care.
 *     responses:
 *       201:
 *         description: Organization registered successfully
 *       400:
 *         description: Validation failed
 *       409:
 *         description: Email already exists
 */
router.post(
  '/register/organization',
  validate(registerOrganizationSchema),
  authController.registerOrganization
);

/**
 * @swagger
 * /api/v1/auth/login:
 *   post:
 *     summary: Login with email and password
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: sara.patient@example.com
 *               password:
 *                 type: string
 *                 example: StrongPass123!
 *     responses:
 *       200:
 *         description: Logged in successfully
 *       401:
 *         description: Invalid email or password
 */
router.post('/login', validate(loginSchema), authController.login);

/**
 * @swagger
 * /api/v1/auth/refresh:
 *   post:
 *     summary: Refresh access and refresh tokens (rotates refresh token)
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 example: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
 *     responses:
 *       200:
 *         description: Tokens refreshed successfully
 *       401:
 *         description: Invalid, revoked, or expired refresh token
 */
router.post('/refresh', validate(refreshTokenSchema), authController.refresh);

/**
 * @swagger
 * /api/v1/auth/logout:
 *   post:
 *     summary: Logout and revoke the refresh token
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 example: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
 *     responses:
 *       200:
 *         description: Logged out successfully
 */
router.post('/logout', validate(logoutSchema), authController.logout);

/**
 * @swagger
 * /api/v1/auth/forgot-password:
 *   post:
 *     summary: Request a 6-digit password reset OTP (expires in 15 minutes)
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: sara.patient@example.com
 *     responses:
 *       200:
 *         description: Reset code generated (returned in development mode for testing)
 *       400:
 *         description: Validation failed
 */
router.post('/forgot-password', validate(forgotPasswordSchema), authController.forgotPassword);

/**
 * @swagger
 * /api/v1/auth/reset-password:
 *   post:
 *     summary: Reset password using the 6-digit OTP and revoke all existing refresh tokens
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, code, newPassword]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: sara.patient@example.com
 *               code:
 *                 type: string
 *                 example: "482910"
 *               newPassword:
 *                 type: string
 *                 minLength: 8
 *                 example: NewStrongPass123!
 *     responses:
 *       200:
 *         description: Password reset successfully
 *       400:
 *         description: Invalid or expired password reset code
 */
router.post('/reset-password', validate(resetPasswordSchema), authController.resetPassword);

/**
 * @swagger
 * /api/v1/auth/me:
 *   get:
 *     summary: Get current authenticated user and role-specific profile
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Current user profile retrieved
 *       401:
 *         description: Unauthorized
 */
router.get('/me', authenticate, authController.getMe);

/**
 * @swagger
 * /api/v1/auth/me:
 *   patch:
 *     summary: Update current user's basic fields and role-specific profile
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 example: Sara Ahmed Updated
 *               phone:
 *                 type: string
 *                 example: "+201001112233"
 *               country:
 *                 type: string
 *                 enum: [EG, SA, AE, QA, KW, BH, OM, JO, PS, IQ, SY, LB, LY, TN, DZ, MA, SD, YE]
 *                 example: EG
 *               city:
 *                 type: string
 *                 example: الإسكندرية
 *               bio:
 *                 type: string
 *                 maxLength: 300
 *                 example: محاربة للذئبة الحمراء منذ سنتين 💜
 *               profile:
 *                 type: object
 *                 description: Role-specific profile fields (e.g. symptoms, workingHours, clinicPrice, notifyMissedDose, etc.)
 *                 example:
 *                   symptoms: Mild fatigue
 *                   workingHours: "17:00 - 22:00"
 *                   notifyMissedDose: false
 *     responses:
 *       200:
 *         description: Profile updated successfully
 *       400:
 *         description: Validation failed or no valid fields provided
 *       401:
 *         description: Unauthorized
 */
router.patch('/me', authenticate, validate(updateMeSchema), authController.updateMe);

/**
 * @swagger
 * /api/v1/auth/change-password:
 *   patch:
 *     summary: Change current user's password and revoke active refresh tokens
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [currentPassword, newPassword]
 *             properties:
 *               currentPassword:
 *                 type: string
 *                 example: StrongPass123!
 *               newPassword:
 *                 type: string
 *                 minLength: 8
 *                 example: UpdatedStrongPass456!
 *     responses:
 *       200:
 *         description: Password changed successfully
 *       400:
 *         description: Current password is incorrect or validation failed
 *       401:
 *         description: Unauthorized
 */
router.patch(
  '/change-password',
  authenticate,
  validate(changePasswordSchema),
  authController.changePassword
);

/**
 * @swagger
 * /api/v1/auth/family/link:
 *   post:
 *     summary: Link an authenticated FAMILY account to a PATIENT using their linkingCode
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [linkingCode]
 *             properties:
 *               linkingCode:
 *                 type: string
 *                 example: LUP-9F4K2M
 *     responses:
 *       200:
 *         description: Successfully linked to patient
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (only FAMILY role allowed)
 *       404:
 *         description: No patient found with the provided linking code
 */
router.post(
  '/family/link',
  authenticate,
  authorize('FAMILY'),
  validate(linkPatientSchema),
  authController.linkPatient
);

export default router;
