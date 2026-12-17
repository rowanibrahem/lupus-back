import { z } from 'zod';

const uuidParamSchema = z.string().uuid('Invalid UUID format');

const volunteerRoleEnum = z.enum(['therapist', 'audioCreator']);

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

const optionalBoolQuery = z
  .enum(['true', 'false'])
  .optional()
  .transform((val) => (val === undefined ? undefined : val === 'true'));

export const applyVolunteerSchema = z.object({
  body: z.object({
    volunteerRole: volunteerRoleEnum,
    bio: z
      .string({
        required_error: 'bio is required',
        invalid_type_error: 'bio must be a string',
      })
      .trim()
      .min(5, 'Bio must be at least 5 characters')
      .max(1500, 'Bio must not exceed 1500 characters'),
    phone: z
      .string({
        required_error: 'phone is required',
        invalid_type_error: 'phone must be a string',
      })
      .trim()
      .min(6, 'Phone must be at least 6 characters')
      .max(30, 'Phone must not exceed 30 characters'),
    email: z
      .string({
        required_error: 'email is required',
        invalid_type_error: 'email must be a string',
      })
      .trim()
      .email('Invalid email format'),
  }),
});

export const sessionIdParamSchema = z.object({
  params: z.object({
    sessionId: uuidParamSchema,
  }),
});

export const audioIdParamSchema = z.object({
  params: z.object({
    audioId: uuidParamSchema,
  }),
});

export const listGroupSessionsSchema = z.object({
  query: z.object({
    ...buildPaginationQuery(20),
    liveOnly: optionalBoolQuery,
    isFree: optionalBoolQuery,
    mine: optionalBoolQuery,
  }),
});

export const createGroupSessionSchema = z.object({
  body: z.object({
    title: z
      .string({
        required_error: 'title is required',
        invalid_type_error: 'title must be a string',
      })
      .trim()
      .min(1, 'Session title cannot be empty')
      .max(200, 'Session title must not exceed 200 characters'),
    description: z
      .string({
        required_error: 'description is required',
        invalid_type_error: 'description must be a string',
      })
      .trim()
      .min(1, 'Session description cannot be empty')
      .max(2000, 'Session description must not exceed 2000 characters'),
    hostName: z.string().trim().min(1).max(120).optional(),
    scheduledAt: z
      .string()
      .datetime({ message: 'scheduledAt must be a valid ISO-8601 date-time string' })
      .optional(),
    scheduleLabel: z.string().trim().min(1).max(100).optional(),
    durationMinutes: z.coerce
      .number({ invalid_type_error: 'durationMinutes must be an integer' })
      .int('durationMinutes must be an integer')
      .min(10, 'durationMinutes must be at least 10')
      .max(180, 'durationMinutes must not exceed 180')
      .optional()
      .default(45),
    capacity: z.coerce
      .number({ invalid_type_error: 'capacity must be an integer' })
      .int('capacity must be an integer')
      .min(2, 'capacity must be at least 2')
      .max(500, 'capacity must not exceed 500')
      .optional()
      .nullable(),
    isFree: z.boolean().optional().default(true),
    isVideo: z.boolean().optional().default(false),
    isLive: z.boolean().optional().default(false),
  }),
});

export const toggleLiveSchema = z.object({
  params: z.object({
    sessionId: uuidParamSchema,
  }),
  body: z.object({
    isLive: z.boolean({
      required_error: 'isLive is required',
      invalid_type_error: 'isLive must be a boolean',
    }),
  }),
});

export const listAudioSessionsSchema = z.object({
  query: z.object({
    ...buildPaginationQuery(20),
    category: z.string().trim().max(100).optional(),
    search: z.string().trim().max(100).optional(),
  }),
});

export const createAudioSessionSchema = z.object({
  body: z.object({
    title: z
      .string({
        required_error: 'title is required',
        invalid_type_error: 'title must be a string',
      })
      .trim()
      .min(1, 'Audio session title cannot be empty')
      .max(200, 'Audio session title must not exceed 200 characters'),
    description: z.string().trim().max(2000).optional(),
    category: z.string().trim().max(100).optional(),
    durationMinutes: z.coerce
      .number({ invalid_type_error: 'durationMinutes must be an integer' })
      .int('durationMinutes must be an integer')
      .min(1, 'durationMinutes must be at least 1')
      .max(180, 'durationMinutes must not exceed 180')
      .optional()
      .default(10),
    speakerName: z.string().trim().min(1).max(120).optional(),
    audioUrl: z.string().trim().url('audioUrl must be a valid URL').optional(),
  }),
});
