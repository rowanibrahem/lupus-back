import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../../config/prisma.js';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/apiError.js';
import { CITIES_BY_COUNTRY, isValidCityForCountry } from '../../constants/locations.js';
import {
  getExpiryDateFromDuration,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/jwt.js';
import { generateLinkingCode } from '../../utils/linkingCode.js';

const USER_WITH_PROFILE_INCLUDE = {
  patientProfile: {
    include: {
      familyMembers: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            },
          },
        },
      },
    },
  },
  doctorProfile: true,
  pharmacyProfile: true,
  familyProfile: {
    include: {
      linkedPatient: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
  },
  organizationProfile: true,
};

const ROLE_PROFILE_UPDATABLE_FIELDS = {
  PATIENT: [
    'birthDate',
    'gender',
    'diagnosisDate',
    'lupusType',
    'symptoms',
    'otherDiseases',
    'drugAllergies',
    'specialNeeds',
  ],
  DOCTOR: [
    'birthDate',
    'specialization',
    'academicDegree',
    'experienceYears',
    'availability',
    'consultationType',
    'workPlace',
    'workingHours',
    'fees',
    'bio',
    'clinicPrice',
    'onlineVideoPrice',
    'onlineChatPrice',
    'offersFreeConsultation',
    'weeklyFreeLimit',
  ],
  PHARMACY: [
    'pharmacyName',
    'contactNumber',
    'address',
    'workingHours',
    'hasDelivery',
    'deliveryFee',
  ],
  FAMILY: ['kinship', 'age', 'notifyMissedDose', 'notifyUpcomingTest'],
  ORGANIZATION: [
    'organizationName',
    'address',
    'contactNumber',
    'fieldOfWork',
    'websiteOrFacebookLink',
    'description',
  ],
};

const pickDefined = (source, keys) => {
  const result = {};
  for (const key of keys) {
    if (source[key] !== undefined) {
      result[key] = source[key];
    }
  }
  return result;
};

const hashResetCode = (code) => {
  return crypto.createHash('sha256').update(code).digest('hex');
};

const formatRoleProfile = (user) => {
  switch (user.role) {
    case 'PATIENT':
      return user.patientProfile ?? null;
    case 'DOCTOR':
      return user.doctorProfile ?? null;
    case 'PHARMACY':
      return user.pharmacyProfile ?? null;
    case 'FAMILY': {
      const fp = user.familyProfile;
      if (!fp) return null;
      return {
        id: fp.id,
        userId: fp.userId,
        kinship: fp.kinship,
        age: fp.age,
        linkedPatientId: fp.linkedPatientId,
        linkedAt: fp.linkedAt,
        notifyMissedDose: fp.notifyMissedDose,
        notifyUpcomingTest: fp.notifyUpcomingTest,
        createdAt: fp.createdAt,
        updatedAt: fp.updatedAt,
        linkedPatient: fp.linkedPatient
          ? {
              id: fp.linkedPatient.id,
              name: fp.linkedPatient.user?.name ?? null,
              lupusType: fp.linkedPatient.lupusType ?? null,
              linkingCode: fp.linkedPatient.linkingCode,
            }
          : null,
      };
    }
    case 'ORGANIZATION':
      return user.organizationProfile ?? null;
    default:
      return null;
  }
};

export const formatUserResponse = (user) => {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    country: user.country,
    city: user.city,
    bio: user.bio ?? null,
    profile: formatRoleProfile(user),
  };
};

const TRANSACTION_OPTIONS = {
  maxWait: 10000,
  timeout: 15000,
};

const generateUniquePatientLinkingCode = async () => {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = generateLinkingCode();
    const existing = await prisma.patientProfile.findUnique({
      where: { linkingCode: code },
      select: { id: true },
    });
    if (!existing) return code;
  }
  throw new Error('Failed to generate unique patient linking code');
};

const issueTokenPair = async (user, db = prisma) => {
  const payload = { sub: user.id, role: user.role };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  await db.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id,
      expiresAt: getExpiryDateFromDuration(env.jwtRefreshExpiresIn),
    },
  });

  return { accessToken, refreshToken };
};

/**
 * Shared registration flow across all 5 user roles.
 */
export const registerUserWithRole = async (role, input) => {
  const { name, email, phone, password, country, city, ...profileInput } = input;

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingUser) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, 12);

  let profileNestedCreate = {};

  if (role === 'PATIENT') {
    const linkingCode = await generateUniquePatientLinkingCode();
    profileNestedCreate = {
      patientProfile: {
        create: {
          birthDate: profileInput.birthDate,
          gender: profileInput.gender,
          diagnosisDate: profileInput.diagnosisDate,
          lupusType: profileInput.lupusType,
          symptoms: profileInput.symptoms,
          otherDiseases: profileInput.otherDiseases,
          drugAllergies: profileInput.drugAllergies,
          specialNeeds: profileInput.specialNeeds,
          linkingCode,
        },
      },
    };
  } else if (role === 'DOCTOR') {
    profileNestedCreate = {
      doctorProfile: {
        create: {
          birthDate: profileInput.birthDate,
          specialization: profileInput.specialization,
          academicDegree: profileInput.academicDegree,
          experienceYears: profileInput.experienceYears,
          availability: profileInput.availability,
          consultationType: profileInput.consultationType,
          workPlace: profileInput.workPlace,
          workingHours: profileInput.workingHours,
          fees: profileInput.fees,
          bio: profileInput.bio,
          clinicPrice: profileInput.clinicPrice ?? profileInput.fees ?? null,
          onlineVideoPrice: profileInput.onlineVideoPrice,
          onlineChatPrice: profileInput.onlineChatPrice,
          offersFreeConsultation: profileInput.offersFreeConsultation ?? false,
          weeklyFreeLimit: profileInput.weeklyFreeLimit ?? 0,
          weeklyFreeUsed: 0,
        },
      },
    };
  } else if (role === 'PHARMACY') {
    profileNestedCreate = {
      pharmacyProfile: {
        create: {
          pharmacyName: profileInput.pharmacyName,
          contactNumber: profileInput.contactNumber,
          address: profileInput.address,
          workingHours: profileInput.workingHours,
          hasDelivery: profileInput.hasDelivery ?? true,
          deliveryFee: profileInput.deliveryFee ?? 0,
        },
      },
    };
  } else if (role === 'FAMILY') {
    let linkedPatientId = null;
    let linkedAt = null;

    if (profileInput.linkingCode) {
      const patient = await prisma.patientProfile.findUnique({
        where: { linkingCode: profileInput.linkingCode },
        select: { id: true },
      });
      if (!patient) {
        throw ApiError.notFound('No patient found with the provided linking code');
      }
      linkedPatientId = patient.id;
      linkedAt = new Date();
    }

    profileNestedCreate = {
      familyProfile: {
        create: {
          kinship: profileInput.kinship,
          age: profileInput.age,
          linkedPatientId,
          linkedAt,
          notifyMissedDose: profileInput.notifyMissedDose ?? true,
          notifyUpcomingTest: profileInput.notifyUpcomingTest ?? true,
        },
      },
    };
  } else if (role === 'ORGANIZATION') {
    profileNestedCreate = {
      organizationProfile: {
        create: {
          organizationName: profileInput.organizationName,
          address: profileInput.address,
          contactNumber: profileInput.contactNumber,
          fieldOfWork: profileInput.fieldOfWork,
          websiteOrFacebookLink: profileInput.websiteOrFacebookLink,
          description: profileInput.description,
        },
      },
    };
  }

  const createdUser = await prisma.user.create({
    data: {
      name,
      email,
      phone,
      passwordHash,
      role,
      country,
      city,
      ...profileNestedCreate,
    },
    include: USER_WITH_PROFILE_INCLUDE,
  });

  const tokens = await issueTokenPair(createdUser);

  return {
    user: formatUserResponse(createdUser),
    tokens,
  };
};

export const loginUser = async ({ email, password }) => {
  const user = await prisma.user.findUnique({
    where: { email },
    include: USER_WITH_PROFILE_INCLUDE,
  });

  if (!user) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  if (!user.isActive) {
    throw ApiError.forbidden('Your account has been deactivated. Please contact support.');
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  const tokens = await issueTokenPair(user);

  return {
    user: formatUserResponse(user),
    tokens,
  };
};

export const refreshAuthTokens = async (refreshToken) => {
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw ApiError.unauthorized('Invalid or expired refresh token');
  }

  const storedToken = await prisma.refreshToken.findUnique({
    where: { token: refreshToken },
    include: {
      user: {
        select: {
          id: true,
          role: true,
          isActive: true,
        },
      },
    },
  });

  if (!storedToken || storedToken.revoked || storedToken.expiresAt < new Date()) {
    throw ApiError.unauthorized('Refresh token has been revoked or expired');
  }

  if (!storedToken.user || !storedToken.user.isActive || storedToken.user.id !== decoded.sub) {
    throw ApiError.unauthorized('User account is inactive or invalid');
  }

  const tokens = await prisma.$transaction(
    async (tx) => {
      await tx.refreshToken.update({
        where: { id: storedToken.id },
        data: { revoked: true },
      });

      return issueTokenPair(storedToken.user, tx);
    },
    TRANSACTION_OPTIONS
  );

  return { tokens };
};

export const logoutUser = async (refreshToken) => {
  const existing = await prisma.refreshToken.findUnique({
    where: { token: refreshToken },
    select: { id: true, revoked: true },
  });

  if (existing && !existing.revoked) {
    await prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revoked: true },
    });
  }
};

export const getCurrentUserProfile = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: USER_WITH_PROFILE_INCLUDE,
  });

  if (!user) {
    throw ApiError.notFound('User account not found');
  }

  return formatUserResponse(user);
};

export const updateCurrentUserProfile = async (userId, role, input) => {
  const userUpdates = pickDefined(input, ['name', 'phone', 'country', 'city', 'bio']);
  const rawProfileInput = {
    ...input,
    ...(input.profile || {}),
  };
  const allowedProfileFields = ROLE_PROFILE_UPDATABLE_FIELDS[role] || [];
  const profileUpdates = pickDefined(rawProfileInput, allowedProfileFields);

  if (Object.keys(userUpdates).length === 0 && Object.keys(profileUpdates).length === 0) {
    throw ApiError.badRequest('No valid fields provided for update');
  }

  if (userUpdates.city !== undefined || userUpdates.country !== undefined) {
    const existingUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { country: true, city: true },
    });

    if (!existingUser) {
      throw ApiError.notFound('User account not found');
    }

    const effectiveCountry = userUpdates.country ?? existingUser.country;

    if (userUpdates.city !== undefined) {
      if (!effectiveCountry) {
        throw ApiError.badRequest('Country is required when setting a city');
      }
      if (!isValidCityForCountry(effectiveCountry, userUpdates.city)) {
        const allowed = CITIES_BY_COUNTRY[effectiveCountry]?.join(', ') || '';
        throw ApiError.badRequest(
          `City "${userUpdates.city}" is not valid for country "${effectiveCountry}". Allowed cities: ${allowed}`
        );
      }
    } else if (
      userUpdates.country !== undefined &&
      existingUser.city &&
      !isValidCityForCountry(userUpdates.country, existingUser.city)
    ) {
      // Clear stale city when switching to a country where the previous city does not belong
      userUpdates.city = null;
    }
  }

  const updatedUser = await prisma.$transaction(
    async (tx) => {
      if (Object.keys(userUpdates).length > 0) {
        await tx.user.update({
          where: { id: userId },
          data: userUpdates,
        });
      }

      if (Object.keys(profileUpdates).length > 0) {
        const profileModelMap = {
          PATIENT: tx.patientProfile,
          DOCTOR: tx.doctorProfile,
          PHARMACY: tx.pharmacyProfile,
          FAMILY: tx.familyProfile,
          ORGANIZATION: tx.organizationProfile,
        };

        const profileDelegate = profileModelMap[role];
        if (profileDelegate) {
          await profileDelegate.update({
            where: { userId },
            data: profileUpdates,
          });
        }
      }

      return tx.user.findUnique({
        where: { id: userId },
        include: USER_WITH_PROFILE_INCLUDE,
      });
    },
    TRANSACTION_OPTIONS
  );

  return formatUserResponse(updatedUser);
};

export const changeUserPassword = async (userId, { currentPassword, newPassword }) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true },
  });

  if (!user) {
    throw ApiError.notFound('User account not found');
  }

  const isCurrentValid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isCurrentValid) {
    throw ApiError.badRequest('Current password is incorrect');
  }

  if (currentPassword === newPassword) {
    throw ApiError.badRequest('New password must be different from your current password');
  }

  const newPasswordHash = await bcrypt.hash(newPassword, 12);

  await prisma.$transaction(
    async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash: newPasswordHash },
      });

      await tx.refreshToken.updateMany({
        where: { userId, revoked: false },
        data: { revoked: true },
      });
    },
    TRANSACTION_OPTIONS
  );
};

export const forgotPassword = async (email) => {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, isActive: true },
  });

  if (!user || !user.isActive) {
    return null;
  }

  const resetCode = crypto.randomInt(100000, 1000000).toString();
  const codeHash = hashResetCode(resetCode);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await prisma.$transaction(
    async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: { userId: user.id, used: false },
        data: { used: true },
      });

      await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          codeHash,
          expiresAt,
        },
      });
    },
    TRANSACTION_OPTIONS
  );

  if (env.nodeEnv === 'development') {
    return { resetCode, expiresInMinutes: 15 };
  }

  return null;
};

export const resetPassword = async ({ email, code, newPassword }) => {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, isActive: true },
  });

  if (!user || !user.isActive) {
    throw ApiError.badRequest('Invalid or expired password reset code');
  }

  const codeHash = hashResetCode(code);
  const resetToken = await prisma.passwordResetToken.findFirst({
    where: {
      userId: user.id,
      codeHash,
      used: false,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!resetToken) {
    throw ApiError.badRequest('Invalid or expired password reset code');
  }

  const newPasswordHash = await bcrypt.hash(newPassword, 12);

  await prisma.$transaction(
    async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash: newPasswordHash },
      });

      await tx.passwordResetToken.update({
        where: { id: resetToken.id },
        data: { used: true },
      });

      await tx.refreshToken.updateMany({
        where: { userId: user.id, revoked: false },
        data: { revoked: true },
      });
    },
    TRANSACTION_OPTIONS
  );
};

export const linkFamilyToPatient = async (userId, linkingCode) => {
  const patient = await prisma.patientProfile.findUnique({
    where: { linkingCode },
    select: { id: true },
  });

  if (!patient) {
    throw ApiError.notFound('No patient found with the provided linking code');
  }

  await prisma.familyProfile.update({
    where: { userId },
    data: {
      linkedPatientId: patient.id,
      linkedAt: new Date(),
    },
  });

  return getCurrentUserProfile(userId);
};
