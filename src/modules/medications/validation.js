import { z } from 'zod';

export const MEDICATION_FREQUENCIES = ['daily', 'everyOtherDay', 'weekly', 'asNeeded'];

export const QUANTITY_UNITS = ['قرص', 'كبسولة', 'مل', 'حقنة'];

export const MEAL_TIMINGS = [
  'قبل الفطار',
  'بعد الفطار',
  'قبل الغداء',
  'بعد الغداء',
  'قبل العشاء',
  'بعد العشاء',
  'قبل النوم',
  'في أي وقت',
];

export const REMINDER_BEFORE_OPTIONS = [10, 15, 30, 60];
export const REPEAT_REMINDER_OPTIONS = [15, 30, 60];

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

const monthStringSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be in YYYY-MM format');

const uuidParamSchema = z.string().uuid('Invalid UUID format');

const doseTimeSchema = z.object({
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

const phaseSchema = z
  .object({
    startDate: dateStringSchema,
    endDate: dateStringSchema.nullable().optional(),
    dosage: z
      .string({ required_error: 'Dosage is required' })
      .trim()
      .min(1, 'Dosage cannot be empty')
      .max(100, 'Dosage must not exceed 100 characters'),
    quantityCount: z.coerce
      .number({ invalid_type_error: 'Quantity count must be a number' })
      .positive('Quantity count must be greater than 0')
      .max(1000, 'Quantity count is too large'),
    quantityUnit: z.enum(QUANTITY_UNITS).optional().default('قرص'),
    frequency: z.enum(MEDICATION_FREQUENCIES).optional().default('daily'),
    doseTimes: z
      .array(doseTimeSchema, { required_error: 'Dose times are required' })
      .min(1, 'At least one dose time is required')
      .max(24, 'Cannot exceed 24 dose times per day'),
    mealTiming: z.enum(MEAL_TIMINGS).optional().default('قبل الفطار'),
  })
  .superRefine((phase, ctx) => {
    if (phase.endDate && phase.endDate < phase.startDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'endDate must be greater than or equal to startDate',
      });
    }
  });

const reminderBeforeSchema = z.coerce
  .number({ invalid_type_error: 'reminderBeforeMinutes must be a number' })
  .int()
  .refine(
    (val) => REMINDER_BEFORE_OPTIONS.includes(val),
    `reminderBeforeMinutes must be one of: ${REMINDER_BEFORE_OPTIONS.join(', ')}`
  );

const repeatReminderSchema = z.coerce
  .number({ invalid_type_error: 'repeatReminderEveryMinutes must be a number' })
  .int()
  .refine(
    (val) => REPEAT_REMINDER_OPTIONS.includes(val),
    `repeatReminderEveryMinutes must be one of: ${REPEAT_REMINDER_OPTIONS.join(', ')}`
  );

export const createMedicationBodySchema = z.object({
  name: z
    .string({ required_error: 'Medication name is required' })
    .trim()
    .min(1, 'Medication name cannot be empty')
    .max(200, 'Medication name must not exceed 200 characters'),
  scientificName: z.string().trim().max(200).nullable().optional(),
  reminderBeforeMinutes: reminderBeforeSchema.optional().default(15),
  repeatReminderEveryMinutes: repeatReminderSchema.optional().default(15),
  notes: z.string().trim().max(2000).nullable().optional(),
  phases: z
    .array(phaseSchema, { required_error: 'Phases are required' })
    .min(1, 'At least one medication phase is required'),
});

export const createMedicationSchema = z.object({
  body: createMedicationBodySchema,
});

export const listMedicationsSchema = z.object({
  query: z
    .object({
      date: dateStringSchema.optional(),
      from: dateStringSchema.optional(),
      to: dateStringSchema.optional(),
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

export const adherenceQuerySchema = z.object({
  query: z.object({
    range: z.enum(['week', 'month']).optional().default('week'),
    date: dateStringSchema.optional(),
  }),
});

export const getMedicationByIdSchema = z.object({
  params: z.object({
    id: uuidParamSchema,
  }),
  query: z.object({
    month: monthStringSchema.optional(),
    date: dateStringSchema.optional(),
  }),
});

export const updateMedicationSchema = z.object({
  params: z.object({
    id: uuidParamSchema,
  }),
  body: z
    .object({
      name: z.string().trim().min(1, 'Medication name cannot be empty').max(200).optional(),
      scientificName: z.string().trim().max(200).nullable().optional(),
      reminderBeforeMinutes: reminderBeforeSchema.optional(),
      repeatReminderEveryMinutes: repeatReminderSchema.optional(),
      notes: z.string().trim().max(2000).nullable().optional(),
      phases: z.array(phaseSchema).min(1, 'At least one medication phase is required').optional(),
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

export const deleteMedicationSchema = z.object({
  params: z.object({
    id: uuidParamSchema,
  }),
});

export const checkDoseSchema = z.object({
  params: z.object({
    id: uuidParamSchema,
  }),
  body: z.object({
    date: dateStringSchema,
    timeIndex: z.coerce
      .number({ invalid_type_error: 'timeIndex must be an integer' })
      .int('timeIndex must be an integer')
      .min(0, 'timeIndex must be 0 or greater'),
  }),
});

export const uncheckDoseSchema = z
  .object({
    params: z.object({
      id: uuidParamSchema,
    }),
    query: z
      .object({
        date: dateStringSchema.optional(),
        timeIndex: z.coerce.number().int().min(0).optional(),
      })
      .optional(),
    body: z
      .object({
        date: dateStringSchema.optional(),
        timeIndex: z.coerce.number().int().min(0).optional(),
      })
      .optional(),
  })
  .superRefine((reqData, ctx) => {
    const date = reqData.query?.date ?? reqData.body?.date;
    const timeIndex = reqData.query?.timeIndex ?? reqData.body?.timeIndex;

    if (!date) {
      ctx.addIssue({
        code: 'custom',
        path: ['date'],
        message: 'date (YYYY-MM-DD) is required in query or body',
      });
    }
    if (timeIndex === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['timeIndex'],
        message: 'timeIndex (integer >= 0) is required in query or body',
      });
    }
  });

export const getPatientMedicationsSchema = z.object({
  params: z.object({
    patientId: uuidParamSchema,
  }),
  query: z.object({
    date: dateStringSchema.optional(),
    range: z.enum(['week', 'month']).optional().default('week'),
  }),
});

export const doctorCreateMedicationSchema = z.object({
  params: z.object({
    patientId: uuidParamSchema,
  }),
  body: createMedicationBodySchema,
});
