import { z } from 'zod';

export const LAB_SAMPLE_METHODS = ['branch', 'homeSample'];
export const LAB_BOOKING_STATUSES = [
  'pending',
  'confirmed',
  'sampleCollected',
  'completed',
  'cancelled',
];
export const ADMIN_UPDATABLE_BOOKING_STATUSES = [
  'confirmed',
  'sampleCollected',
  'completed',
  'cancelled',
];
export const LAB_SORT_OPTIONS = ['highestDiscount', 'topRated', 'newest', 'nearest'];

const isValidCalendarDate = (str) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

const dateStringSchema = z
  .string()
  .trim()
  .refine(isValidCalendarDate, 'Date must be a valid calendar date in YYYY-MM-DD format');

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

const labTestInputSchema = z.object({
  nameAr: z.string().trim().min(1, 'nameAr is required').max(200),
  nameEn: z.string().trim().min(1, 'nameEn is required').max(200),
  code: z.string().trim().min(1, 'code is required').max(50),
  category: z.string().trim().min(1).max(60).optional().default('general'),
  originalPriceEgp: z.coerce
    .number({ invalid_type_error: 'originalPriceEgp must be a number' })
    .min(0, 'originalPriceEgp cannot be negative')
    .max(100000, 'originalPriceEgp is too high'),
  resultEtaAr: z.string().trim().min(1, 'resultEtaAr is required').max(150),
  resultEtaEn: z.string().trim().min(1, 'resultEtaEn is required').max(150),
});

// ============================================================================
// A) Admin Schemas
// ============================================================================

export const createLabSchema = z.object({
  body: z.object({
    nameAr: z.string().trim().min(1, 'nameAr is required').max(200),
    nameEn: z.string().trim().min(1, 'nameEn is required').max(200),
    cityAr: z.string().trim().min(1, 'cityAr is required').max(100),
    cityEn: z.string().trim().min(1, 'cityEn is required').max(100),
    addressAr: z.string().trim().min(1, 'addressAr is required').max(300),
    addressEn: z.string().trim().min(1, 'addressEn is required').max(300),
    workingHoursAr: z.string().trim().min(1, 'workingHoursAr is required').max(200),
    workingHoursEn: z.string().trim().min(1, 'workingHoursEn is required').max(200),
    phone: z.string().trim().min(5, 'phone is required').max(40),
    isOpenNow: z.boolean().optional().default(true),
    hasHomeSample: z.boolean().optional().default(false),
    homeSampleFeeEgp: z.coerce.number().min(0).max(10000).optional().default(0),
    isPartner: z.boolean().optional().default(true),
    discountPercent: z.coerce.number().int().min(0).max(100).optional().default(0),
    promoCode: z
      .string()
      .trim()
      .max(50)
      .transform((val) => (val.length === 0 ? null : val))
      .nullable()
      .optional(),
    latitude: z.coerce.number().min(-90).max(90).nullable().optional(),
    longitude: z.coerce.number().min(-180).max(180).nullable().optional(),
  }),
});

export const updateLabSchema = z.object({
  params: z.object({
    labId: uuidSchema,
  }),
  body: z
    .object({
      nameAr: z.string().trim().min(1).max(200).optional(),
      nameEn: z.string().trim().min(1).max(200).optional(),
      cityAr: z.string().trim().min(1).max(100).optional(),
      cityEn: z.string().trim().min(1).max(100).optional(),
      addressAr: z.string().trim().min(1).max(300).optional(),
      addressEn: z.string().trim().min(1).max(300).optional(),
      workingHoursAr: z.string().trim().min(1).max(200).optional(),
      workingHoursEn: z.string().trim().min(1).max(200).optional(),
      phone: z.string().trim().min(5).max(40).optional(),
      isOpenNow: z.boolean().optional(),
      hasHomeSample: z.boolean().optional(),
      homeSampleFeeEgp: z.coerce.number().min(0).max(10000).optional(),
      isPartner: z.boolean().optional(),
      discountPercent: z.coerce.number().int().min(0).max(100).optional(),
      promoCode: z
        .string()
        .trim()
        .max(50)
        .transform((val) => (val.length === 0 ? null : val))
        .nullable()
        .optional(),
      latitude: z.coerce.number().min(-90).max(90).nullable().optional(),
      longitude: z.coerce.number().min(-180).max(180).nullable().optional(),
    })
    .superRefine((data, ctx) => {
      if (Object.keys(data).length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: [],
          message: 'At least one field must be provided to update lab',
        });
      }
    }),
});

export const labIdParamSchema = z.object({
  params: z.object({
    labId: uuidSchema,
  }),
});

export const createLabTestSchema = z.object({
  params: z.object({
    labId: uuidSchema,
  }),
  body: labTestInputSchema,
});

export const bulkCreateLabTestsSchema = z.object({
  params: z.object({
    labId: uuidSchema,
  }),
  body: z.object({
    tests: z
      .array(labTestInputSchema)
      .min(1, 'tests must contain at least 1 item')
      .max(200, 'tests must not exceed 200 items per request'),
  }),
});

export const updateLabTestSchema = z.object({
  params: z.object({
    labId: uuidSchema,
    testId: uuidSchema,
  }),
  body: z
    .object({
      nameAr: z.string().trim().min(1).max(200).optional(),
      nameEn: z.string().trim().min(1).max(200).optional(),
      code: z.string().trim().min(1).max(50).optional(),
      category: z.string().trim().min(1).max(60).optional(),
      originalPriceEgp: z.coerce.number().min(0).max(100000).optional(),
      resultEtaAr: z.string().trim().min(1).max(150).optional(),
      resultEtaEn: z.string().trim().min(1).max(150).optional(),
    })
    .superRefine((data, ctx) => {
      if (Object.keys(data).length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: [],
          message: 'At least one field must be provided to update test',
        });
      }
    }),
});

export const deleteLabTestSchema = z.object({
  params: z.object({
    labId: uuidSchema,
    testId: uuidSchema,
  }),
});

export const adminListBookingsSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
    labId: uuidSchema.optional(),
    status: z.enum(LAB_BOOKING_STATUSES).optional(),
    date: dateStringSchema.optional(),
  }),
});

export const adminUpdateBookingStatusSchema = z.object({
  params: z.object({
    bookingId: uuidSchema,
  }),
  body: z.object({
    status: z.enum(ADMIN_UPDATABLE_BOOKING_STATUSES, {
      errorMap: () => ({
        message: 'status must be one of: confirmed, sampleCollected, completed, cancelled',
      }),
    }),
  }),
});

// ============================================================================
// B) Patient & Directory Schemas
// ============================================================================

export const patientListBookingsSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
    status: z.enum(LAB_BOOKING_STATUSES).optional(),
  }),
});

export const patientCancelBookingSchema = z.object({
  params: z.object({
    bookingId: uuidSchema,
  }),
});

export const listLabsSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
    search: z.string().trim().max(150).optional(),
    city: z.string().trim().max(100).optional(),
    partnerOnly: z.enum(['true', 'false']).optional(),
    homeSampleOnly: z.enum(['true', 'false']).optional(),
    openNow: z.enum(['true', 'false']).optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    sort: z.enum(LAB_SORT_OPTIONS).optional(),
  }),
});

export const getLabDetailsSchema = z.object({
  params: z.object({
    labId: uuidSchema,
  }),
  query: z.object({
    testSearch: z.string().trim().max(150).optional(),
    category: z.string().trim().max(60).optional(),
  }),
});

export const createLabBookingSchema = z.object({
  params: z.object({
    labId: uuidSchema,
  }),
  body: z
    .object({
      testId: uuidSchema,
      sampleMethod: z.enum(LAB_SAMPLE_METHODS, {
        errorMap: () => ({ message: 'sampleMethod must be branch or homeSample' }),
      }),
      bookingDate: dateStringSchema,
      timeSlot: z.string().trim().min(1, 'timeSlot is required').max(60),
      address: z
        .string()
        .trim()
        .max(300)
        .transform((val) => (val.length === 0 ? null : val))
        .nullable()
        .optional(),
    })
    .superRefine((data, ctx) => {
      if (data.sampleMethod === 'homeSample' && (!data.address || data.address.trim().length === 0)) {
        ctx.addIssue({
          code: 'custom',
          path: ['address'],
          message: 'address is required when sampleMethod is homeSample',
        });
      }
    }),
});

export const createLabReviewSchema = z.object({
  params: z.object({
    labId: uuidSchema,
  }),
  body: z.object({
    rating: z.coerce
      .number({ invalid_type_error: 'rating must be an integer between 1 and 5' })
      .int('rating must be an integer')
      .min(1, 'rating must be between 1 and 5')
      .max(5, 'rating must be between 1 and 5'),
    comment: z.string().trim().min(1, 'comment is required').max(1500),
    reviewerName: z
      .string({ invalid_type_error: 'reviewerName must be a string' })
      .trim()
      .max(100, 'reviewerName must not exceed 100 characters')
      .transform((val) => (val.length === 0 ? null : val))
      .nullable()
      .optional(),
    tags: z
      .array(z.string().trim().min(1).max(60))
      .max(10)
      .optional()
      .default([])
      .transform((items) => [...new Set(items)]),
  }),
});

export const toggleLabReviewHelpfulSchema = z.object({
  params: z.object({
    labId: uuidSchema,
    reviewId: uuidSchema,
  }),
});
