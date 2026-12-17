import { z } from 'zod';

export const MEDICINE_AVAILABILITIES = ['inStock', 'lowStock', 'outOfStock'];
export const PHARMACY_MEDICINE_CATEGORIES = [
  'lupusCore',
  'immunosuppressant',
  'supplements',
  'painRelief',
  'general',
];
export const RESERVATION_FULFILLMENTS = ['pickup', 'delivery'];
export const RESERVATION_STATUSES = ['pending', 'confirmed', 'preparing', 'ready', 'cancelled'];
export const PORTAL_UPDATABLE_STATUSES = ['confirmed', 'preparing', 'ready', 'cancelled'];
export const ORDER_TYPES = ['medicine', 'prescription'];
export const PHARMACY_SORT_OPTIONS = ['topRated', 'newest', 'nearest'];

const uuidSchema = z.string().uuid('Invalid UUID format');

const nonEmptyString = (minLen, maxLen, fieldName) =>
  z
    .string({ invalid_type_error: `${fieldName} must be a string` })
    .trim()
    .min(minLen, `${fieldName} must be at least ${minLen} characters`)
    .max(maxLen, `${fieldName} must not exceed ${maxLen} characters`);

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

const optionalQueryBool = z
  .enum(['true', 'false'])
  .transform((val) => val === 'true')
  .optional();

// ============================================================================
// A) Pharmacy Portal Schemas
// ============================================================================

export const updatePortalStatusSchema = z.object({
  body: z.object({
    isOpenNow: z.boolean({
      required_error: 'isOpenNow is required',
      invalid_type_error: 'isOpenNow must be a boolean',
    }),
  }),
});

export const updatePortalProfileSchema = z.object({
  body: z
    .object({
      pharmacyName: nonEmptyString(2, 150, 'pharmacyName').optional(),
      pharmacistName: z.string().trim().max(150).nullable().optional(),
      area: z.string().trim().max(100).nullable().optional(),
      address: nonEmptyString(2, 255, 'address').optional(),
      contactNumber: nonEmptyString(5, 30, 'contactNumber').optional(),
      workingHours: z.string().trim().max(150).nullable().optional(),
      is24Hours: z.boolean({ invalid_type_error: 'is24Hours must be a boolean' }).optional(),
      hasDelivery: z.boolean({ invalid_type_error: 'hasDelivery must be a boolean' }).optional(),
      deliveryFee: z
        .number({ invalid_type_error: 'deliveryFee must be a number' })
        .min(0, 'deliveryFee cannot be negative')
        .max(10000, 'deliveryFee is too large')
        .optional(),
      deliveryEta: z.string().trim().max(100).nullable().optional(),
      isLupusPartner: z
        .boolean({ invalid_type_error: 'isLupusPartner must be a boolean' })
        .optional(),
      lupusDiscountPercent: z
        .number({ invalid_type_error: 'lupusDiscountPercent must be an integer' })
        .int('lupusDiscountPercent must be an integer')
        .min(0, 'lupusDiscountPercent must be between 0 and 100')
        .max(100, 'lupusDiscountPercent must be between 0 and 100')
        .optional(),
      latitude: z
        .number({ invalid_type_error: 'latitude must be a number' })
        .min(-90, 'latitude must be between -90 and 90')
        .max(90, 'latitude must be between -90 and 90')
        .nullable()
        .optional(),
      longitude: z
        .number({ invalid_type_error: 'longitude must be a number' })
        .min(-180, 'longitude must be between -180 and 180')
        .max(180, 'longitude must be between -180 and 180')
        .nullable()
        .optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided to update profile',
    }),
});

export const listPortalMedicinesSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
    search: z.string().trim().max(150).optional(),
    category: z.enum(PHARMACY_MEDICINE_CATEGORIES).optional(),
    availability: z.enum(MEDICINE_AVAILABILITIES).optional(),
  }),
});

export const createMedicineSchema = z.object({
  body: z.object({
    name: nonEmptyString(2, 150, 'name'),
    nameEn: z.string().trim().max(150).nullable().optional(),
    scientificName: nonEmptyString(2, 150, 'scientificName'),
    strength: nonEmptyString(1, 100, 'strength'),
    priceEgp: z
      .number({
        required_error: 'priceEgp is required',
        invalid_type_error: 'priceEgp must be a positive number',
      })
      .positive('priceEgp must be greater than 0')
      .max(1_000_000, 'priceEgp is too large'),
    availability: z.enum(MEDICINE_AVAILABILITIES).optional().default('inStock'),
    category: z.enum(PHARMACY_MEDICINE_CATEGORIES).optional().default('general'),
    requiresPrescription: z.boolean().optional().default(false),
    alternative: z.string().trim().max(200).nullable().optional(),
  }),
});

export const medicineIdParamSchema = z.object({
  params: z.object({
    medicineId: uuidSchema,
  }),
});

export const updateMedicineSchema = z.object({
  params: z.object({
    medicineId: uuidSchema,
  }),
  body: z
    .object({
      name: nonEmptyString(2, 150, 'name').optional(),
      nameEn: z.string().trim().max(150).nullable().optional(),
      scientificName: nonEmptyString(2, 150, 'scientificName').optional(),
      strength: nonEmptyString(1, 100, 'strength').optional(),
      priceEgp: z
        .number({ invalid_type_error: 'priceEgp must be a positive number' })
        .positive('priceEgp must be greater than 0')
        .max(1_000_000, 'priceEgp is too large')
        .optional(),
      availability: z.enum(MEDICINE_AVAILABILITIES).optional(),
      category: z.enum(PHARMACY_MEDICINE_CATEGORIES).optional(),
      requiresPrescription: z.boolean().optional(),
      alternative: z.string().trim().max(200).nullable().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided to update medicine',
    }),
});

export const listPortalOrdersSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
    status: z.enum(RESERVATION_STATUSES).optional(),
    type: z.enum(ORDER_TYPES).optional(),
  }),
});

export const updatePortalOrderSchema = z.object({
  params: z.object({
    orderId: uuidSchema,
  }),
  body: z
    .object({
      status: z.enum(PORTAL_UPDATABLE_STATUSES).optional(),
      unitPriceEgp: z
        .number({ invalid_type_error: 'unitPriceEgp must be a number' })
        .min(0, 'unitPriceEgp cannot be negative')
        .max(1_000_000, 'unitPriceEgp is too large')
        .optional(),
      pharmacistReply: z.string().trim().max(1000).nullable().optional(),
      suggestedAlternative: z.string().trim().max(255).nullable().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided to update order',
    }),
});

// ============================================================================
// B) Patient Reservations Schemas
// ============================================================================

export const listMyReservationsSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
    status: z.enum(RESERVATION_STATUSES).optional(),
  }),
});

export const orderIdParamSchema = z.object({
  params: z.object({
    orderId: uuidSchema,
  }),
});

// ============================================================================
// C) Pharmacy-Patient Chat Schemas
// ============================================================================

export const listPharmacyChatMessagesSchema = z.object({
  params: z.object({
    peerUserId: uuidSchema,
  }),
  query: z.object({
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
      .default(30),
  }),
});

export const sendPharmacyChatMessageSchema = z.object({
  params: z.object({
    peerUserId: uuidSchema,
  }),
  body: z.object({
    text: nonEmptyString(1, 2000, 'text'),
    attachedMedicineId: uuidSchema.nullable().optional(),
  }),
});

// ============================================================================
// D) Public/Authenticated Pharmacy Directory, Details, Reservation & Prescription
// ============================================================================

export const listPharmaciesSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
    search: z.string().trim().max(150).optional(),
    area: z.string().trim().max(100).optional(),
    openNow: optionalQueryBool,
    open24Hours: optionalQueryBool,
    hasDelivery: optionalQueryBool,
    lupusMeds: optionalQueryBool,
    lat: z.coerce
      .number({ invalid_type_error: 'lat must be a number' })
      .min(-90, 'lat must be between -90 and 90')
      .max(90, 'lat must be between -90 and 90')
      .optional(),
    lng: z.coerce
      .number({ invalid_type_error: 'lng must be a number' })
      .min(-180, 'lng must be between -180 and 180')
      .max(180, 'lng must be between -180 and 180')
      .optional(),
    sort: z.enum(PHARMACY_SORT_OPTIONS).optional().default('topRated'),
  }),
});

export const getPharmacyDetailsSchema = z.object({
  params: z.object({
    pharmacyId: uuidSchema,
  }),
  query: z.object({
    medicineSearch: z.string().trim().max(150).optional(),
    category: z.enum(PHARMACY_MEDICINE_CATEGORIES).optional(),
  }),
});

export const createReservationSchema = z.object({
  params: z.object({
    pharmacyId: uuidSchema,
  }),
  body: z.object({
    medicineId: uuidSchema,
    quantity: z
      .number({
        required_error: 'quantity is required',
        invalid_type_error: 'quantity must be an integer',
      })
      .int('quantity must be an integer')
      .min(1, 'quantity must be at least 1')
      .max(20, 'quantity must not exceed 20'),
    fulfillment: z.enum(RESERVATION_FULFILLMENTS, {
      required_error: 'fulfillment is required',
      invalid_type_error: 'fulfillment must be pickup or delivery',
    }),
    deliveryAddress: z.string().trim().max(300).nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional(),
  }),
});

export const createPrescriptionOrderSchema = z.object({
  params: z.object({
    pharmacyId: uuidSchema,
  }),
  body: z.object({
    fulfillment: z.enum(RESERVATION_FULFILLMENTS, {
      required_error: 'fulfillment is required',
      invalid_type_error: 'fulfillment must be pickup or delivery',
    }),
    deliveryAddress: z.string().trim().max(300).nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional(),
  }),
});
