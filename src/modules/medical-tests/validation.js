import { z } from 'zod';
import { getLocalDateString } from './helpers.js';

export const MEDICAL_TEST_TYPES = ['oldTest', 'scheduledTest'];

export const RECURRENCE_OPTIONS = [
  'مرة واحدة',
  'أسبوعياً',
  'شهرياً',
  'كل 3 شهور',
  'سنوياً',
];

export const REMINDER_BEFORE_OPTIONS = [
  'قبل الموعد بيوم',
  'قبل الموعد بساعة',
  'قبل الموعد بـ 30 دقيقة',
  'قبل الموعد بـ 15 دقيقة',
  'في نفس الموعد',
  'بدون تنبيه',
];

const isValidCalendarDate = (str) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

const dateStringSchema = z
  .string({ required_error: 'Date is required' })
  .trim()
  .refine(isValidCalendarDate, 'Date must be a valid calendar date in YYYY-MM-DD format');

const uuidParamSchema = z.string().uuid('Invalid UUID format');

const testTimeSchema = z.object({
  hour: z.coerce
    .number({ invalid_type_error: 'Hour must be an integer' })
    .int('Hour must be an integer')
    .min(0, 'Hour must be between 0 and 23')
    .max(23, 'Hour must be between 0 and 23'),
  minute: z.coerce
    .number({ invalid_type_error: 'Minute must be an integer' })
    .int('Minute must be an integer')
    .min(0, 'Minute must be between 0 and 59')
    .max(59, 'Minute must be between 0 and 59'),
});

const emptyStringToNull = (maxLen) =>
  z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? null : val),
    z.string().trim().max(maxLen).nullable().optional()
  );

export const listMedicalTestsSchema = z.object({
  query: z.object({
    type: z.enum(MEDICAL_TEST_TYPES).optional(),
  }),
});

export const getMedicalTestByIdSchema = z.object({
  params: z.object({
    id: uuidParamSchema,
  }),
});

export const createOldTestSchema = z.object({
  body: z.object({
    testName: z
      .string({ required_error: 'Test name is required' })
      .trim()
      .min(1, 'Test name cannot be empty')
      .max(200, 'Test name must not exceed 200 characters'),
    date: dateStringSchema.refine(
      (dateStr) => dateStr <= getLocalDateString(new Date()),
      'Date for an old test cannot be in the future'
    ),
    doctorName: emptyStringToNull(200),
    notes: emptyStringToNull(2000),
  }),
});

export const createScheduledTestSchema = z.object({
  body: z.object({
    testName: z
      .string({ required_error: 'Test name is required' })
      .trim()
      .min(1, 'Test name cannot be empty')
      .max(200, 'Test name must not exceed 200 characters'),
    date: dateStringSchema,
    time: testTimeSchema,
    recurrence: z.enum(RECURRENCE_OPTIONS).nullable().optional(),
    location: z.string().trim().max(300).nullable().optional(),
    reminderBefore: z.enum(REMINDER_BEFORE_OPTIONS).nullable().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
  }),
});

export const updateMedicalTestSchema = z.object({
  params: z.object({
    id: uuidParamSchema,
  }),
  body: z
    .object({
      testName: z.string().trim().min(1, 'Test name cannot be empty').max(200).optional(),
      doctorName: z.string().trim().max(200).nullable().optional(),
      location: z.string().trim().max(300).nullable().optional(),
      recurrence: z.enum(RECURRENCE_OPTIONS).nullable().optional(),
      reminderBefore: z.enum(REMINDER_BEFORE_OPTIONS).nullable().optional(),
      notes: z.string().trim().max(2000).nullable().optional(),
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

export const rescheduleMedicalTestSchema = z.object({
  params: z.object({
    id: uuidParamSchema,
  }),
  body: z.object({
    date: dateStringSchema,
    time: testTimeSchema,
    reminderBefore: z.enum(REMINDER_BEFORE_OPTIONS).nullable().optional(),
  }),
});

export const completeMedicalTestSchema = z.object({
  params: z.object({
    id: uuidParamSchema,
  }),
});

export const uploadMedicalTestFilesSchema = z.object({
  params: z.object({
    id: uuidParamSchema,
  }),
});

export const deleteMedicalTestFileSchema = z.object({
  params: z.object({
    id: uuidParamSchema,
    fileId: uuidParamSchema,
  }),
});

export const deleteMedicalTestSchema = z.object({
  params: z.object({
    id: uuidParamSchema,
  }),
});

export const getPatientMedicalTestsSchema = z.object({
  params: z.object({
    patientId: uuidParamSchema,
  }),
  query: z.object({
    type: z.enum(MEDICAL_TEST_TYPES).optional(),
  }),
});
