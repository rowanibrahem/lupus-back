import { z } from 'zod';

const buildPaginationQuery = (defaultLimit = 20) => ({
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
    .default(defaultLimit),
});

export const updateAlertsSchema = z.object({
  body: z
    .object({
      notifyMissedDose: z.boolean().optional(),
      notifyUpcomingTest: z.boolean().optional(),
    })
    .refine(
      (data) => data.notifyMissedDose !== undefined || data.notifyUpcomingTest !== undefined,
      {
        message: 'At least one alert setting (notifyMissedDose or notifyUpcomingTest) must be provided',
      }
    ),
});

export const createEncouragementSchema = z.object({
  body: z.object({
    text: z
      .string({ required_error: 'Encouragement text is required' })
      .trim()
      .min(1, 'Encouragement text is required')
      .max(500, 'Encouragement text must not exceed 500 characters'),
  }),
});

export const listEncouragementsSchema = z.object({
  query: z.object({
    ...buildPaginationQuery(20),
  }),
});

export const listTestsSchema = z.object({
  query: z.object({
    ...buildPaginationQuery(20),
  }),
});

export const messageIdParamSchema = z.object({
  params: z.object({
    messageId: z.string().uuid('Invalid messageId UUID format'),
  }),
});
