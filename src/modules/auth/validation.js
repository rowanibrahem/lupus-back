import { z } from 'zod';
import {
  CITIES_BY_COUNTRY,
  COUNTRY_CODES,
  GENDER_VALUES,
  LUPUS_TYPE_VALUES,
  isValidCityForCountry,
} from '../../constants/locations.js';

const validateRegisterCountryCity = (data, ctx) => {
  if (!data.city) return;

  if (!data.country) {
    ctx.addIssue({
      code: 'custom',
      path: ['country'],
      message: 'Country is required when city is provided',
    });
    return;
  }

  if (!isValidCityForCountry(data.country, data.city)) {
    const allowed = CITIES_BY_COUNTRY[data.country]?.join(', ') || '';
    ctx.addIssue({
      code: 'custom',
      path: ['city'],
      message: `City "${data.city}" is not valid for country "${data.country}". Allowed cities: ${allowed}`,
    });
  }
};

const baseRegisterSchema = z.object({
  name: z
    .string({ required_error: 'Name is required' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must not exceed 100 characters'),
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .email('Please provide a valid email address')
    .toLowerCase(),
  phone: z
    .string({ required_error: 'Phone number is required' })
    .trim()
    .min(6, 'Phone number must be at least 6 characters')
    .max(20, 'Phone number must not exceed 20 characters'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters')
    .max(100, 'Password must not exceed 100 characters'),
  country: z.enum(COUNTRY_CODES).optional(),
  city: z.string().trim().min(1, 'City cannot be empty').max(100).optional(),
});

export const registerPatientSchema = baseRegisterSchema
  .extend({
    birthDate: z.coerce.date({ invalid_type_error: 'Invalid birth date format' }).optional(),
    gender: z.enum(GENDER_VALUES).optional(),
    diagnosisDate: z.coerce.date({ invalid_type_error: 'Invalid diagnosis date format' }).optional(),
    lupusType: z.enum(LUPUS_TYPE_VALUES).optional(),
    symptoms: z.string().trim().max(1000).optional(),
    otherDiseases: z.string().trim().max(1000).optional(),
    drugAllergies: z.string().trim().max(1000).optional(),
    specialNeeds: z.string().trim().max(1000).optional(),
  })
  .superRefine(validateRegisterCountryCity);

export const registerDoctorSchema = baseRegisterSchema
  .extend({
    birthDate: z.coerce.date({ invalid_type_error: 'Invalid birth date format' }).optional(),
    specialization: z
      .string({ required_error: 'Specialization is required' })
      .trim()
      .min(2, 'Specialization must be at least 2 characters'),
    academicDegree: z
      .string({ required_error: 'Academic degree is required' })
      .trim()
      .min(2, 'Academic degree must be at least 2 characters'),
    experienceYears: z
      .union([z.number().int().min(0).max(80), z.string().trim().min(1).max(50)])
      .transform((val) => String(val))
      .optional(),
    availability: z.string().trim().max(255).optional(),
    consultationType: z.string().trim().max(100).optional(),
    workPlace: z.string().trim().max(255).optional(),
    workingHours: z.string().trim().max(255).optional(),
    fees: z.coerce.number().int('Fees must be an integer').min(0, 'Fees cannot be negative').optional(),
    bio: z.string().trim().max(2000).optional(),
    clinicPrice: z.coerce
      .number()
      .int('Clinic price must be an integer')
      .min(0, 'Clinic price cannot be negative')
      .optional(),
    onlineVideoPrice: z.coerce
      .number()
      .int('Online video price must be an integer')
      .min(0, 'Online video price cannot be negative')
      .optional(),
    onlineChatPrice: z.coerce
      .number()
      .int('Online chat price must be an integer')
      .min(0, 'Online chat price cannot be negative')
      .optional(),
    offersFreeConsultation: z.boolean().optional().default(false),
    weeklyFreeLimit: z.coerce
      .number()
      .int('Weekly free limit must be an integer')
      .min(0, 'Weekly free limit cannot be negative')
      .optional()
      .default(0),
  })
  .superRefine(validateRegisterCountryCity);

export const registerPharmacySchema = baseRegisterSchema
  .extend({
    pharmacyName: z
      .string({ required_error: 'Pharmacy name is required' })
      .trim()
      .min(2, 'Pharmacy name must be at least 2 characters'),
    contactNumber: z
      .string({ required_error: 'Contact number is required' })
      .trim()
      .min(6, 'Contact number must be at least 6 characters')
      .max(20, 'Contact number must not exceed 20 characters'),
    address: z
      .string({ required_error: 'Address is required' })
      .trim()
      .min(3, 'Address must be at least 3 characters'),
    workingHours: z.string().trim().max(255).optional(),
    hasDelivery: z.boolean().optional().default(true),
    deliveryFee: z.coerce
      .number()
      .min(0, 'Delivery fee cannot be negative')
      .optional()
      .default(0),
  })
  .superRefine(validateRegisterCountryCity);

export const registerFamilySchema = baseRegisterSchema
  .extend({
    kinship: z
      .string({ required_error: 'Kinship is required' })
      .trim()
      .min(2, 'Kinship must be at least 2 characters'),
    age: z.coerce
      .number()
      .int('Age must be an integer')
      .min(1, 'Age must be at least 1')
      .max(130, 'Age must be realistic')
      .optional(),
    linkingCode: z
      .string()
      .trim()
      .toUpperCase()
      .min(4, 'Linking code must be at least 4 characters')
      .optional(),
    notifyMissedDose: z.boolean().optional().default(true),
    notifyUpcomingTest: z.boolean().optional().default(true),
  })
  .superRefine(validateRegisterCountryCity);

export const registerOrganizationSchema = baseRegisterSchema
  .extend({
    organizationName: z
      .string({ required_error: 'Organization name is required' })
      .trim()
      .min(2, 'Organization name must be at least 2 characters'),
    address: z
      .string({ required_error: 'Address is required' })
      .trim()
      .min(3, 'Address must be at least 3 characters'),
    contactNumber: z
      .string({ required_error: 'Contact number is required' })
      .trim()
      .min(6, 'Contact number must be at least 6 characters')
      .max(20, 'Contact number must not exceed 20 characters'),
    fieldOfWork: z
      .string({ required_error: 'Field of work is required' })
      .trim()
      .min(2, 'Field of work must be at least 2 characters'),
    websiteOrFacebookLink: z.string().trim().max(500).optional(),
    description: z.string().trim().max(2000).optional(),
  })
  .superRefine(validateRegisterCountryCity);

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .email('Please provide a valid email address')
    .toLowerCase(),
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z
    .string({ required_error: 'Refresh token is required' })
    .min(1, 'Refresh token is required'),
});

export const logoutSchema = z.object({
  refreshToken: z
    .string({ required_error: 'Refresh token is required' })
    .min(1, 'Refresh token is required'),
});

export const linkPatientSchema = z.object({
  linkingCode: z
    .string({ required_error: 'Linking code is required' })
    .trim()
    .toUpperCase()
    .min(4, 'Please provide a valid patient linking code'),
});

export const forgotPasswordSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .email('Please provide a valid email address')
    .toLowerCase(),
});

export const resetPasswordSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .email('Please provide a valid email address')
    .toLowerCase(),
  code: z
    .string({ required_error: 'Reset code is required' })
    .trim()
    .regex(/^\d{6}$/, 'Reset code must be a 6-digit number'),
  newPassword: z
    .string({ required_error: 'New password is required' })
    .min(8, 'New password must be at least 8 characters')
    .max(100, 'New password must not exceed 100 characters'),
});

export const changePasswordSchema = z.object({
  currentPassword: z
    .string({ required_error: 'Current password is required' })
    .min(1, 'Current password is required'),
  newPassword: z
    .string({ required_error: 'New password is required' })
    .min(8, 'New password must be at least 8 characters')
    .max(100, 'New password must not exceed 100 characters'),
});

const profileUpdateFieldsSchema = z
  .object({
    // Patient
    birthDate: z.coerce.date({ invalid_type_error: 'Invalid birth date format' }).optional(),
    gender: z.enum(GENDER_VALUES).optional(),
    diagnosisDate: z.coerce.date({ invalid_type_error: 'Invalid diagnosis date format' }).optional(),
    lupusType: z.enum(LUPUS_TYPE_VALUES).optional(),
    symptoms: z.string().trim().max(1000).optional(),
    otherDiseases: z.string().trim().max(1000).optional(),
    drugAllergies: z.string().trim().max(1000).optional(),
    specialNeeds: z.string().trim().max(1000).optional(),
    // Doctor
    specialization: z.string().trim().min(2).optional(),
    academicDegree: z.string().trim().min(2).optional(),
    experienceYears: z
      .union([z.number().int().min(0).max(80), z.string().trim().min(1).max(50)])
      .transform((val) => String(val))
      .optional(),
    availability: z.string().trim().max(255).optional(),
    consultationType: z.string().trim().max(100).optional(),
    workPlace: z.string().trim().max(255).optional(),
    workingHours: z.string().trim().max(255).optional(),
    fees: z.coerce.number().int().min(0).optional(),
    bio: z.string().trim().max(2000).optional(),
    clinicPrice: z.coerce.number().int().min(0).optional(),
    onlineVideoPrice: z.coerce.number().int().min(0).optional(),
    onlineChatPrice: z.coerce.number().int().min(0).optional(),
    offersFreeConsultation: z.boolean().optional(),
    weeklyFreeLimit: z.coerce.number().int().min(0).optional(),
    // Pharmacy
    pharmacyName: z.string().trim().min(2).optional(),
    contactNumber: z.string().trim().min(6).max(20).optional(),
    address: z.string().trim().min(3).optional(),
    hasDelivery: z.boolean().optional(),
    deliveryFee: z.coerce.number().min(0).optional(),
    // Family
    kinship: z.string().trim().min(2).optional(),
    age: z.coerce.number().int().min(1).max(130).optional(),
    notifyMissedDose: z.boolean().optional(),
    notifyUpcomingTest: z.boolean().optional(),
    // Organization
    organizationName: z.string().trim().min(2).optional(),
    fieldOfWork: z.string().trim().min(2).optional(),
    websiteOrFacebookLink: z.string().trim().max(500).optional(),
    description: z.string().trim().max(2000).optional(),
  })
  .partial();

export const updateMeSchema = profileUpdateFieldsSchema
  .extend({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100).optional(),
    phone: z.string().trim().min(6, 'Phone number must be at least 6 characters').max(20).optional(),
    country: z.enum(COUNTRY_CODES).optional(),
    city: z.string().trim().min(1, 'City cannot be empty').max(100).optional(),
    bio: z.string().trim().max(300, 'Bio must not exceed 300 characters').optional(),
    profile: profileUpdateFieldsSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.country && data.city && !isValidCityForCountry(data.country, data.city)) {
      const allowed = CITIES_BY_COUNTRY[data.country]?.join(', ') || '';
      ctx.addIssue({
        code: 'custom',
        path: ['city'],
        message: `City "${data.city}" is not valid for country "${data.country}". Allowed cities: ${allowed}`,
      });
    }
    if (Object.keys(data).length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: [],
        message: 'At least one field must be provided to update',
      });
    }
  });
