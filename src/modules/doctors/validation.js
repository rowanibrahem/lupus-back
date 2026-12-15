import { z } from 'zod';

export const CONSULTATION_MODES = ['clinic', 'onlineVideo', 'onlineChat', 'freeConsultation'];
export const BOOKING_STATUSES = ['pending', 'confirmed', 'completed', 'rejected', 'cancelled'];
export const PORTAL_UPDATABLE_BOOKING_STATUSES = ['confirmed', 'completed', 'rejected'];
export const DOCTOR_SORT_OPTIONS = ['topRated', 'lowestFee', 'mostExperienced'];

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

const uuidParamSchema = z.string().uuid('Invalid UUID format');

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

const nonNegativePriceSchema = z
  .number({ invalid_type_error: 'Price must be a non-negative integer' })
  .int('Price must be an integer')
  .min(0, 'Price cannot be negative')
  .max(100000, 'Price is too high')
  .nullable();

const stringListSchema = z
  .array(
    z
      .string({ invalid_type_error: 'Each item must be a string' })
      .trim()
      .min(1, 'Items cannot be empty')
      .max(100, 'Each item must not exceed 100 characters')
  )
  .max(30, 'Too many items')
  .transform((items) => [...new Set(items)]);

// --- Portal Schemas ---

export const updateAvailabilitySchema = z.object({
  body: z.object({
    isAvailable: z.boolean({
      required_error: 'isAvailable is required',
      invalid_type_error: 'isAvailable must be a boolean',
    }),
  }),
});

export const updatePricingScheduleSchema = z.object({
  body: z
    .object({
      clinicPrice: nonNegativePriceSchema.optional(),
      onlineVideoPrice: nonNegativePriceSchema.optional(),
      onlineChatPrice: nonNegativePriceSchema.optional(),
      offersFreeConsultation: z
        .boolean({ invalid_type_error: 'offersFreeConsultation must be a boolean' })
        .optional(),
      weeklyFreeLimit: z
        .number({ invalid_type_error: 'weeklyFreeLimit must be an integer between 1 and 20' })
        .int('weeklyFreeLimit must be an integer')
        .min(1, 'weeklyFreeLimit must be between 1 and 20')
        .max(20, 'weeklyFreeLimit must be between 1 and 20')
        .optional(),
      workDays: stringListSchema.optional(),
      workingHours: z
        .string()
        .trim()
        .max(200, 'workingHours must not exceed 200 characters')
        .transform((val) => (val.length === 0 ? null : val))
        .nullable()
        .optional(),
      availableSlots: stringListSchema.optional(),
      supportsOnline: z
        .boolean({ invalid_type_error: 'supportsOnline must be a boolean' })
        .optional(),
      waitingTime: z
        .string()
        .trim()
        .max(100, 'waitingTime must not exceed 100 characters')
        .transform((val) => (val.length === 0 ? null : val))
        .nullable()
        .optional(),
    })
    .superRefine((data, ctx) => {
      if (Object.keys(data).length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: [],
          message: 'At least one field must be provided to update pricing and schedule',
        });
      }
    }),
});

export const portalListBookingsSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
    status: z.enum(BOOKING_STATUSES).optional(),
    todayOnly: z.enum(['true', 'false']).optional(),
    date: dateStringSchema.optional(),
  }),
});

export const portalUpdateBookingStatusSchema = z.object({
  params: z.object({
    bookingId: uuidParamSchema,
  }),
  body: z.object({
    status: z.enum(PORTAL_UPDATABLE_BOOKING_STATUSES, {
      required_error: 'status is required',
      invalid_type_error: 'status must be one of confirmed, completed, rejected',
    }),
  }),
});

export const portalListInquiriesSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
    answered: z.enum(['true', 'false']).optional(),
  }),
});

export const portalReplyInquirySchema = z.object({
  params: z.object({
    inquiryId: uuidParamSchema,
  }),
  body: z.object({
    doctorReply: z
      .string({
        required_error: 'doctorReply is required',
        invalid_type_error: 'doctorReply must be a string',
      })
      .trim()
      .min(1, 'doctorReply cannot be empty')
      .max(2000, 'doctorReply must not exceed 2000 characters'),
    suggestedBooking: z
      .boolean({ invalid_type_error: 'suggestedBooking must be a boolean' })
      .optional()
      .default(false),
  }),
});

export const portalListReviewsSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
  }),
});

export const portalPatientProfileSchema = z.object({
  params: z.object({
    patientId: uuidParamSchema,
  }),
});

// --- Patient Self Bookings & Inquiries Schemas ---

export const patientListBookingsSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
    status: z.enum(BOOKING_STATUSES).optional(),
  }),
});

export const patientCancelBookingSchema = z.object({
  params: z.object({
    bookingId: uuidParamSchema,
  }),
});

export const patientListInquiriesSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
  }),
});

// --- Directory & Interaction Schemas ---

export const listDoctorsSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
    search: z.string().trim().max(100).optional(),
    city: z.string().trim().max(100).optional(),
    specialization: z.string().trim().max(100).optional(),
    onlineOnly: z.enum(['true', 'false']).optional(),
    availableOnly: z.enum(['true', 'false']).optional(),
    offersFreeConsultation: z.enum(['true', 'false']).optional(),
    sort: z.enum(DOCTOR_SORT_OPTIONS).optional(),
  }),
});

export const doctorIdParamSchema = z.object({
  params: z.object({
    doctorId: uuidParamSchema,
  }),
});

export const createBookingSchema = z.object({
  params: z.object({
    doctorId: uuidParamSchema,
  }),
  body: z.object({
    mode: z.enum(CONSULTATION_MODES, {
      required_error: 'mode is required',
      invalid_type_error:
        'mode must be one of clinic, onlineVideo, onlineChat, freeConsultation',
    }),
    appointmentDate: dateStringSchema,
    timeSlot: z
      .string({
        required_error: 'timeSlot is required',
        invalid_type_error: 'timeSlot must be a string',
      })
      .trim()
      .min(1, 'timeSlot cannot be empty')
      .max(50, 'timeSlot must not exceed 50 characters'),
    patientNote: z
      .string()
      .trim()
      .max(1000, 'patientNote must not exceed 1000 characters')
      .transform((val) => (val.length === 0 ? null : val))
      .nullable()
      .optional(),
  }),
});

export const createReviewSchema = z.object({
  params: z.object({
    doctorId: uuidParamSchema,
  }),
  body: z.object({
    rating: z
      .number({
        required_error: 'rating is required',
        invalid_type_error: 'rating must be an integer between 1 and 5',
      })
      .int('rating must be an integer')
      .min(1, 'rating must be between 1 and 5')
      .max(5, 'rating must be between 1 and 5'),
    comment: z
      .string({
        required_error: 'comment is required',
        invalid_type_error: 'comment must be a string',
      })
      .trim()
      .min(1, 'comment cannot be empty')
      .max(1500, 'comment must not exceed 1500 characters'),
    reviewerName: z
      .string({ invalid_type_error: 'reviewerName must be a string' })
      .trim()
      .max(100, 'reviewerName must not exceed 100 characters')
      .transform((val) => (val.length === 0 ? null : val))
      .nullable()
      .optional(),
    tags: z
      .array(
        z
          .string({ invalid_type_error: 'Each tag must be a string' })
          .trim()
          .min(1, 'Tag cannot be empty')
          .max(60, 'Each tag must not exceed 60 characters')
      )
      .max(15, 'Cannot exceed 15 tags')
      .transform((items) => [...new Set(items)])
      .optional()
      .default([]),
  }),
});

export const toggleReviewHelpfulSchema = z.object({
  params: z.object({
    doctorId: uuidParamSchema,
    reviewId: uuidParamSchema,
  }),
});

export const createInquirySchema = z.object({
  params: z.object({
    doctorId: uuidParamSchema,
  }),
  body: z.object({
    question: z
      .string({
        required_error: 'question is required',
        invalid_type_error: 'question must be a string',
      })
      .trim()
      .min(1, 'question cannot be empty')
      .max(2000, 'question must not exceed 2000 characters'),
  }),
});

// --- Doctor-Patient Chat Schemas ---

export const listDoctorChatMessagesSchema = z.object({
  params: z.object({
    peerUserId: uuidParamSchema,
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

export const sendDoctorChatMessageSchema = z.object({
  params: z.object({
    peerUserId: uuidParamSchema,
  }),
  body: z.object({
    text: z
      .string({
        required_error: 'text is required',
        invalid_type_error: 'text must be a string',
      })
      .trim()
      .min(1, 'Message text cannot be empty')
      .max(2000, 'Message text must not exceed 2000 characters'),
  }),
});
