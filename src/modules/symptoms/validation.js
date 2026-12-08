import { z } from 'zod';

export const SYMPTOM_TYPES = [
  'skinRash',
  'fever',
  'headache',
  'shortnessOfBreath',
  'fatigue',
  'jointPain',
  'swelling',
  'raynauds',
  'generalMalaise',
  'moodAnxiety',
  'mouthUlcers',
  'hairLoss',
  'sunSensitivity',
  'chestPain',
];

export const SYMPTOM_TRIGGERS = [
  'sunExposure',
  'stress',
  'poorSleep',
  'physicalExertion',
  'weatherChange',
  'missedMedication',
];

export const SYMPTOM_MEDICATION_ADHERENCE = ['yes', 'partial', 'no'];

export const REPORT_DAYS = [7, 30, 90];

const ISO_DATE_TIME_REGEX =
  /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})?)?$/;

const isValidCalendarDate = (str) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

const isValidYearMonth = (str) => {
  if (!/^\d{4}-\d{2}$/.test(str)) return false;
  const [, m] = str.split('-').map(Number);
  return m >= 1 && m <= 12;
};

const dateStringSchema = z
  .string()
  .trim()
  .refine(isValidCalendarDate, 'Date must be a valid calendar date in YYYY-MM-DD format');

const monthStringSchema = z
  .string()
  .trim()
  .refine(isValidYearMonth, 'month must be in YYYY-MM format with a valid month (01-12)');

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

const severitySchema = z
  .number({
    required_error: 'Severity is required',
    invalid_type_error: 'Severity must be an integer between 1 and 5',
  })
  .int('Severity must be an integer')
  .min(1, 'Severity must be between 1 and 5')
  .max(5, 'Severity must be between 1 and 5');

const symptomsSchema = z
  .array(z.enum(SYMPTOM_TYPES, { invalid_type_error: 'Invalid symptom type' }))
  .transform((items) => [...new Set(items)]);

const customSymptomsSchema = z
  .array(
    z
      .string({ invalid_type_error: 'Each custom symptom must be a string' })
      .trim()
      .max(100, 'Each custom symptom must not exceed 100 characters')
  )
  .max(30, 'Cannot exceed 30 custom symptoms')
  .transform((items) => [...new Set(items.filter(Boolean))]);

const triggersSchema = z
  .array(z.enum(SYMPTOM_TRIGGERS, { invalid_type_error: 'Invalid symptom trigger' }))
  .transform((items) => [...new Set(items)]);

const medicationAdherenceSchema = z.enum(SYMPTOM_MEDICATION_ADHERENCE, {
  invalid_type_error: 'medicationAdherence must be one of yes, partial, no',
});

const notesSchema = z
  .string()
  .trim()
  .max(2000, 'Notes must not exceed 2000 characters')
  .transform((val) => (val.length === 0 ? null : val))
  .nullable()
  .optional();

const reportDaysQuerySchema = z.object({
  days: z.coerce
    .number({ invalid_type_error: 'days must be 7, 30, or 90' })
    .int('days must be an integer')
    .refine((val) => REPORT_DAYS.includes(val), 'days must be one of 7, 30, or 90')
    .optional()
    .default(30),
});

export const listSymptomLogsSchema = z.object({
  query: z
    .object({
      date: dateStringSchema.optional(),
      from: dateStringSchema.optional(),
      to: dateStringSchema.optional(),
      minSeverity: z.coerce
        .number({ invalid_type_error: 'minSeverity must be an integer between 1 and 5' })
        .int('minSeverity must be an integer')
        .min(1, 'minSeverity must be between 1 and 5')
        .max(5, 'minSeverity must be between 1 and 5')
        .optional(),
      flareOnly: z.enum(['true', 'false']).optional(),
      symptom: z.enum(SYMPTOM_TYPES).optional(),
      trigger: z.enum(SYMPTOM_TRIGGERS).optional(),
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

export const symptomCalendarSchema = z.object({
  query: z.object({
    month: monthStringSchema.optional(),
  }),
});

export const symptomReportSchema = z.object({
  query: reportDaysQuerySchema,
});

export const patientSymptomReportSchema = z.object({
  params: z.object({
    patientId: uuidParamSchema,
  }),
  query: reportDaysQuerySchema,
});

export const symptomLogIdSchema = z.object({
  params: z.object({
    id: uuidParamSchema,
  }),
});

export const createSymptomLogSchema = z.object({
  body: z
    .object({
      dateTime: isoDateTimeNotFutureSchema.optional(),
      severity: severitySchema,
      symptoms: symptomsSchema.optional().default([]),
      customSymptoms: customSymptomsSchema.optional().default([]),
      triggers: triggersSchema.optional().default([]),
      medicationAdherence: medicationAdherenceSchema.optional().default('yes'),
      notes: notesSchema,
    })
    .superRefine((data, ctx) => {
      if (data.severity > 1 && data.symptoms.length === 0 && data.customSymptoms.length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['symptoms'],
          message: 'At least one symptom or custom symptom is required when severity is greater than 1',
        });
      }
    }),
});

export const updateSymptomLogSchema = z.object({
  params: z.object({
    id: uuidParamSchema,
  }),
  body: z
    .object({
      dateTime: isoDateTimeNotFutureSchema.optional(),
      severity: severitySchema.optional(),
      symptoms: symptomsSchema.optional(),
      customSymptoms: customSymptomsSchema.optional(),
      triggers: triggersSchema.optional(),
      medicationAdherence: medicationAdherenceSchema.optional(),
      notes: notesSchema,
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
