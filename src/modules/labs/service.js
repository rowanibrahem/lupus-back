import { prisma } from '../../config/prisma.js';
import { ApiError } from '../../utils/apiError.js';
import { notifyUser } from '../notifications/notificationDispatcher.js';
import {
  calculateDiscountedPriceEgp,
  calculateDistanceKm,
  computeRatingStats,
  formatLabBooking,
  formatLabReview,
  formatLabSummary,
  formatLabTestOffer,
  getEffectiveDiscountPercent,
  getLocalDateString,
  parseDateOnly,
  roundTo2Decimals,
} from './helpers.js';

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

const getLabByIdOrThrow = async (labId) => {
  const lab = await prisma.lab.findUnique({
    where: { id: labId },
  });
  if (!lab) {
    throw ApiError.notFound('Lab not found');
  }
  return lab;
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

// ============================================================================
// A) Admin Dashboard Services
// ============================================================================

export const createLab = async (payload) => {
  const lab = await prisma.lab.create({
    data: {
      nameAr: payload.nameAr,
      nameEn: payload.nameEn,
      cityAr: payload.cityAr,
      cityEn: payload.cityEn,
      addressAr: payload.addressAr,
      addressEn: payload.addressEn,
      workingHoursAr: payload.workingHoursAr,
      workingHoursEn: payload.workingHoursEn,
      phone: payload.phone,
      isOpenNow: payload.isOpenNow ?? true,
      hasHomeSample: payload.hasHomeSample ?? false,
      homeSampleFeeEgp: payload.homeSampleFeeEgp ?? 0,
      isPartner: payload.isPartner ?? true,
      discountPercent: payload.discountPercent ?? 0,
      promoCode: payload.promoCode ?? null,
      latitude: payload.latitude ?? null,
      longitude: payload.longitude ?? null,
    },
  });

  return formatLabSummary(lab);
};

export const updateLab = async (labId, payload) => {
  await getLabByIdOrThrow(labId);

  const updated = await prisma.lab.update({
    where: { id: labId },
    data: payload,
    include: {
      _count: { select: { tests: true } },
      reviews: { select: { rating: true } },
    },
  });

  const stats = computeRatingStats(updated.reviews);
  return formatLabSummary(updated, {
    averageRating: stats.averageRating,
    reviewsCount: stats.reviewsCount,
    testsCount: updated._count.tests,
  });
};

export const deleteLab = async (labId) => {
  await getLabByIdOrThrow(labId);

  await prisma.lab.delete({
    where: { id: labId },
  });

  return { id: labId };
};

export const createLabTest = async (labId, payload) => {
  const lab = await getLabByIdOrThrow(labId);

  const created = await prisma.labTestOffer.create({
    data: {
      labId,
      nameAr: payload.nameAr,
      nameEn: payload.nameEn,
      code: payload.code,
      category: payload.category ?? 'general',
      originalPriceEgp: payload.originalPriceEgp,
      resultEtaAr: payload.resultEtaAr,
      resultEtaEn: payload.resultEtaEn,
    },
  });

  return formatLabTestOffer(created, getEffectiveDiscountPercent(lab));
};

export const bulkCreateLabTests = async (labId, tests) => {
  const lab = await getLabByIdOrThrow(labId);
  const discount = getEffectiveDiscountPercent(lab);

  const created = await prisma.labTestOffer.createManyAndReturn({
    data: tests.map((t) => ({
      labId,
      nameAr: t.nameAr,
      nameEn: t.nameEn,
      code: t.code,
      category: t.category ?? 'general',
      originalPriceEgp: t.originalPriceEgp,
      resultEtaAr: t.resultEtaAr,
      resultEtaEn: t.resultEtaEn,
    })),
  });

  return {
    labId,
    insertedCount: created.length,
    tests: created.map((t) => formatLabTestOffer(t, discount)),
  };
};

export const updateLabTest = async (labId, testId, payload) => {
  const lab = await getLabByIdOrThrow(labId);

  const existing = await prisma.labTestOffer.findFirst({
    where: { id: testId, labId },
  });
  if (!existing) {
    throw ApiError.notFound('Lab test offer not found');
  }

  const updated = await prisma.labTestOffer.update({
    where: { id: testId },
    data: payload,
  });

  return formatLabTestOffer(updated, getEffectiveDiscountPercent(lab));
};

export const deleteLabTest = async (labId, testId) => {
  await getLabByIdOrThrow(labId);

  const existing = await prisma.labTestOffer.findFirst({
    where: { id: testId, labId },
  });
  if (!existing) {
    throw ApiError.notFound('Lab test offer not found');
  }

  await prisma.labTestOffer.delete({
    where: { id: testId },
  });

  return { id: testId, labId };
};

export const adminListBookings = async (query = {}) => {
  const where = {};
  if (query.labId) {
    where.labId = query.labId;
  }
  if (query.status) {
    where.status = query.status;
  }
  if (query.date) {
    where.bookingDate = parseDateOnly(query.date);
  }

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const [total, bookings] = await Promise.all([
    prisma.labBooking.count({ where }),
    prisma.labBooking.findMany({
      where,
      include: {
        lab: true,
        patient: {
          include: {
            user: {
              select: { name: true, phone: true, email: true },
            },
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }],
      skip,
      take: limit,
    }),
  ]);

  return {
    bookings: bookings.map(formatLabBooking),
    pagination: buildPagination(page, limit, total),
  };
};

export const adminUpdateBookingStatus = async (bookingId, status) => {
  const existing = await prisma.labBooking.findUnique({
    where: { id: bookingId },
  });
  if (!existing) {
    throw ApiError.notFound('Lab booking not found');
  }

  if (existing.status === 'cancelled') {
    throw ApiError.badRequest('Cannot update status of a cancelled booking');
  }

  const updated = await prisma.labBooking.update({
    where: { id: bookingId },
    data: { status },
    include: {
      lab: true,
      patient: {
        include: {
          user: {
            select: { name: true, phone: true, email: true },
          },
        },
      },
    },
  });

  void notifyUser({
    userId: updated.patient.userId,
    title: 'تحديث حجز معمل التحاليل',
    body: `تم تحديث حالة حجزك في ${updated.lab?.name || 'المعمل'} إلى ${status}`,
    type: 'labBooking',
    data: { bookingId: updated.id, labId: updated.labId, status },
  });

  return formatLabBooking(updated);
};

// ============================================================================
// B) Patient & Directory Services
// ============================================================================

export const listPatientBookings = async (userId, query = {}) => {
  const patient = await getPatientProfileByUserId(userId);

  const where = { patientId: patient.id };
  if (query.status) {
    where.status = query.status;
  }

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const [total, bookings] = await Promise.all([
    prisma.labBooking.count({ where }),
    prisma.labBooking.findMany({
      where,
      include: {
        lab: true,
      },
      orderBy: [{ createdAt: 'desc' }],
      skip,
      take: limit,
    }),
  ]);

  return {
    bookings: bookings.map(formatLabBooking),
    pagination: buildPagination(page, limit, total),
  };
};

export const cancelPatientBooking = async (userId, bookingId) => {
  const patient = await getPatientProfileByUserId(userId);

  const existing = await prisma.labBooking.findUnique({
    where: { id: bookingId },
  });
  if (!existing) {
    throw ApiError.notFound('Lab booking not found');
  }

  if (existing.patientId !== patient.id) {
    throw ApiError.forbidden('You are not allowed to cancel this booking');
  }

  if (!['pending', 'confirmed'].includes(existing.status)) {
    throw ApiError.badRequest('Only pending or confirmed bookings can be cancelled');
  }

  const updated = await prisma.labBooking.update({
    where: { id: bookingId },
    data: { status: 'cancelled' },
    include: {
      lab: true,
    },
  });

  void notifyUser({
    userId: updated.patient.userId,
    title: 'تحديث حجز معمل التحاليل',
    body: `تم تحديث حالة حجزك في ${updated.lab?.name || 'المعمل'} إلى ${status}`,
    type: 'labBooking',
    data: { bookingId: updated.id, labId: updated.labId, status },
  });

  return formatLabBooking(updated);
};

export const listLabs = async (query = {}) => {
  const andConditions = [];

  if (query.partnerOnly === 'true') {
    andConditions.push({ isPartner: true });
  }
  if (query.homeSampleOnly === 'true') {
    andConditions.push({ hasHomeSample: true });
  }
  if (query.openNow === 'true') {
    andConditions.push({ isOpenNow: true });
  }
  if (query.city) {
    const cityQ = query.city.trim();
    if (cityQ.length > 0) {
      andConditions.push({
        OR: [
          { cityAr: { contains: cityQ, mode: 'insensitive' } },
          { cityEn: { contains: cityQ, mode: 'insensitive' } },
        ],
      });
    }
  }

  const searchQ = query.search ? query.search.trim() : '';
  if (searchQ.length > 0) {
    andConditions.push({
      OR: [
        { nameAr: { contains: searchQ, mode: 'insensitive' } },
        { nameEn: { contains: searchQ, mode: 'insensitive' } },
        { cityAr: { contains: searchQ, mode: 'insensitive' } },
        { cityEn: { contains: searchQ, mode: 'insensitive' } },
        { addressAr: { contains: searchQ, mode: 'insensitive' } },
        { addressEn: { contains: searchQ, mode: 'insensitive' } },
        {
          tests: {
            some: {
              OR: [
                { nameAr: { contains: searchQ, mode: 'insensitive' } },
                { nameEn: { contains: searchQ, mode: 'insensitive' } },
                { code: { contains: searchQ, mode: 'insensitive' } },
              ],
            },
          },
        },
      ],
    });
  }

  const where = andConditions.length > 0 ? { AND: andConditions } : {};

  const labs = await prisma.lab.findMany({
    where,
    include: {
      _count: { select: { tests: true } },
      reviews: { select: { rating: true } },
      ...(searchQ.length > 0
        ? {
            tests: {
              where: {
                OR: [
                  { nameAr: { contains: searchQ, mode: 'insensitive' } },
                  { nameEn: { contains: searchQ, mode: 'insensitive' } },
                  { code: { contains: searchQ, mode: 'insensitive' } },
                ],
              },
              orderBy: { nameEn: 'asc' },
            },
          }
        : {}),
    },
    orderBy: [{ createdAt: 'desc' }],
  });

  const hasCoords = typeof query.lat === 'number' && typeof query.lng === 'number';

  const enriched = labs.map((lab) => {
    const stats = computeRatingStats(lab.reviews);
    const discount = getEffectiveDiscountPercent(lab);
    const distanceKm = hasCoords
      ? calculateDistanceKm(query.lat, query.lng, lab.latitude, lab.longitude)
      : null;
    const matchingTests =
      searchQ.length > 0
        ? (lab.tests || []).map((t) => formatLabTestOffer(t, discount))
        : undefined;

    return formatLabSummary(lab, {
      averageRating: stats.averageRating,
      reviewsCount: stats.reviewsCount,
      testsCount: lab._count.tests,
      distanceKm,
      matchingTests,
    });
  });

  if (query.sort === 'highestDiscount') {
    enriched.sort((a, b) => {
      const discA = a.isPartner ? a.discountPercent : 0;
      const discB = b.isPartner ? b.discountPercent : 0;
      if (discB !== discA) return discB - discA;
      return b.averageRating - a.averageRating;
    });
  } else if (query.sort === 'topRated') {
    enriched.sort((a, b) => {
      if (b.averageRating !== a.averageRating) return b.averageRating - a.averageRating;
      return b.reviewsCount - a.reviewsCount;
    });
  } else if (query.sort === 'nearest') {
    enriched.sort((a, b) => {
      if (a.distanceKm === null && b.distanceKm === null) return 0;
      if (a.distanceKm === null) return 1;
      if (b.distanceKm === null) return -1;
      if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
      return b.averageRating - a.averageRating;
    });
  }

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const total = enriched.length;
  const startIndex = (page - 1) * limit;
  const paginatedLabs = enriched.slice(startIndex, startIndex + limit);

  return {
    labs: paginatedLabs,
    pagination: buildPagination(page, limit, total),
  };
};

export const getLabDetails = async (labId, query = {}, currentUserId = null) => {
  const lab = await getLabByIdOrThrow(labId);
  const discount = getEffectiveDiscountPercent(lab);

  const testWhere = { labId };
  if (query.category) {
    testWhere.category = query.category.trim();
  }
  if (query.testSearch && query.testSearch.trim().length > 0) {
    const tq = query.testSearch.trim();
    testWhere.OR = [
      { nameAr: { contains: tq, mode: 'insensitive' } },
      { nameEn: { contains: tq, mode: 'insensitive' } },
      { code: { contains: tq, mode: 'insensitive' } },
    ];
  }

  const [allRatings, totalTestsCount, filteredTests, reviews] = await Promise.all([
    prisma.labReview.findMany({
      where: { labId },
      select: { rating: true },
    }),
    prisma.labTestOffer.count({ where: { labId } }),
    prisma.labTestOffer.findMany({
      where: testWhere,
      orderBy: [{ category: 'asc' }, { nameEn: 'asc' }],
    }),
    prisma.labReview.findMany({
      where: { labId },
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
      take: 30,
    }),
  ]);

  const stats = computeRatingStats(allRatings);
  const summary = formatLabSummary(lab, {
    averageRating: stats.averageRating,
    reviewsCount: stats.reviewsCount,
    testsCount: totalTestsCount,
  });

  return {
    lab: {
      ...summary,
      ratingBreakdown: stats.ratingBreakdown,
      tests: filteredTests.map((t) => formatLabTestOffer(t, discount)),
      reviews: reviews.map((r) => formatLabReview(r, currentUserId)),
    },
  };
};

export const createLabBooking = async (userId, labId, payload) => {
  const [patient, lab] = await Promise.all([
    getPatientProfileByUserId(userId),
    getLabByIdOrThrow(labId),
  ]);

  const test = await prisma.labTestOffer.findFirst({
    where: { id: payload.testId, labId },
  });
  if (!test) {
    throw ApiError.notFound('Lab test offer not found for this lab');
  }

  const todayStr = getLocalDateString();
  if (payload.bookingDate < todayStr) {
    throw ApiError.badRequest('bookingDate cannot be in the past');
  }

  if (payload.sampleMethod === 'homeSample') {
    if (!lab.hasHomeSample) {
      throw ApiError.badRequest('This lab does not support home sample collection');
    }
    if (!payload.address || payload.address.trim().length === 0) {
      throw ApiError.badRequest('address is required for homeSample bookings');
    }
  }

  const appliedDiscountPercent = getEffectiveDiscountPercent(lab);
  const discountedPrice = calculateDiscountedPriceEgp(
    test.originalPriceEgp,
    appliedDiscountPercent
  );
  const homeSampleFeeEgp =
    payload.sampleMethod === 'homeSample' ? Number(lab.homeSampleFeeEgp ?? 0) : 0;
  const finalPriceEgp = roundTo2Decimals(discountedPrice + homeSampleFeeEgp);
  const promoCode = appliedDiscountPercent > 0 ? (lab.promoCode ?? null) : null;

  const created = await prisma.labBooking.create({
    data: {
      labId,
      testId: test.id,
      patientId: patient.id,
      testNameAr: test.nameAr,
      testNameEn: test.nameEn,
      sampleMethod: payload.sampleMethod,
      bookingDate: parseDateOnly(payload.bookingDate),
      timeSlot: payload.timeSlot,
      originalPriceEgp: test.originalPriceEgp,
      appliedDiscountPercent,
      homeSampleFeeEgp,
      finalPriceEgp,
      promoCode,
      address: payload.sampleMethod === 'homeSample' ? payload.address.trim() : null,
    },
    include: {
      lab: true,
    },
  });

  return formatLabBooking(created);
};

export const createLabReview = async (userId, labId, payload) => {
  const [patient] = await Promise.all([
    getPatientProfileByUserId(userId),
    getLabByIdOrThrow(labId),
  ]);

  const created = await prisma.labReview.create({
    data: {
      labId,
      patientId: patient.id,
      reviewerName: payload.reviewerName ?? null,
      rating: payload.rating,
      comment: payload.comment,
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

  return formatLabReview(created, userId);
};

export const toggleLabReviewHelpful = async (userId, labId, reviewId) => {
  const review = await prisma.labReview.findFirst({
    where: { id: reviewId, labId },
    select: { id: true },
  });
  if (!review) {
    throw ApiError.notFound('Lab review not found');
  }

  const existingVote = await prisma.labReviewHelpful.findUnique({
    where: {
      reviewId_userId: {
        reviewId,
        userId,
      },
    },
  });

  let isMarkedHelpfulByMe;
  if (existingVote) {
    await prisma.labReviewHelpful.delete({
      where: { id: existingVote.id },
    });
    isMarkedHelpfulByMe = false;
  } else {
    await prisma.labReviewHelpful.create({
      data: {
        reviewId,
        userId,
      },
    });
    isMarkedHelpfulByMe = true;
  }

  const helpfulCount = await prisma.labReviewHelpful.count({
    where: { reviewId },
  });

  return {
    reviewId,
    helpfulCount,
    isMarkedHelpfulByMe,
  };
};
