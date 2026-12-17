import { prisma } from '../../config/prisma.js';
import { emitToUser, isUserOnline } from '../../config/socket.js';
import { notifyUser } from '../notifications/notificationDispatcher.js';
import { ApiError } from '../../utils/apiError.js';
import { formatLastMessage } from '../friends/helpers.js';
import { formatMedication } from '../medications/helpers.js';
import { formatMedicalTest } from '../medical-tests/helpers.js';
import { formatSymptomLog, toLocalDateString } from '../symptoms/helpers.js';
import {
  addDaysToDateString,
  calculateAge,
  calculateBookingPriceEgp,
  computeRatingStats,
  formatBooking,
  formatDoctorChatMessage,
  formatDoctorChatPeer,
  formatDoctorSummary,
  formatInquiry,
  formatPricingSchedule,
  formatReview,
  getCurrentWeekSatToFriRange,
  getLocalDateString,
  parseDateOnly,
  parseExperienceYears,
  roundTo1Decimal,
  toDateString,
} from './helpers.js';

const DOCTOR_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  country: true,
  city: true,
};

const buildPagination = (page, limit, total) => {
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
  };
};

const getDoctorProfileByUserId = async (userId) => {
  const doctor = await prisma.doctorProfile.findUnique({
    where: { userId },
    include: {
      user: { select: DOCTOR_USER_SELECT },
    },
  });
  if (!doctor) {
    throw ApiError.notFound('Doctor profile not found');
  }
  return doctor;
};

const getPatientProfileByUserId = async (userId) => {
  const patient = await prisma.patientProfile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!patient) {
    throw ApiError.notFound('Patient profile not found');
  }
  return patient;
};

const getDoctorByIdOrThrow = async (doctorId) => {
  const doctor = await prisma.doctorProfile.findUnique({
    where: { id: doctorId },
    include: {
      user: { select: DOCTOR_USER_SELECT },
    },
  });
  if (!doctor) {
    throw ApiError.notFound('Doctor not found');
  }
  return doctor;
};

/**
 * Dynamically counts freeConsultation bookings for a doctor in the current Sat-Fri week
 * excluding rejected and cancelled bookings.
 */
const getWeeklyFreeUsedForDoctor = async (doctorId, todayStr = getLocalDateString()) => {
  const { startDate, endDate } = getCurrentWeekSatToFriRange(todayStr);
  return prisma.doctorBooking.count({
    where: {
      doctorId,
      mode: 'freeConsultation',
      status: { notIn: ['rejected', 'cancelled'] },
      appointmentDate: {
        gte: startDate,
        lte: endDate,
      },
    },
  });
};

const getWeeklyFreeUsedMap = async (doctorIds, todayStr = getLocalDateString()) => {
  const map = new Map();
  if (!doctorIds.length) return map;

  const { startDate, endDate } = getCurrentWeekSatToFriRange(todayStr);
  const grouped = await prisma.doctorBooking.groupBy({
    by: ['doctorId'],
    where: {
      doctorId: { in: doctorIds },
      mode: 'freeConsultation',
      status: { notIn: ['rejected', 'cancelled'] },
      appointmentDate: {
        gte: startDate,
        lte: endDate,
      },
    },
    _count: { _all: true },
  });

  for (const row of grouped) {
    map.set(row.doctorId, row._count._all);
  }
  return map;
};

const getRatingStatsMap = async (doctorIds) => {
  const map = new Map();
  if (!doctorIds.length) return map;

  const reviews = await prisma.doctorReview.findMany({
    where: { doctorId: { in: doctorIds } },
    select: { doctorId: true, rating: true },
  });

  const grouped = new Map();
  for (const rev of reviews) {
    const list = grouped.get(rev.doctorId) || [];
    list.push(rev);
    grouped.set(rev.doctorId, list);
  }

  for (const id of doctorIds) {
    map.set(id, computeRatingStats(grouped.get(id) || []));
  }
  return map;
};

// ============================================================================
// A) Doctor Portal Services (DOCTOR role)
// ============================================================================

export const getPortalDashboard = async (userId) => {
  const doctor = await getDoctorProfileByUserId(userId);
  const todayStr = getLocalDateString();
  const todayDate = parseDateOnly(todayStr);

  const [todayBookings, pendingBookingsCount, pendingInquiriesCount, reviews, weeklyFreeUsed] =
    await Promise.all([
      prisma.doctorBooking.findMany({
        where: {
          doctorId: doctor.id,
          appointmentDate: todayDate,
        },
        include: {
          patient: {
            include: {
              user: { select: { name: true, city: true } },
            },
          },
        },
        orderBy: [{ createdAt: 'asc' }],
      }),
      prisma.doctorBooking.count({
        where: {
          doctorId: doctor.id,
          status: 'pending',
        },
      }),
      prisma.doctorInquiry.count({
        where: {
          doctorId: doctor.id,
          doctorReply: null,
        },
      }),
      prisma.doctorReview.findMany({
        where: { doctorId: doctor.id },
        select: { rating: true },
      }),
      getWeeklyFreeUsedForDoctor(doctor.id, todayStr),
    ]);

  const ratingStats = computeRatingStats(reviews);

  return {
    isAvailable: Boolean(doctor.isAvailable),
    todayBookingsCount: todayBookings.length,
    pendingBookingsCount,
    pendingInquiriesCount,
    averageRating: ratingStats.averageRating,
    reviewsCount: ratingStats.reviewsCount,
    pricingSchedule: formatPricingSchedule(doctor, weeklyFreeUsed),
    todayBookings: todayBookings.map((b) => formatBooking(b, todayStr)),
  };
};

export const updatePortalAvailability = async (userId, payload) => {
  const doctor = await getDoctorProfileByUserId(userId);

  const updated = await prisma.doctorProfile.update({
    where: { id: doctor.id },
    data: { isAvailable: payload.isAvailable },
    select: { id: true, isAvailable: true },
  });

  return {
    isAvailable: updated.isAvailable,
  };
};

export const updatePortalPricingSchedule = async (userId, payload) => {
  const doctor = await getDoctorProfileByUserId(userId);

  const updateData = {};
  if (payload.clinicPrice !== undefined) updateData.clinicPrice = payload.clinicPrice;
  if (payload.onlineVideoPrice !== undefined) updateData.onlineVideoPrice = payload.onlineVideoPrice;
  if (payload.onlineChatPrice !== undefined) updateData.onlineChatPrice = payload.onlineChatPrice;
  if (payload.offersFreeConsultation !== undefined) {
    updateData.offersFreeConsultation = payload.offersFreeConsultation;
  }
  if (payload.weeklyFreeLimit !== undefined) updateData.weeklyFreeLimit = payload.weeklyFreeLimit;
  if (payload.workDays !== undefined) updateData.workDays = payload.workDays;
  if (payload.workingHours !== undefined) updateData.workingHours = payload.workingHours;
  if (payload.availableSlots !== undefined) updateData.availableSlots = payload.availableSlots;
  if (payload.supportsOnline !== undefined) updateData.supportsOnline = payload.supportsOnline;
  if (payload.waitingTime !== undefined) updateData.waitingTime = payload.waitingTime;

  const updated = await prisma.doctorProfile.update({
    where: { id: doctor.id },
    data: updateData,
  });

  const weeklyFreeUsed = await getWeeklyFreeUsedForDoctor(doctor.id);

  return {
    pricingSchedule: formatPricingSchedule(updated, weeklyFreeUsed),
  };
};

export const listPortalBookings = async (userId, query = {}) => {
  const doctor = await getDoctorProfileByUserId(userId);
  const todayStr = getLocalDateString();

  const where = { doctorId: doctor.id };
  if (query.status) {
    where.status = query.status;
  }
  if (query.todayOnly === 'true') {
    where.appointmentDate = parseDateOnly(todayStr);
  } else if (query.date) {
    where.appointmentDate = parseDateOnly(query.date);
  }

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const [total, bookings] = await Promise.all([
    prisma.doctorBooking.count({ where }),
    prisma.doctorBooking.findMany({
      where,
      include: {
        patient: {
          include: {
            user: { select: { name: true, city: true } },
          },
        },
      },
      orderBy: [{ appointmentDate: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: limit,
    }),
  ]);

  return {
    bookings: bookings.map((b) => formatBooking(b, todayStr)),
    pagination: buildPagination(page, limit, total),
  };
};

export const updatePortalBookingStatus = async (userId, bookingId, payload) => {
  const doctor = await getDoctorProfileByUserId(userId);

  const existing = await prisma.doctorBooking.findFirst({
    where: {
      id: bookingId,
      doctorId: doctor.id,
    },
  });

  if (!existing) {
    throw ApiError.notFound('Booking not found');
  }

  if (existing.status === 'cancelled') {
    throw ApiError.badRequest('Cannot update status of a cancelled booking');
  }

  const updated = await prisma.doctorBooking.update({
    where: { id: bookingId },
    data: { status: payload.status },
    include: {
      patient: {
        include: {
          user: { select: { name: true, city: true } },
        },
      },
    },
  });

  void notifyUser({
    userId: updated.patient.userId,
    title: 'تحديث حالة الحجز الطبي',
    body: `تم تحديث حالة موعدك الطبي إلى ${payload.status}`,
    type: 'doctorBooking',
    data: { bookingId: updated.id, doctorId: doctor.id, status: payload.status },
  });

  return formatBooking(updated);
};

export const listPortalInquiries = async (userId, query = {}) => {
  const doctor = await getDoctorProfileByUserId(userId);

  const where = { doctorId: doctor.id };
  if (query.answered === 'true') {
    where.doctorReply = { not: null };
  } else if (query.answered === 'false') {
    where.doctorReply = null;
  }

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const [total, inquiries] = await Promise.all([
    prisma.doctorInquiry.count({ where }),
    prisma.doctorInquiry.findMany({
      where,
      include: {
        patient: {
          include: {
            user: { select: { name: true } },
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }],
      skip,
      take: limit,
    }),
  ]);

  return {
    inquiries: inquiries.map(formatInquiry),
    pagination: buildPagination(page, limit, total),
  };
};

export const replyPortalInquiry = async (userId, inquiryId, payload) => {
  const doctor = await getDoctorProfileByUserId(userId);

  const existing = await prisma.doctorInquiry.findFirst({
    where: {
      id: inquiryId,
      doctorId: doctor.id,
    },
  });

  if (!existing) {
    throw ApiError.notFound('Inquiry not found');
  }

  const updated = await prisma.doctorInquiry.update({
    where: { id: inquiryId },
    data: {
      doctorReply: payload.doctorReply,
      suggestedBooking: payload.suggestedBooking ?? false,
      repliedAt: new Date(),
    },
    include: {
      patient: {
        include: {
          user: { select: { name: true } },
        },
      },
    },
  });

  void notifyUser({
    userId: updated.patient.userId,
    title: 'رد الطبيب على استفسارك',
    body: payload.doctorReply.slice(0, 120),
    type: 'doctorInquiry',
    data: { inquiryId: updated.id, doctorId: doctor.id },
  });

  return formatInquiry(updated);
};

export const listPortalReviews = async (userId, query = {}) => {
  const doctor = await getDoctorProfileByUserId(userId);

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const [allRatings, reviews] = await Promise.all([
    prisma.doctorReview.findMany({
      where: { doctorId: doctor.id },
      select: { rating: true },
    }),
    prisma.doctorReview.findMany({
      where: { doctorId: doctor.id },
      include: {
        patient: {
          include: {
            user: { select: { name: true } },
          },
        },
        helpfulVotes: {
          select: { userId: true },
        },
      },
      orderBy: [{ createdAt: 'desc' }],
      skip,
      take: limit,
    }),
  ]);

  const ratingStats = computeRatingStats(allRatings);

  return {
    averageRating: ratingStats.averageRating,
    reviewsCount: ratingStats.reviewsCount,
    ratingBreakdown: ratingStats.ratingBreakdown,
    reviews: reviews.map((r) => formatReview(r, userId)),
    pagination: buildPagination(page, limit, ratingStats.reviewsCount),
  };
};

export const getPortalPatientProfile = async (patientId) => {
  const patient = await prisma.patientProfile.findUnique({
    where: { id: patientId },
    include: {
      user: {
        select: { name: true, city: true },
      },
    },
  });

  if (!patient) {
    throw ApiError.notFound('Patient not found');
  }

  const now = new Date();
  const todayStr = getLocalDateString(now);
  const from30Str = addDaysToDateString(todayStr, -29);

  const [medications, medicalTests, recentSymptomLogs, last30DaysLogs] = await Promise.all([
    prisma.medication.findMany({
      where: { patientId },
      include: {
        phases: {
          orderBy: [{ orderIndex: 'asc' }, { startDate: 'asc' }],
        },
        prescribedByDoctor: {
          include: {
            user: { select: { name: true } },
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }],
    }),
    prisma.medicalTest.findMany({
      where: { patientId },
      include: {
        files: {
          orderBy: { uploadedAt: 'asc' },
        },
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: 10,
    }),
    prisma.symptomLog.findMany({
      where: { patientId },
      orderBy: [{ dateTime: 'desc' }, { createdAt: 'desc' }],
      take: 10,
    }),
    prisma.symptomLog.findMany({
      where: {
        patientId,
        dateTime: {
          gte: new Date(`${from30Str}T00:00:00.000Z`),
          lte: new Date(`${todayStr}T23:59:59.999Z`),
        },
      },
      select: {
        severity: true,
        dateTime: true,
      },
    }),
  ]);

  const totalLogs = last30DaysLogs.length;
  let severitySum = 0;
  const flareDays = new Set();
  for (const log of last30DaysLogs) {
    severitySum += log.severity;
    if (log.severity >= 4) {
      flareDays.add(toLocalDateString(log.dateTime));
    }
  }

  const averageSeverity = totalLogs > 0 ? roundTo1Decimal(severitySum / totalLogs) : 0;

  return {
    patient: {
      id: patient.id,
      userId: patient.userId,
      name: patient.user?.name ?? null,
      age: calculateAge(patient.birthDate, now),
      gender: patient.gender ?? null,
      city: patient.user?.city ?? null,
      lupusType: patient.lupusType ?? null,
      diagnosisDate: toDateString(patient.diagnosisDate),
      drugAllergies: patient.drugAllergies ?? null,
      otherDiseases: patient.otherDiseases ?? null,
      specialNeeds: patient.specialNeeds ?? null,
    },
    medications: medications.map((m) => formatMedication(m, now)),
    medicalTests: medicalTests.map((t) => formatMedicalTest(t, now)),
    recentSymptoms: {
      logs: recentSymptomLogs.map(formatSymptomLog),
      summary30Days: {
        averageSeverity,
        flareDaysCount: flareDays.size,
        totalLogs,
      },
    },
  };
};

// ============================================================================
// B) Patient Self Bookings & Inquiries Services (PATIENT role)
// ============================================================================

export const listPatientBookings = async (userId, query = {}) => {
  const patient = await getPatientProfileByUserId(userId);
  const todayStr = getLocalDateString();

  const where = { patientId: patient.id };
  if (query.status) {
    where.status = query.status;
  }

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const [total, bookings] = await Promise.all([
    prisma.doctorBooking.count({ where }),
    prisma.doctorBooking.findMany({
      where,
      include: {
        doctor: {
          include: {
            user: { select: { name: true, city: true } },
          },
        },
      },
      orderBy: [{ appointmentDate: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: limit,
    }),
  ]);

  return {
    bookings: bookings.map((b) => formatBooking(b, todayStr)),
    pagination: buildPagination(page, limit, total),
  };
};

export const cancelPatientBooking = async (userId, bookingId) => {
  const patient = await getPatientProfileByUserId(userId);

  const existing = await prisma.doctorBooking.findFirst({
    where: {
      id: bookingId,
      patientId: patient.id,
    },
  });

  if (!existing) {
    throw ApiError.notFound('Booking not found');
  }

  if (!['pending', 'confirmed'].includes(existing.status)) {
    throw ApiError.badRequest(
      `Cannot cancel a booking with status "${existing.status}". Only pending or confirmed bookings can be cancelled.`
    );
  }

  const updated = await prisma.doctorBooking.update({
    where: { id: bookingId },
    data: { status: 'cancelled' },
    include: {
      doctor: {
        include: {
          user: { select: { name: true, city: true } },
        },
      },
    },
  });

  void notifyUser({
    userId: updated.patient.userId,
    title: 'تحديث حالة الحجز الطبي',
    body: `تم تحديث حالة موعدك الطبي إلى ${payload.status}`,
    type: 'doctorBooking',
    data: { bookingId: updated.id, doctorId: doctor.id, status: payload.status },
  });

  return formatBooking(updated);
};

export const listPatientInquiries = async (userId, query = {}) => {
  const patient = await getPatientProfileByUserId(userId);

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const [total, inquiries] = await Promise.all([
    prisma.doctorInquiry.count({ where: { patientId: patient.id } }),
    prisma.doctorInquiry.findMany({
      where: { patientId: patient.id },
      include: {
        doctor: {
          include: {
            user: { select: { name: true } },
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }],
      skip,
      take: limit,
    }),
  ]);

  return {
    inquiries: inquiries.map(formatInquiry),
    pagination: buildPagination(page, limit, total),
  };
};

// ============================================================================
// C) Directory, Details, Booking, Reviews & Inquiries Services
// ============================================================================

export const listDoctors = async (query = {}) => {
  const where = {
    user: { isActive: true },
  };

  if (query.city) {
    where.user.city = { contains: query.city, mode: 'insensitive' };
  }

  if (query.specialization) {
    where.specialization = { contains: query.specialization, mode: 'insensitive' };
  }

  if (query.onlineOnly === 'true') {
    where.supportsOnline = true;
  }

  if (query.availableOnly === 'true') {
    where.isAvailable = true;
  }

  if (query.offersFreeConsultation === 'true') {
    where.offersFreeConsultation = true;
  }

  if (query.search) {
    const q = query.search;
    where.OR = [
      { user: { name: { contains: q, mode: 'insensitive' } } },
      { user: { city: { contains: q, mode: 'insensitive' } } },
      { specialization: { contains: q, mode: 'insensitive' } },
      { workPlace: { contains: q, mode: 'insensitive' } },
      { bio: { contains: q, mode: 'insensitive' } },
    ];
  }

  const allMatching = await prisma.doctorProfile.findMany({
    where,
    include: {
      user: { select: DOCTOR_USER_SELECT },
    },
    orderBy: [{ createdAt: 'desc' }],
  });

  const doctorIds = allMatching.map((d) => d.id);
  const todayStr = getLocalDateString();

  const [ratingStatsMap, weeklyFreeUsedMap] = await Promise.all([
    getRatingStatsMap(doctorIds),
    getWeeklyFreeUsedMap(doctorIds, todayStr),
  ]);

  const enriched = allMatching.map((doc) => {
    const stats = ratingStatsMap.get(doc.id) || { averageRating: 0, reviewsCount: 0 };
    const weeklyFreeUsed = weeklyFreeUsedMap.get(doc.id) || 0;
    return formatDoctorSummary(doc, {
      averageRating: stats.averageRating,
      reviewsCount: stats.reviewsCount,
      weeklyFreeUsed,
    });
  });

  if (query.sort === 'topRated') {
    enriched.sort((a, b) => {
      if (b.averageRating !== a.averageRating) return b.averageRating - a.averageRating;
      return b.reviewsCount - a.reviewsCount;
    });
  } else if (query.sort === 'lowestFee') {
    enriched.sort((a, b) => {
      const feeA = a.pricingSchedule.clinicPrice ?? a.fees ?? Number.MAX_SAFE_INTEGER;
      const feeB = b.pricingSchedule.clinicPrice ?? b.fees ?? Number.MAX_SAFE_INTEGER;
      return feeA - feeB;
    });
  } else if (query.sort === 'mostExperienced') {
    enriched.sort((a, b) => {
      return parseExperienceYears(b.experienceYears) - parseExperienceYears(a.experienceYears);
    });
  }

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const total = enriched.length;
  const startIndex = (page - 1) * limit;
  const paginatedDoctors = enriched.slice(startIndex, startIndex + limit);

  return {
    doctors: paginatedDoctors,
    pagination: buildPagination(page, limit, total),
  };
};

export const getDoctorDetails = async (doctorId, currentUserId) => {
  const doctor = await getDoctorByIdOrThrow(doctorId);
  const todayStr = getLocalDateString();

  const [allRatings, recentReviews, weeklyFreeUsed] = await Promise.all([
    prisma.doctorReview.findMany({
      where: { doctorId },
      select: { rating: true },
    }),
    prisma.doctorReview.findMany({
      where: { doctorId },
      include: {
        patient: {
          include: {
            user: { select: { name: true } },
          },
        },
        helpfulVotes: {
          select: { userId: true },
        },
      },
      orderBy: [{ createdAt: 'desc' }],
      take: 20,
    }),
    getWeeklyFreeUsedForDoctor(doctorId, todayStr),
  ]);

  const ratingStats = computeRatingStats(allRatings);
  const summary = formatDoctorSummary(doctor, {
    averageRating: ratingStats.averageRating,
    reviewsCount: ratingStats.reviewsCount,
    weeklyFreeUsed,
  });

  return {
    doctor: {
      ...summary,
      ratingBreakdown: ratingStats.ratingBreakdown,
      reviews: recentReviews.map((r) => formatReview(r, currentUserId)),
    },
  };
};

export const createBooking = async (userId, doctorId, payload) => {
  const [patient, doctor] = await Promise.all([
    getPatientProfileByUserId(userId),
    getDoctorByIdOrThrow(doctorId),
  ]);

  // 1. Check doctor availability
  if (!doctor.isAvailable) {
    throw ApiError.badRequest('Doctor is currently not available for new bookings');
  }

  // 2. Check appointmentDate >= today
  const todayStr = getLocalDateString();
  if (payload.appointmentDate < todayStr) {
    throw ApiError.badRequest('appointmentDate cannot be in the past');
  }

  // 3. Check online support for online modes
  if (
    (payload.mode === 'onlineVideo' || payload.mode === 'onlineChat') &&
    !doctor.supportsOnline
  ) {
    throw ApiError.badRequest('Doctor does not support online consultations');
  }

  // 4. Check free consultation eligibility & remaining weekly quota
  if (payload.mode === 'freeConsultation') {
    if (!doctor.offersFreeConsultation) {
      throw ApiError.badRequest('Doctor does not offer free consultations');
    }

    const weeklyFreeUsed = await getWeeklyFreeUsedForDoctor(doctor.id, todayStr);
    const remainingFreeThisWeek = Math.max(0, (doctor.weeklyFreeLimit ?? 0) - weeklyFreeUsed);

    if (remainingFreeThisWeek <= 0) {
      throw ApiError.badRequest('No remaining free consultations available for this doctor this week');
    }
  }

  const appointmentDateObj = parseDateOnly(payload.appointmentDate);

  // 5. Prevent double-booking on same doctor + appointmentDate + timeSlot (pending or confirmed)
  const conflictingBooking = await prisma.doctorBooking.findFirst({
    where: {
      doctorId: doctor.id,
      appointmentDate: appointmentDateObj,
      timeSlot: payload.timeSlot,
      status: { in: ['pending', 'confirmed'] },
    },
    select: { id: true },
  });

  if (conflictingBooking) {
    throw ApiError.conflict(
      'This time slot is already booked for the selected date. Please choose another slot.'
    );
  }

  // 6. Compute priceEgp on server
  const priceEgp = calculateBookingPriceEgp(doctor, payload.mode);

  const created = await prisma.doctorBooking.create({
    data: {
      doctorId: doctor.id,
      patientId: patient.id,
      mode: payload.mode,
      appointmentDate: appointmentDateObj,
      timeSlot: payload.timeSlot,
      priceEgp,
      patientNote: payload.patientNote ?? null,
      status: 'pending',
    },
    include: {
      doctor: {
        include: {
          user: { select: { name: true, city: true } },
        },
      },
    },
  });

  void notifyUser({
    userId: doctor.userId,
    title: 'حجز طبي جديد',
    body: `لديك حجز موعد جديد بتاريخ ${payload.appointmentDate} الساعة ${payload.timeSlot}`,
    type: 'doctorBooking',
    data: { bookingId: created.id, patientId: patient.id, appointmentDate: payload.appointmentDate },
  });

  return formatBooking(created, todayStr);
};

export const createReview = async (userId, doctorId, payload) => {
  const [patient] = await Promise.all([
    getPatientProfileByUserId(userId),
    getDoctorByIdOrThrow(doctorId),
  ]);

  const created = await prisma.doctorReview.create({
    data: {
      doctorId,
      patientId: patient.id,
      rating: payload.rating,
      comment: payload.comment,
      reviewerName: payload.reviewerName ?? null,
      tags: payload.tags ?? [],
    },
    include: {
      patient: {
        include: {
          user: { select: { name: true } },
        },
      },
      helpfulVotes: {
        select: { userId: true },
      },
    },
  });

  return formatReview(created, userId);
};

export const toggleReviewHelpful = async (userId, doctorId, reviewId) => {
  const review = await prisma.doctorReview.findFirst({
    where: {
      id: reviewId,
      doctorId,
    },
    select: { id: true },
  });

  if (!review) {
    throw ApiError.notFound('Review not found');
  }

  const existingVote = await prisma.doctorReviewHelpful.findUnique({
    where: {
      reviewId_userId: {
        reviewId,
        userId,
      },
    },
  });

  let isMarkedHelpfulByMe;
  if (existingVote) {
    await prisma.doctorReviewHelpful.delete({
      where: { id: existingVote.id },
    });
    isMarkedHelpfulByMe = false;
  } else {
    await prisma.doctorReviewHelpful.create({
      data: {
        reviewId,
        userId,
      },
    });
    isMarkedHelpfulByMe = true;
  }

  const helpfulCount = await prisma.doctorReviewHelpful.count({
    where: { reviewId },
  });

  return {
    reviewId,
    helpfulCount,
    isMarkedHelpfulByMe,
  };
};

export const createInquiry = async (userId, doctorId, payload) => {
  const [patient] = await Promise.all([
    getPatientProfileByUserId(userId),
    getDoctorByIdOrThrow(doctorId),
  ]);

  const created = await prisma.doctorInquiry.create({
    data: {
      doctorId,
      patientId: patient.id,
      question: payload.question,
    },
    include: {
      doctor: {
        include: {
          user: { select: { name: true } },
        },
      },
    },
  });

  return formatInquiry(created);
};

// ============================================================================
// D) Doctor-Patient Chat Services (reusing ChatThread / ChatParticipant / ChatMessage)
// ============================================================================

const CHAT_USER_SELECT = {
  id: true,
  name: true,
  role: true,
  lastSeenAt: true,
  isActive: true,
};

const validateDoctorPatientPair = async (userId, peerUserId) => {
  if (userId === peerUserId) {
    throw ApiError.badRequest('Cannot chat with yourself');
  }

  const [currentUser, peerUser] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: CHAT_USER_SELECT }),
    prisma.user.findUnique({ where: { id: peerUserId }, select: CHAT_USER_SELECT }),
  ]);

  if (!currentUser || !currentUser.isActive) {
    throw ApiError.unauthorized('User account is inactive or no longer exists');
  }

  if (!peerUser || !peerUser.isActive) {
    throw ApiError.notFound('User not found');
  }

  const isValidPair =
    (currentUser.role === 'DOCTOR' && peerUser.role === 'PATIENT') ||
    (currentUser.role === 'PATIENT' && peerUser.role === 'DOCTOR');

  if (!isValidPair) {
    throw ApiError.badRequest('Doctor-patient chat requires one DOCTOR and one PATIENT');
  }

  const doctorUserId = currentUser.role === 'DOCTOR' ? currentUser.id : peerUser.id;
  return { currentUser, peerUser, doctorUserId };
};

const findOrCreateDoctorPatientThread = async (userAId, userBId) => {
  const existing = await prisma.chatThread.findFirst({
    where: {
      type: 'DOCTOR_PATIENT',
      AND: [
        { participants: { some: { userId: userAId } } },
        { participants: { some: { userId: userBId } } },
      ],
    },
    include: {
      participants: true,
    },
  });

  if (existing) return existing;

  return prisma.chatThread.create({
    data: {
      type: 'DOCTOR_PATIENT',
      participants: {
        create: [{ userId: userAId }, { userId: userBId }],
      },
    },
    include: {
      participants: true,
    },
  });
};

export const listDoctorChats = async (userId) => {
  const threads = await prisma.chatThread.findMany({
    where: {
      type: 'DOCTOR_PATIENT',
      participants: { some: { userId } },
    },
    include: {
      participants: {
        include: {
          user: { select: CHAT_USER_SELECT },
        },
      },
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { id: true, text: true, senderId: true, createdAt: true },
      },
    },
    orderBy: { updatedAt: 'desc' },
  });

  const chats = await Promise.all(
    threads.map(async (thread) => {
      const peerParticipant = thread.participants.find((p) => p.userId !== userId);
      const myParticipant = thread.participants.find((p) => p.userId === userId);
      const peerUser = peerParticipant?.user;

      if (!peerUser || !peerUser.isActive) return null;

      const lastMsg = thread.messages?.[0] ?? null;
      const myLastReadAt = myParticipant?.lastReadAt ?? new Date(0);

      let unreadCount = 0;
      if (lastMsg) {
        unreadCount = await prisma.chatMessage.count({
          where: {
            threadId: thread.id,
            senderId: { not: userId },
            createdAt: { gt: myLastReadAt },
          },
        });
      }

      return {
        threadId: thread.id,
        peer: formatDoctorChatPeer(peerUser),
        lastMessage: formatLastMessage(lastMsg),
        unreadCount,
      };
    })
  );

  return {
    chats: chats.filter(Boolean),
  };
};

export const getDoctorChatMessages = async (userId, peerUserId, query = {}) => {
  const { peerUser, doctorUserId } = await validateDoctorPatientPair(userId, peerUserId);
  const thread = await findOrCreateDoctorPatientThread(userId, peerUserId);

  await prisma.chatParticipant.updateMany({
    where: {
      threadId: thread.id,
      userId,
    },
    data: {
      lastReadAt: new Date(),
    },
  });

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 30;
  const skip = (page - 1) * limit;

  const [total, messages] = await Promise.all([
    prisma.chatMessage.count({ where: { threadId: thread.id } }),
    prisma.chatMessage.findMany({
      where: { threadId: thread.id },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    threadId: thread.id,
    peer: formatDoctorChatPeer(peerUser),
    messages: messages.map((m) => formatDoctorChatMessage(m, userId, doctorUserId)),
    pagination: buildPagination(page, limit, total),
  };
};

export const sendDoctorMessage = async (
  senderId,
  peerUserId,
  payload,
  { emitToSender = false } = {}
) => {
  const { doctorUserId } = await validateDoctorPatientPair(senderId, peerUserId);
  const thread = await findOrCreateDoctorPatientThread(senderId, peerUserId);
  const now = new Date();

  const [createdMessage] = await prisma.$transaction([
    prisma.chatMessage.create({
      data: {
        threadId: thread.id,
        senderId,
        text: payload.text,
      },
    }),
    prisma.chatThread.update({
      where: { id: thread.id },
      data: { updatedAt: now },
    }),
    prisma.chatParticipant.updateMany({
      where: {
        threadId: thread.id,
        userId: senderId,
      },
      data: { lastReadAt: now },
    }),
  ]);

  const messageForSender = formatDoctorChatMessage(createdMessage, senderId, doctorUserId);
  const messageForRecipient = formatDoctorChatMessage(createdMessage, peerUserId, doctorUserId);

  emitToUser(peerUserId, 'doctor:message:new', messageForRecipient);
  if (emitToSender) {
    emitToUser(senderId, 'doctor:message:new', messageForSender);
  }

  if (!isUserOnline(peerUserId)) {
    void notifyUser({
      userId: peerUserId,
      title: 'رسالة جديدة في الاستشارة الطبية',
      body: payload.text.slice(0, 120),
      type: 'chat',
      data: { chatScope: 'doctor', threadId: thread.id, peerUserId: senderId },
    });
  }

  return messageForSender;
};
