import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as careStoreController from './controller.js';
import {
  adminListOrdersSchema,
  adminUpdateOrderStatusSchema,
  bundleIdParamSchema,
  cancelCareOrderSchema,
  createCareBundleSchema,
  createCareOrderSchema,
  createCareProductSchema,
  listCareProductsSchema,
  listMyCareOrdersSchema,
  productIdParamSchema,
  updateCareBundleSchema,
  updateCareProductSchema,
} from './validation.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Care Store
 *   description: Lupus-Safe Care Store Products, Monthly Bundles, Patient Orders & Admin Dashboard
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     CareProductCategory:
 *       type: string
 *       enum: [sunblock, supplements, skincare, protectionGear]
 *       example: sunblock
 *     CareOrderStatus:
 *       type: string
 *       enum: [pending, confirmed, shipping, delivered, cancelled]
 *       example: pending
 *     CareProduct:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         nameAr:
 *           type: string
 *           example: "واقي شمس لاروش بوزيه أنثيليوس SPF 50+"
 *         nameEn:
 *           type: string
 *           example: "La Roche-Posay Anthelios Invisible Fluid SPF 50+"
 *         brand:
 *           type: string
 *           example: "La Roche-Posay"
 *         category:
 *           $ref: '#/components/schemas/CareProductCategory'
 *         subtitleAr:
 *           type: string
 *           example: "حماية فائقة من الأشعة فوق البنفسجية UVA/UVB"
 *         subtitleEn:
 *           type: string
 *           example: "Ultra-high broad-spectrum UVA/UVB protection"
 *         whySafeAr:
 *           type: string
 *           example: "خالٍ من العطور والبارابين ومناسب للبشرة الحساسة لمرضى الذئبة"
 *         whySafeEn:
 *           type: string
 *           example: "Fragrance-free, paraben-free, non-comedogenic for photosensitive lupus skin"
 *         highlightsAr:
 *           type: array
 *           items: { type: string }
 *           example: ["SPF 50+", "مقاوم للماء", "خالٍ من العطور"]
 *         highlightsEn:
 *           type: array
 *           items: { type: string }
 *           example: ["SPF 50+", "Water resistant", "Fragrance-free"]
 *         originalPriceEgp:
 *           type: number
 *           example: 850
 *         partnerDiscountPercent:
 *           type: integer
 *           example: 20
 *         discountedPriceEgp:
 *           type: number
 *           example: 680
 *         savingsEgp:
 *           type: number
 *           example: 170
 *         promoCode:
 *           type: string
 *           nullable: true
 *           example: "LUPUSSUN20"
 *         rating:
 *           type: number
 *           example: 4.9
 *         reviewsCount:
 *           type: integer
 *           example: 42
 *         inStock:
 *           type: boolean
 *           example: true
 *         isActive:
 *           type: boolean
 *           example: true
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     CareBundleProductSummary:
 *       type: object
 *       properties:
 *         id: { type: string, format: uuid }
 *         nameAr: { type: string }
 *         nameEn: { type: string }
 *         brand: { type: string }
 *         category: { $ref: '#/components/schemas/CareProductCategory' }
 *         subtitleAr: { type: string }
 *         subtitleEn: { type: string }
 *         originalPriceEgp: { type: number }
 *         partnerDiscountPercent: { type: integer }
 *         discountedPriceEgp: { type: number }
 *         savingsEgp: { type: number }
 *         inStock: { type: boolean }
 *         isActive: { type: boolean }
 *     CareBundle:
 *       type: object
 *       properties:
 *         id: { type: string, format: uuid }
 *         titleAr: { type: string, example: "باقة الحماية اليومية من الشمس" }
 *         titleEn: { type: string, example: "Daily Sun Protection Bundle" }
 *         descAr: { type: string }
 *         descEn: { type: string }
 *         originalPriceEgp: { type: number, example: 1500 }
 *         bundlePriceEgp: { type: number, example: 1150 }
 *         savingsEgp: { type: number, example: 350 }
 *         isActive: { type: boolean, example: true }
 *         productIds:
 *           type: array
 *           items: { type: string, format: uuid }
 *         products:
 *           type: array
 *           items: { $ref: '#/components/schemas/CareBundleProductSummary' }
 *         createdAt: { type: string, format: date-time }
 *         updatedAt: { type: string, format: date-time }
 *     CareOrderItem:
 *       type: object
 *       properties:
 *         id: { type: string, format: uuid }
 *         orderId: { type: string, format: uuid }
 *         productId: { type: string, format: uuid, nullable: true }
 *         productNameAr: { type: string }
 *         productNameEn: { type: string }
 *         unitOriginalPriceEgp: { type: number, example: 850 }
 *         unitDiscountedPriceEgp: { type: number, example: 680 }
 *         quantity: { type: integer, example: 2 }
 *         lineTotalEgp: { type: number, example: 1360 }
 *     CareOrder:
 *       type: object
 *       properties:
 *         id: { type: string, format: uuid }
 *         patientId: { type: string, format: uuid }
 *         status: { $ref: '#/components/schemas/CareOrderStatus' }
 *         deliveryAddress: { type: string, example: "15 شارع التحرير، الدقي، الجيزة" }
 *         phone: { type: string, example: "+201001234567" }
 *         notes: { type: string, nullable: true }
 *         promoCode: { type: string, nullable: true }
 *         subtotalEgp: { type: number, example: 1700 }
 *         savingsEgp: { type: number, example: 340 }
 *         deliveryFeeEgp: { type: number, example: 0 }
 *         totalEgp: { type: number, example: 1360 }
 *         items:
 *           type: array
 *           items: { $ref: '#/components/schemas/CareOrderItem' }
 *         createdAt: { type: string, format: date-time }
 *         updatedAt: { type: string, format: date-time }
 */

router.use(authenticate);

// ============================================================================
// A) Admin Dashboard Routes (ADMIN only)
// ============================================================================

/**
 * @swagger
 * /api/v1/care-store/admin/products:
 *   post:
 *     summary: Create a new care product (Admin only)
 *     tags: [Care Store]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nameAr, nameEn, brand, category, subtitleAr, subtitleEn, whySafeAr, whySafeEn, originalPriceEgp]
 *             properties:
 *               nameAr: { type: string, example: "واقي شمس لاروش بوزيه SPF 50+" }
 *               nameEn: { type: string, example: "La Roche-Posay Anthelios SPF 50+" }
 *               brand: { type: string, example: "La Roche-Posay" }
 *               category: { $ref: '#/components/schemas/CareProductCategory' }
 *               subtitleAr: { type: string, example: "حماية فائقة من الأشعة فوق البنفسجية" }
 *               subtitleEn: { type: string, example: "Ultra-high UVA/UVB protection" }
 *               whySafeAr: { type: string, example: "خالٍ من العطور ومناسب للبشرة الحساسة" }
 *               whySafeEn: { type: string, example: "Fragrance-free for photosensitive skin" }
 *               highlightsAr: { type: array, items: { type: string } }
 *               highlightsEn: { type: array, items: { type: string } }
 *               originalPriceEgp: { type: number, example: 850 }
 *               partnerDiscountPercent: { type: integer, minimum: 0, maximum: 100, default: 0, example: 20 }
 *               promoCode: { type: string, nullable: true, example: "LUPUSSUN20" }
 *               rating: { type: number, minimum: 0, maximum: 5, default: 4.8 }
 *               reviewsCount: { type: integer, minimum: 0, default: 0 }
 *               inStock: { type: boolean, default: true }
 *               isActive: { type: boolean, default: true }
 *     responses:
 *       201:
 *         description: Care product created successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (ADMIN role required)
 */
router.post(
  '/admin/products',
  authorize('ADMIN'),
  validate(createCareProductSchema),
  careStoreController.createProduct
);

/**
 * @swagger
 * /api/v1/care-store/admin/products/{productId}:
 *   patch:
 *     summary: Update a care product (Admin only)
 *     tags: [Care Store]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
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
 *               brand: { type: string }
 *               category: { $ref: '#/components/schemas/CareProductCategory' }
 *               subtitleAr: { type: string }
 *               subtitleEn: { type: string }
 *               whySafeAr: { type: string }
 *               whySafeEn: { type: string }
 *               highlightsAr: { type: array, items: { type: string } }
 *               highlightsEn: { type: array, items: { type: string } }
 *               originalPriceEgp: { type: number }
 *               partnerDiscountPercent: { type: integer, minimum: 0, maximum: 100 }
 *               promoCode: { type: string, nullable: true }
 *               rating: { type: number, minimum: 0, maximum: 5 }
 *               reviewsCount: { type: integer, minimum: 0 }
 *               inStock: { type: boolean }
 *               isActive: { type: boolean }
 *     responses:
 *       200:
 *         description: Care product updated successfully
 *       400:
 *         description: Validation error
 *       404:
 *         description: Care product not found
 */
router.patch(
  '/admin/products/:productId',
  authorize('ADMIN'),
  validate(updateCareProductSchema),
  careStoreController.updateProduct
);

/**
 * @swagger
 * /api/v1/care-store/admin/products/{productId}:
 *   delete:
 *     summary: Delete a care product (Admin only)
 *     tags: [Care Store]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Care product deleted successfully
 *       404:
 *         description: Care product not found
 */
router.delete(
  '/admin/products/:productId',
  authorize('ADMIN'),
  validate(productIdParamSchema),
  careStoreController.deleteProduct
);

/**
 * @swagger
 * /api/v1/care-store/admin/bundles:
 *   post:
 *     summary: Create a new monthly care bundle (Admin only)
 *     tags: [Care Store]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [titleAr, titleEn, descAr, descEn, originalPriceEgp, bundlePriceEgp, productIds]
 *             properties:
 *               titleAr: { type: string, example: "باقة الحماية اليومية" }
 *               titleEn: { type: string, example: "Daily Protection Bundle" }
 *               descAr: { type: string, example: "مجموعة متكاملة للحماية من الشمس" }
 *               descEn: { type: string, example: "Complete sun protection routine" }
 *               originalPriceEgp: { type: number, example: 1500 }
 *               bundlePriceEgp: { type: number, example: 1150 }
 *               isActive: { type: boolean, default: true }
 *               productIds:
 *                 type: array
 *                 minItems: 1
 *                 items: { type: string, format: uuid }
 *     responses:
 *       201:
 *         description: Care bundle created successfully
 *       400:
 *         description: Validation error or invalid productIds
 */
router.post(
  '/admin/bundles',
  authorize('ADMIN'),
  validate(createCareBundleSchema),
  careStoreController.createBundle
);

/**
 * @swagger
 * /api/v1/care-store/admin/bundles/{bundleId}:
 *   patch:
 *     summary: Update a care bundle and its products (Admin only)
 *     tags: [Care Store]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: bundleId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               titleAr: { type: string }
 *               titleEn: { type: string }
 *               descAr: { type: string }
 *               descEn: { type: string }
 *               originalPriceEgp: { type: number }
 *               bundlePriceEgp: { type: number }
 *               isActive: { type: boolean }
 *               productIds:
 *                 type: array
 *                 minItems: 1
 *                 items: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Care bundle updated successfully
 *       400:
 *         description: Validation error
 *       404:
 *         description: Care bundle not found
 */
router.patch(
  '/admin/bundles/:bundleId',
  authorize('ADMIN'),
  validate(updateCareBundleSchema),
  careStoreController.updateBundle
);

/**
 * @swagger
 * /api/v1/care-store/admin/bundles/{bundleId}:
 *   delete:
 *     summary: Delete a care bundle (Admin only)
 *     tags: [Care Store]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: bundleId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Care bundle deleted successfully
 *       404:
 *         description: Care bundle not found
 */
router.delete(
  '/admin/bundles/:bundleId',
  authorize('ADMIN'),
  validate(bundleIdParamSchema),
  careStoreController.deleteBundle
);

/**
 * @swagger
 * /api/v1/care-store/admin/orders:
 *   get:
 *     summary: List all care store orders (Admin only)
 *     tags: [Care Store]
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
 *         schema: { $ref: '#/components/schemas/CareOrderStatus' }
 *     responses:
 *       200:
 *         description: Care store orders retrieved successfully
 *       403:
 *         description: Forbidden (ADMIN role required)
 */
router.get(
  '/admin/orders',
  authorize('ADMIN'),
  validate(adminListOrdersSchema),
  careStoreController.adminListOrders
);

/**
 * @swagger
 * /api/v1/care-store/admin/orders/{orderId}/status:
 *   patch:
 *     summary: Update care order status (Admin only)
 *     tags: [Care Store]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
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
 *                 enum: [confirmed, shipping, delivered, cancelled]
 *                 example: confirmed
 *     responses:
 *       200:
 *         description: Care order status updated successfully
 *       400:
 *         description: Validation error or order already cancelled
 *       404:
 *         description: Care order not found
 */
router.patch(
  '/admin/orders/:orderId/status',
  authorize('ADMIN'),
  validate(adminUpdateOrderStatusSchema),
  careStoreController.adminUpdateOrderStatus
);

// ============================================================================
// B) Patient & Storefront Routes
// ============================================================================

/**
 * @swagger
 * /api/v1/care-store/products:
 *   get:
 *     summary: List active care products with filters, search, and sorting
 *     tags: [Care Store]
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
 *         name: category
 *         schema: { $ref: '#/components/schemas/CareProductCategory' }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *         description: Searches nameAr, nameEn, brand, subtitleAr, subtitleEn
 *       - in: query
 *         name: inStockOnly
 *         schema: { type: string, enum: ["true", "false"] }
 *       - in: query
 *         name: sort
 *         schema: { type: string, enum: [highestDiscount, lowestPrice, topRated] }
 *     responses:
 *       200:
 *         description: Care products retrieved successfully
 */
router.get(
  '/products',
  validate(listCareProductsSchema),
  careStoreController.listProducts
);

/**
 * @swagger
 * /api/v1/care-store/products/{productId}:
 *   get:
 *     summary: Get single care product details
 *     tags: [Care Store]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Care product retrieved successfully
 *       404:
 *         description: Care product not found
 */
router.get(
  '/products/:productId',
  validate(productIdParamSchema),
  careStoreController.getProductDetails
);

/**
 * @swagger
 * /api/v1/care-store/bundles:
 *   get:
 *     summary: List active monthly care bundles with included products
 *     tags: [Care Store]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Care bundles retrieved successfully
 */
router.get('/bundles', careStoreController.listBundles);

/**
 * @swagger
 * /api/v1/care-store/orders:
 *   post:
 *     summary: Place a care store order from cart items and/or bundles (Patient only, server computes prices)
 *     tags: [Care Store]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [deliveryAddress, phone]
 *             properties:
 *               items:
 *                 type: array
 *                 description: Optional list of individual products (at least one item in items or bundles is required)
 *                 items:
 *                   type: object
 *                   required: [productId, quantity]
 *                   properties:
 *                     productId: { type: string, format: uuid }
 *                     quantity: { type: integer, minimum: 1, maximum: 20, example: 2 }
 *               bundles:
 *                 type: array
 *                 description: Optional list of monthly care bundles priced at bundlePriceEgp
 *                 items:
 *                   type: object
 *                   required: [bundleId, quantity]
 *                   properties:
 *                     bundleId: { type: string, format: uuid }
 *                     quantity: { type: integer, minimum: 1, maximum: 20, example: 1 }
 *               deliveryAddress: { type: string, example: "15 شارع التحرير، الدقي، الجيزة" }
 *               phone: { type: string, example: "+201001234567" }
 *               notes: { type: string, nullable: true, example: "الاتصال قبل الوصول" }
 *               promoCode: { type: string, nullable: true, example: "LUPUSSUN20" }
 *     responses:
 *       201:
 *         description: Care order created successfully
 *       400:
 *         description: Validation error or product unavailable/out of stock
 *       403:
 *         description: Forbidden (PATIENT role required)
 */
router.post(
  '/orders',
  authorize('PATIENT'),
  validate(createCareOrderSchema),
  careStoreController.createOrder
);

/**
 * @swagger
 * /api/v1/care-store/orders/me:
 *   get:
 *     summary: List current patient's care orders (Patient only)
 *     tags: [Care Store]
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
 *         schema: { $ref: '#/components/schemas/CareOrderStatus' }
 *     responses:
 *       200:
 *         description: Patient care orders retrieved successfully
 *       403:
 *         description: Forbidden (PATIENT role required)
 */
router.get(
  '/orders/me',
  authorize('PATIENT'),
  validate(listMyCareOrdersSchema),
  careStoreController.listMyOrders
);

/**
 * @swagger
 * /api/v1/care-store/orders/{orderId}/cancel:
 *   patch:
 *     summary: Cancel a patient's own care order (pending or confirmed only)
 *     tags: [Care Store]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Care order cancelled successfully
 *       400:
 *         description: Order cannot be cancelled in its current status
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Care order not found
 */
router.patch(
  '/orders/:orderId/cancel',
  authorize('PATIENT'),
  validate(cancelCareOrderSchema),
  careStoreController.cancelMyOrder
);

export default router;
