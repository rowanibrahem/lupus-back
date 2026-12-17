import { z } from 'zod';

export const DONATION_PAYMENT_METHODS = ['creditCard', 'vodafoneCash'];
export const DONATION_ITEM_CATEGORIES = ['medicine', 'medicalSupplies', 'other'];
export const CONTRIBUTION_STATUSES = ['available', 'delivered'];
export const MEDICAL_CASE_TYPES = ['medicine', 'bloodDonation'];
export const CASE_URGENCIES = ['urgent', 'normal'];

const uuidSchema = z.string().uuid('Invalid UUID format');

const optionalNonEmptyString = (minLen, maxLen, fieldName) =>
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
// A) Organization Portal Schemas
// ============================================================================

export const updatePortalProfileSchema = z.object({
  body: z
    .object({
      organizationName: optionalNonEmptyString(2, 150, 'organizationName').optional(),
      description: z
        .string({ invalid_type_error: 'description must be a string' })
        .trim()
        .max(2000, 'description must not exceed 2000 characters')
        .nullable()
        .optional(),
      address: optionalNonEmptyString(2, 255, 'address').optional(),
      contactNumber: optionalNonEmptyString(5, 30, 'contactNumber').optional(),
      fieldOfWork: optionalNonEmptyString(2, 150, 'fieldOfWork').optional(),
      websiteOrFacebookLink: z
        .string({ invalid_type_error: 'websiteOrFacebookLink must be a string' })
        .trim()
        .max(500, 'websiteOrFacebookLink must not exceed 500 characters')
        .nullable()
        .optional(),
      availableServices: z
        .array(
          z
            .string({ invalid_type_error: 'Each service must be a string' })
            .trim()
            .min(1, 'Service cannot be empty')
            .max(100, 'Service must not exceed 100 characters')
        )
        .max(20, 'Too many services')
        .transform((items) => [...new Set(items)])
        .optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided to update profile',
    }),
});

export const createFinancialCaseSchema = z.object({
  body: z.object({
    title: optionalNonEmptyString(2, 200, 'title'),
    description: optionalNonEmptyString(5, 2000, 'description'),
    targetAmount: z.coerce
      .number({
        required_error: 'targetAmount is required',
        invalid_type_error: 'targetAmount must be a positive number',
      })
      .positive('targetAmount must be greater than 0')
      .max(100_000_000, 'targetAmount is too large'),
  }),
});

export const caseIdParamSchema = z.object({
  params: z.object({
    caseId: uuidSchema,
  }),
});

export const createPortalMedicalCaseSchema = z.object({
  body: z.object({
    title: optionalNonEmptyString(2, 200, 'title'),
    description: optionalNonEmptyString(5, 2000, 'description'),
    caseType: z.enum(MEDICAL_CASE_TYPES, {
      required_error: 'caseType is required',
      invalid_type_error: 'caseType must be medicine or bloodDonation',
    }),
    urgency: z
      .enum(CASE_URGENCIES, {
        invalid_type_error: 'urgency must be urgent or normal',
      })
      .optional()
      .default('urgent'),
    phone: optionalNonEmptyString(5, 30, 'phone'),
    location: z.string().trim().max(255).nullable().optional(),
    customQuickMessage: z.string().trim().max(500).nullable().optional(),
  }),
});

export const listPortalReceiptsSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
  }),
});

// ============================================================================
// B) Financial Cases, Donations, Medical Cases & Contributions Schemas
// ============================================================================

export const listFinancialCasesSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
    organizationId: uuidSchema.optional(),
    onlyActive: optionalQueryBool,
  }),
});

export const donateToCaseSchema = z.object({
  params: z.object({
    caseId: uuidSchema,
  }),
  body: z.object({
    amount: z
      .number({
        required_error: 'amount is required',
        invalid_type_error: 'amount must be a positive number',
      })
      .positive('Donation amount must be greater than 0')
      .max(10_000_000, 'Donation amount is too large'),
    method: z.enum(DONATION_PAYMENT_METHODS, {
      required_error: 'method is required',
      invalid_type_error: 'method must be creditCard or vodafoneCash',
    }),
  }),
});

export const listMyDonationsSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
  }),
});

export const listMedicalCasesSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
    caseType: z.enum(MEDICAL_CASE_TYPES).optional(),
    urgency: z.enum(CASE_URGENCIES).optional(),
    organizationId: uuidSchema.optional(),
    search: z.string().trim().max(150).optional(),
  }),
});

export const createMedicalCaseSchema = z.object({
  body: z.object({
    title: optionalNonEmptyString(2, 200, 'title'),
    description: optionalNonEmptyString(5, 2000, 'description'),
    caseType: z.enum(MEDICAL_CASE_TYPES, {
      required_error: 'caseType is required',
      invalid_type_error: 'caseType must be medicine or bloodDonation',
    }),
    urgency: z
      .enum(CASE_URGENCIES, {
        invalid_type_error: 'urgency must be urgent or normal',
      })
      .optional()
      .default('urgent'),
    phone: optionalNonEmptyString(5, 30, 'phone'),
    location: z.string().trim().max(255).nullable().optional(),
    customQuickMessage: z.string().trim().max(500).nullable().optional(),
    organizationId: uuidSchema.nullable().optional(),
  }),
});

export const listContributionsSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
    category: z.enum(DONATION_ITEM_CATEGORIES).optional(),
    status: z.enum(CONTRIBUTION_STATUSES).optional(),
    organizationId: uuidSchema.optional(),
    search: z.string().trim().max(150).optional(),
  }),
});

export const createContributionSchema = z.object({
  body: z.object({
    title: optionalNonEmptyString(2, 200, 'title'),
    description: optionalNonEmptyString(5, 2000, 'description'),
    phone: optionalNonEmptyString(5, 30, 'phone'),
    category: z
      .enum(DONATION_ITEM_CATEGORIES, {
        invalid_type_error: 'category must be medicine, medicalSupplies, or other',
      })
      .optional()
      .default('medicine'),
    itemName: z.string().trim().max(150).nullable().optional(),
    quantity: z.string().trim().max(100).nullable().optional(),
    expiryDate: z.string().trim().max(50).nullable().optional(),
    location: z.string().trim().max(255).nullable().optional(),
    organizationId: uuidSchema.nullable().optional(),
  }),
});

export const contributionIdParamSchema = z.object({
  params: z.object({
    contributionId: uuidSchema,
  }),
});

// ============================================================================
// C) Charity-Donor Chat Schemas
// ============================================================================

export const listCharityChatMessagesSchema = z.object({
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

export const sendCharityChatMessageSchema = z.object({
  params: z.object({
    peerUserId: uuidSchema,
  }),
  body: z.object({
    text: z
      .string()
      .trim()
      .max(2000, 'Message text must not exceed 2000 characters')
      .optional(),
    contextType: z.enum(['contribution', 'medicalCase']).optional(),
    contextId: uuidSchema.optional(),
  }),
});

// ============================================================================
// D) Organizations Directory Schemas
// ============================================================================

export const listCommunitiesSchema = z.object({
  query: z.object({
    ...paginationQueryShape,
    search: z.string().trim().max(150).optional(),
    fieldOfWork: z.string().trim().max(150).optional(),
  }),
});

export const organizationIdParamSchema = z.object({
  params: z.object({
    organizationId: uuidSchema,
  }),
});
