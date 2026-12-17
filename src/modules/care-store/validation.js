import { z } from 'zod';

export const CARE_PRODUCT_CATEGORIES = [
  'sunblock',
  'supplements',
  'skincare',
  'protectionGear',
];

export const CARE_ORDER_STATUSES = [
  'pending',
  'confirmed',
  'shipping',
  'delivered',
  'cancelled',
];

export const ADMIN_UPDATABLE_ORDER_STATUSES = [
  'confirmed',
  'shipping',
  'delivered',
  'cancelled',
];

export const CARE_PRODUCT_SORT_OPTIONS = [
  'highestDiscount',
  'lowestPrice',
  'topRated',
];

const uuidSchema = z.string().uuid('Invalid UUID format');

const paginationQueryShape = {
  page: z.coerce
    .number({ invalid_type_error: 'page must be an integer' })
    .int('page must be an integer')
    .min(1, 'page must be at least 1')
    .optional()
    .default(1),
  limit: z.coerce
    .number({ invalid_type_error: 'limit must be an integer' })
    .int('limit must be an integer')
    .min(1, 'limit must be at least 1')
    .max(100, 'limit must not exceed 100')
    .optional()
    .default(20),
};

const optionalNullableString = (maxLength) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .transform((val) => (val.length === 0 ? null : val))
    .nullable()
    .optional();

// ============================================================================
// A) Admin Schemas
// ============================================================================

export const createCareProductSchema = z.object({
  body: z.object({
    nameAr: z.string().trim().min(1, 'nameAr is required').max(200),
    nameEn: z.string().trim().min(1, 'nameEn is required').max(200),
    brand: z.string().trim().min(1, 'brand is required').max(120),
    category: z.enum(CARE_PRODUCT_CATEGORIES, {
      errorMap: () => ({
        message: 'category must be one of: sunblock, supplements, skincare, protectionGear',
      }),
    }),
    subtitleAr: z.string().trim().min(1, 'subtitleAr is required').max(300),
    subtitleEn: z.string().trim().min(1, 'subtitleEn is required').max(300),
    whySafeAr: z.string().trim().min(1, 'whySafeAr is required').max(1500),
    whySafeEn: z.string().trim().min(1, 'whySafeEn is required').max(1500),
    highlightsAr: z.array(z.string().trim().min(1).max(200)).max(20).optional().default([]),
    highlightsEn: z.array(z.string().trim().min(1).max(200)).max(20).optional().default([]),
    originalPriceEgp: z.coerce
      .number({ invalid_type_error: 'originalPriceEgp must be a number' })
      .min(0, 'originalPriceEgp cannot be negative')
      .max(100000, 'originalPriceEgp is too high'),
    partnerDiscountPercent: z.coerce
      .number()
      .int('partnerDiscountPercent must be an integer')
      .min(0, 'partnerDiscountPercent must be between 0 and 100')
      .max(100, 'partnerDiscountPercent must be between 0 and 100')
      .optional()
      .default(0),
    promoCode: optionalNullableString(50),
    rating: z.coerce.number().min(0).max(5).optional().default(4.8),
    reviewsCount: z.coerce.number().int().min(0).optional().default(0),
    inStock: z.boolean().optional().default(true),
    isActive: z.boolean().optional().default(true),
  }),
});

export const updateCareProductSchema = z.object({
  params: z.object({
    productId: uuidSchema,
  }),
  body: z
    .object({
      nameAr: z.string().trim().min(1).max(200).optional(),
      nameEn: z.string().trim().min(1).max(200).optional(),
      brand: z.string().trim().min(1).max(120).optional(),
      category: z.enum(CARE_PRODUCT_CATEGORIES).optional(),
      subtitleAr: z.string().trim().min(1).max(300).optional(),
      subtitleEn: z.string().trim().min(1).max(300).optional(),
      whySafeAr: z.string().trim().min(1).max(1500).optional(),
      whySafeEn: z.string().trim().min(1).max(1500).optional(),
      highlightsAr: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
      highlightsEn: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
      originalPriceEgp: z.coerce.number().min(0).max(100000).optional(),
      partnerDiscountPercent: z.coerce.number().int().min(0).max(100).optional(),
      promoCode: optionalNullableString(50),
      rating: z.coerce.number().min(0).max(5).optional(),
      reviewsCount: z.coerce.number().int().min(0).optional(),
      inStock: z.boolean().optional(),
      isActive: z.boolean().optional(),
    })
    .superRefine((data, ctx) => {
      if (Object.keys(data).length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: [],
          message: 'At least one field must be provided to update product',
        });
      }
    }),
});

export const productIdParamSchema = z.object({
  params: z.object({
    productId: uuidSchema,
  }),
});

export const createCareBundleSchema = z.object({
  body: z.object({
    titleAr: z.string().trim().min(1, 'titleAr is required').max(200),
    titleEn: z.string().trim().min(1, 'titleEn is required').max(200),
    descAr: z.string().trim().min(1, 'descAr is required').max(1500),
    descEn: z.string().trim().min(1, 'descEn is required').max(1500),
    originalPriceEgp: z.coerce.number().min(0).max(500000),
    bundlePriceEgp: z.coerce.number().min(0).max(500000),
    isActive: z.boolean().optional().default(true),
    productIds: z
      .array(uuidSchema)
      .min(1, 'productIds must contain at least 1 product')
      .max(50, 'productIds cannot exceed 50 products')
      .transform((ids) => [...new Set(ids)]),
  }),
});

export const updateCareBundleSchema = z.object({
  params: z.object({
    bundleId: uuidSchema,
  }),
  body: z
    .object({
      titleAr: z.string().trim().min(1).max(200).optional(),
      titleEn: z.string().trim().min(1).max(200).optional(),
      descAr: z.string().trim().min(1).max(1500).optional(),
      descEn: z.string().trim().min(1).max(1500).optional(),
      originalPriceEgp: z.coerce.number().min(0).max(500000).optional(),
      bundlePriceEgp: z.coerce.number().min(0).max(500000).optional(),
      isActive: z.boolean().optional(),
      productIds: z
        .array(uuidSchema)
        .min(1, 'productIds must contain at least 1 product')
        .max(50, 'productIds cannot exceed 50 products')
        .transform((ids) => [...new Set(ids)])
        .optional(),
    })
    .superRefine((data, ctx) => {
      if (Object.keys(data).length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: [],
          message: 'At least one field must be provided to update bundle',
        });
      }
    }),
});

export const bundleIdParamSchema = z.object({
  params: z.object({
    bundleId: uuidSchema,
  }),
});

export const adminListOrdersSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
    status: z.enum(CARE_ORDER_STATUSES).optional(),
  }),
});

export const adminUpdateOrderStatusSchema = z.object({
  params: z.object({
    orderId: uuidSchema,
  }),
  body: z.object({
    status: z.enum(ADMIN_UPDATABLE_ORDER_STATUSES, {
      errorMap: () => ({
        message: 'status must be one of: confirmed, shipping, delivered, cancelled',
      }),
    }),
  }),
});

// ============================================================================
// B) Patient & Storefront Schemas
// ============================================================================

export const listCareProductsSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
    category: z.enum(CARE_PRODUCT_CATEGORIES).optional(),
    search: z.string().trim().max(150).optional(),
    inStockOnly: z.enum(['true', 'false']).optional(),
    sort: z.enum(CARE_PRODUCT_SORT_OPTIONS).optional(),
  }),
});

export const createCareOrderSchema = z.object({
  body: z
    .object({
      items: z
        .array(
          z.object({
            productId: uuidSchema,
            quantity: z.coerce
              .number({ invalid_type_error: 'quantity must be an integer' })
              .int('quantity must be an integer')
              .min(1, 'quantity must be between 1 and 20')
              .max(20, 'quantity must be between 1 and 20'),
          })
        )
        .max(50, 'items cannot exceed 50 items per order')
        .optional()
        .default([]),
      bundles: z
        .array(
          z.object({
            bundleId: uuidSchema,
            quantity: z.coerce
              .number({ invalid_type_error: 'quantity must be an integer' })
              .int('quantity must be an integer')
              .min(1, 'quantity must be between 1 and 20')
              .max(20, 'quantity must be between 1 and 20'),
          })
        )
        .max(20, 'bundles cannot exceed 20 bundles per order')
        .optional()
        .default([]),
      deliveryAddress: z.string().trim().min(5, 'deliveryAddress is required').max(400),
      phone: z.string().trim().min(5, 'phone is required').max(40),
      notes: optionalNullableString(500),
      promoCode: optionalNullableString(50),
    })
    .superRefine((data, ctx) => {
      if (data.items.length === 0 && data.bundles.length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['items'],
          message: 'At least one item in items or bundles is required',
        });
      }
    }),
});

export const listMyCareOrdersSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
    status: z.enum(CARE_ORDER_STATUSES).optional(),
  }),
});

export const cancelCareOrderSchema = z.object({
  params: z.object({
    orderId: uuidSchema,
  }),
});
