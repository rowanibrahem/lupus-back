import { z } from 'zod';

export const DIARY_MOODS = ['great', 'good', 'okay', 'sad', 'bad'];

export const DIARY_TAGS = [
  'sleep',
  'medication',
  'pain',
  'fatigue',
  'family',
  'work',
  'exercise',
  'food',
  'gratitude',
];

const ISO_DATE_TIME_REGEX =
  /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})?)?$/;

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

const isoDateTimeNotFutureSchema = z
  .string()
  .trim()
  .refine(
    (val) => ISO_DATE_TIME_REGEX.test(val) && !Number.isNaN(Date.parse(val)),
    'dateTime must be a valid ISO-8601 date-time string'
  )
  .transform((val) => new Date(val))
  .refine((date) => date.getTime() <= Date.now(), 'dateTime cannot be in the future');

const titleSchema = z
  .string()
  .trim()
  .max(200, 'Title must not exceed 200 characters')
  .transform((val) => (val.length === 0 ? null : val))
  .nullable()
  .optional();

const contentSchema = z
  .string({ required_error: 'Content is required' })
  .trim()
  .min(1, 'Content cannot be empty')
  .max(10000, 'Content must not exceed 10000 characters');

const tagsSchema = z
  .array(z.enum(DIARY_TAGS, { invalid_type_error: 'Invalid diary tag' }))
  .transform((tags) => [...new Set(tags)]);

const optionalSearchSchema = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
  z.string().trim().max(200, 'Search query must not exceed 200 characters').optional()
);

export const listDiaryEntriesSchema = z.object({
  query: z
    .object({
      mood: z.enum(DIARY_MOODS).optional(),
      tag: z.enum(DIARY_TAGS).optional(),
      favoritesOnly: z.enum(['true', 'false']).optional(),
      search: optionalSearchSchema,
      from: dateStringSchema.optional(),
      to: dateStringSchema.optional(),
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
    })
    .superRefine((q, ctx) => {
      if (q.from && q.to && q.to < q.from) {
        ctx.addIssue({
          code: 'custom',
          path: ['to'],
          message: 'to date must be greater than or equal to from date',
        });
      }
    }),
});

export const diaryEntryIdSchema = z.object({
  params: z.object({
    id: uuidParamSchema,
  }),
});

export const createDiaryEntrySchema = z.object({
  body: z.object({
    dateTime: isoDateTimeNotFutureSchema.optional(),
    mood: z.enum(DIARY_MOODS, { required_error: 'Mood is required' }),
    title: titleSchema,
    content: contentSchema,
    tags: tagsSchema.optional().default([]),
    isFavorite: z.boolean().optional().default(false),
  }),
});

export const updateDiaryEntrySchema = z.object({
  params: z.object({
    id: uuidParamSchema,
  }),
  body: z
    .object({
      dateTime: isoDateTimeNotFutureSchema.optional(),
      mood: z.enum(DIARY_MOODS).optional(),
      title: titleSchema,
      content: z
        .string()
        .trim()
        .min(1, 'Content cannot be empty')
        .max(10000, 'Content must not exceed 10000 characters')
        .optional(),
      tags: tagsSchema.optional(),
      isFavorite: z.boolean().optional(),
    })
    .superRefine((data, ctx) => {
      if (Object.keys(data).length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: [],
          message: 'At least one field must be provided to update',
        });
      }
    }),
});
