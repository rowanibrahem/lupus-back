const pad2 = (n) => String(n).padStart(2, '0');

export const roundTo1Decimal = (value) => Math.round(value * 10) / 10;
export const roundTo2Decimals = (value) => Math.round(value * 100) / 100;

export const calculateDistanceKm = (lat1, lng1, lat2, lng2) => {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number' ||
    Number.isNaN(lat1) ||
    Number.isNaN(lng1) ||
    Number.isNaN(lat2) ||
    Number.isNaN(lng2)
  ) {
    return null;
  }

  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return roundTo1Decimal(R * c);
};

export const toDateString = (dateOrStr) => {
  if (!dateOrStr) return null;
  if (typeof dateOrStr === 'string') {
    return dateOrStr.slice(0, 10);
  }
  const y = dateOrStr.getUTCFullYear();
  const m = pad2(dateOrStr.getUTCMonth() + 1);
  const d = pad2(dateOrStr.getUTCDate());
  return `${y}-${m}-${d}`;
};

export const getLocalDateString = (now = new Date()) => {
  const y = now.getFullYear();
  const m = pad2(now.getMonth() + 1);
  const d = pad2(now.getDate());
  return `${y}-${m}-${d}`;
};

export const parseDateOnly = (dateStr) => {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

export const getEffectiveDiscountPercent = (lab) => {
  if (!lab || !lab.isPartner) return 0;
  return Math.max(0, Math.min(100, Number(lab.discountPercent ?? 0)));
};

export const calculateDiscountedPriceEgp = (originalPriceEgp, discountPercent) => {
  const price = Number(originalPriceEgp ?? 0);
  const discount = Math.max(0, Math.min(100, Number(discountPercent ?? 0)));
  return roundTo2Decimals(price * (1 - discount / 100));
};

export const computeRatingStats = (reviews = []) => {
  const ratingBreakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const reviewsCount = reviews.length;

  if (reviewsCount === 0) {
    return {
      averageRating: 0,
      reviewsCount: 0,
      ratingBreakdown,
    };
  }

  let sum = 0;
  for (const r of reviews) {
    const rating = Number(r.rating) || 0;
    sum += rating;
    if (rating >= 1 && rating <= 5) {
      ratingBreakdown[rating] += 1;
    }
  }

  return {
    averageRating: roundTo1Decimal(sum / reviewsCount),
    reviewsCount,
    ratingBreakdown,
  };
};

export const formatLabTestOffer = (test, discountPercent = 0) => ({
  id: test.id,
  labId: test.labId,
  nameAr: test.nameAr,
  nameEn: test.nameEn,
  code: test.code,
  category: test.category ?? 'general',
  originalPriceEgp: test.originalPriceEgp,
  discountedPriceEgp: calculateDiscountedPriceEgp(test.originalPriceEgp, discountPercent),
  resultEtaAr: test.resultEtaAr,
  resultEtaEn: test.resultEtaEn,
  createdAt: test.createdAt,
});

export const formatLabSummary = (
  lab,
  { averageRating = 0, reviewsCount = 0, testsCount = 0, distanceKm = null, matchingTests } = {}
) => {
  const result = {
    id: lab.id,
    nameAr: lab.nameAr,
    nameEn: lab.nameEn,
    cityAr: lab.cityAr,
    cityEn: lab.cityEn,
    addressAr: lab.addressAr,
    addressEn: lab.addressEn,
    workingHoursAr: lab.workingHoursAr,
    workingHoursEn: lab.workingHoursEn,
    phone: lab.phone,
    isOpenNow: lab.isOpenNow,
    hasHomeSample: lab.hasHomeSample,
    homeSampleFeeEgp: lab.homeSampleFeeEgp,
    isPartner: lab.isPartner,
    discountPercent: lab.discountPercent,
    promoCode: lab.promoCode ?? null,
    latitude: lab.latitude ?? null,
    longitude: lab.longitude ?? null,
    distanceKm,
    averageRating,
    reviewsCount,
    testsCount,
    createdAt: lab.createdAt,
    updatedAt: lab.updatedAt,
  };

  if (matchingTests !== undefined) {
    result.matchingTests = matchingTests;
  }

  return result;
};

export const formatLabReview = (review, currentUserId = null) => {
  const votes = Array.isArray(review.helpfulVotes) ? review.helpfulVotes : [];
  const isMarkedHelpfulByMe = currentUserId
    ? votes.some((v) => v.userId === currentUserId)
    : false;
  const resolvedReviewerName = review.reviewerName ?? review.patient?.user?.name ?? null;

  return {
    id: review.id,
    labId: review.labId,
    patientId: review.patientId,
    reviewerName: resolvedReviewerName,
    patientName: resolvedReviewerName,
    rating: review.rating,
    comment: review.comment,
    tags: Array.isArray(review.tags) ? review.tags : [],
    helpfulCount: votes.length,
    isMarkedHelpfulByMe,
    createdAt: review.createdAt,
  };
};

export const formatLabBooking = (booking) => ({
  id: booking.id,
  labId: booking.labId,
  testId: booking.testId ?? null,
  patientId: booking.patientId,
  testNameAr: booking.testNameAr,
  testNameEn: booking.testNameEn,
  sampleMethod: booking.sampleMethod,
  bookingDate: toDateString(booking.bookingDate),
  timeSlot: booking.timeSlot,
  originalPriceEgp: booking.originalPriceEgp,
  appliedDiscountPercent: booking.appliedDiscountPercent,
  homeSampleFeeEgp: booking.homeSampleFeeEgp,
  finalPriceEgp: booking.finalPriceEgp,
  promoCode: booking.promoCode ?? null,
  address: booking.address ?? null,
  status: booking.status,
  createdAt: booking.createdAt,
  updatedAt: booking.updatedAt,
  ...(booking.lab
    ? {
        lab: {
          id: booking.lab.id,
          nameAr: booking.lab.nameAr,
          nameEn: booking.lab.nameEn,
          cityAr: booking.lab.cityAr,
          cityEn: booking.lab.cityEn,
          addressAr: booking.lab.addressAr,
          addressEn: booking.lab.addressEn,
          phone: booking.lab.phone,
        },
      }
    : {}),
  ...(booking.patient
    ? {
        patient: {
          id: booking.patient.id,
          name: booking.patient.user?.name ?? null,
          phone: booking.patient.user?.phone ?? null,
          email: booking.patient.user?.email ?? null,
        },
      }
    : {}),
});
