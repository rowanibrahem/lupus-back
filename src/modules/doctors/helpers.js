import { isUserOnline } from '../../config/socket.js';

const MS_PER_DAY = 86_400_000;

const pad2 = (n) => String(n).padStart(2, '0');

export const roundTo1Decimal = (value) => Math.round(value * 10) / 10;

/**
 * Formats a Date object or YYYY-MM-DD string into a normalized "YYYY-MM-DD" string (UTC).
 */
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

/**
 * Formats a Date in server local time as "YYYY-MM-DD".
 */
export const getLocalDateString = (now = new Date()) => {
  const y = now.getFullYear();
  const m = pad2(now.getMonth() + 1);
  const d = pad2(now.getDate());
  return `${y}-${m}-${d}`;
};

/**
 * Parses a "YYYY-MM-DD" string into a Date at UTC midnight (for Prisma @db.Date columns).
 */
export const parseDateOnly = (dateStr) => {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

/**
 * Adds deltaDays to a "YYYY-MM-DD" string and returns a new "YYYY-MM-DD" string.
 */
export const addDaysToDateString = (dateStr, deltaDays) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) + deltaDays * MS_PER_DAY);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
};

/**
 * Returns the Saturday-to-Friday week bounds (as UTC midnight Date objects & YYYY-MM-DD strings)
 * containing the given todayStr (defaults to server local today).
 */
export const getCurrentWeekSatToFriRange = (todayStr = getLocalDateString()) => {
  const [y, m, d] = todayStr.split('-').map(Number);
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // Sun=0..Sat=6
  const daysSinceSaturday = (utcDay + 1) % 7;
  const startDateStr = addDaysToDateString(todayStr, -daysSinceSaturday);
  const endDateStr = addDaysToDateString(startDateStr, 6);

  return {
    startDateStr,
    endDateStr,
    startDate: parseDateOnly(startDateStr),
    endDate: parseDateOnly(endDateStr),
  };
};

/**
 * Computes age in full years from a birthDate (Date or ISO string). Returns null if missing.
 */
export const calculateAge = (birthDate, now = new Date()) => {
  if (!birthDate) return null;
  const dob = birthDate instanceof Date ? birthDate : new Date(birthDate);
  if (Number.isNaN(dob.getTime())) return null;

  let age = now.getFullYear() - dob.getUTCFullYear();
  const monthDiff = now.getMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age >= 0 ? age : null;
};

/**
 * Extracts numeric years of experience from a string like "12 سنة" or "10+ years" for sorting.
 */
export const parseExperienceYears = (experienceYears) => {
  if (typeof experienceYears === 'number') return experienceYears;
  if (!experienceYears || typeof experienceYears !== 'string') return 0;
  const match = experienceYears.match(/\d+/);
  return match ? Number(match[0]) : 0;
};

/**
 * Resolves the server-calculated consultation price in EGP for a given mode and doctor profile.
 */
export const calculateBookingPriceEgp = (doctor, mode) => {
  const fallbackFee = doctor.fees ?? 0;
  switch (mode) {
    case 'freeConsultation':
      return 0;
    case 'clinic':
      return doctor.clinicPrice ?? fallbackFee;
    case 'onlineVideo':
      return doctor.onlineVideoPrice ?? fallbackFee;
    case 'onlineChat':
      return doctor.onlineChatPrice ?? fallbackFee;
    default:
      return fallbackFee;
  }
};

/**
 * Computes averageRating (rounded to 1 decimal), reviewsCount, and ratingBreakdown (1..5).
 */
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
  for (const rev of reviews) {
    const r = Number(rev.rating);
    sum += r;
    if (r >= 1 && r <= 5) {
      ratingBreakdown[r] += 1;
    }
  }

  return {
    averageRating: roundTo1Decimal(sum / reviewsCount),
    reviewsCount,
    ratingBreakdown,
  };
};

/**
 * Builds the standardized pricingSchedule object for a doctor.
 */
export const formatPricingSchedule = (doctor, weeklyFreeUsed = 0) => {
  const weeklyFreeLimit = doctor.weeklyFreeLimit ?? 0;
  const remainingFreeThisWeek = Math.max(0, weeklyFreeLimit - weeklyFreeUsed);

  return {
    clinicPrice: doctor.clinicPrice ?? doctor.fees ?? null,
    onlineVideoPrice: doctor.onlineVideoPrice ?? doctor.fees ?? null,
    onlineChatPrice: doctor.onlineChatPrice ?? doctor.fees ?? null,
    fees: doctor.fees ?? null,
    offersFreeConsultation: Boolean(doctor.offersFreeConsultation),
    weeklyFreeLimit,
    weeklyFreeUsed,
    remainingFreeThisWeek,
    workDays: Array.isArray(doctor.workDays) ? doctor.workDays : [],
    workingHours: doctor.workingHours ?? null,
    availableSlots: Array.isArray(doctor.availableSlots) ? doctor.availableSlots : [],
    supportsOnline: Boolean(doctor.supportsOnline),
    waitingTime: doctor.waitingTime ?? '20 دقيقة',
  };
};

/**
 * Serializes a DoctorProfile for directory listing or detailed view.
 */
export const formatDoctorSummary = (
  doctor,
  { averageRating = 0, reviewsCount = 0, weeklyFreeUsed = 0 } = {}
) => {
  const pricingSchedule = formatPricingSchedule(doctor, weeklyFreeUsed);

  return {
    id: doctor.id,
    userId: doctor.userId,
    name: doctor.user?.name ?? null,
    email: doctor.user?.email ?? null,
    phone: doctor.user?.phone ?? null,
    country: doctor.user?.country ?? null,
    city: doctor.user?.city ?? null,
    specialization: doctor.specialization,
    academicDegree: doctor.academicDegree,
    experienceYears: doctor.experienceYears ?? null,
    workPlace: doctor.workPlace ?? null,
    workingHours: doctor.workingHours ?? null,
    fees: doctor.fees ?? null,
    bio: doctor.bio ?? null,
    isAvailable: Boolean(doctor.isAvailable),
    supportsOnline: Boolean(doctor.supportsOnline),
    isVerifiedLupusSpecialist: Boolean(doctor.isVerifiedLupusSpecialist),
    waitingTime: doctor.waitingTime ?? '20 دقيقة',
    workDays: pricingSchedule.workDays,
    availableSlots: pricingSchedule.availableSlots,
    offersFreeConsultation: pricingSchedule.offersFreeConsultation,
    weeklyFreeLimit: pricingSchedule.weeklyFreeLimit,
    weeklyFreeUsed: pricingSchedule.weeklyFreeUsed,
    remainingFreeThisWeek: pricingSchedule.remainingFreeThisWeek,
    averageRating,
    reviewsCount,
    pricingSchedule,
    createdAt: doctor.createdAt instanceof Date ? doctor.createdAt.toISOString() : doctor.createdAt,
    updatedAt: doctor.updatedAt instanceof Date ? doctor.updatedAt.toISOString() : doctor.updatedAt,
  };
};

/**
 * Serializes a DoctorBooking record for doctor portal or patient views.
 */
export const formatBooking = (booking, todayStr = getLocalDateString()) => {
  const appointmentDate = toDateString(booking.appointmentDate);

  const result = {
    id: booking.id,
    doctorId: booking.doctorId,
    patientId: booking.patientId,
    mode: booking.mode,
    appointmentDate,
    timeSlot: booking.timeSlot,
    priceEgp: booking.priceEgp,
    patientNote: booking.patientNote ?? null,
    status: booking.status,
    isToday: appointmentDate === todayStr,
    createdAt: booking.createdAt instanceof Date ? booking.createdAt.toISOString() : booking.createdAt,
    updatedAt: booking.updatedAt instanceof Date ? booking.updatedAt.toISOString() : booking.updatedAt,
  };

  if (booking.patient) {
    result.patient = {
      id: booking.patient.id,
      userId: booking.patient.userId,
      name: booking.patient.user?.name ?? null,
      lupusType: booking.patient.lupusType ?? null,
      city: booking.patient.user?.city ?? null,
    };
  }

  if (booking.doctor) {
    result.doctor = {
      id: booking.doctor.id,
      name: booking.doctor.user?.name ?? null,
      specialization: booking.doctor.specialization,
      academicDegree: booking.doctor.academicDegree,
      workPlace: booking.doctor.workPlace ?? null,
      city: booking.doctor.user?.city ?? null,
    };
  }

  return result;
};

/**
 * Serializes a DoctorReview record with helpfulCount and isMarkedHelpfulByMe.
 */
export const formatReview = (review, currentUserId = null) => {
  const votes = Array.isArray(review.helpfulVotes) ? review.helpfulVotes : [];
  const helpfulCount =
    review._count?.helpfulVotes !== undefined ? review._count.helpfulVotes : votes.length;
  const isMarkedHelpfulByMe = currentUserId
    ? votes.some((v) => v.userId === currentUserId)
    : false;
  const resolvedReviewerName = review.reviewerName ?? review.patient?.user?.name ?? null;

  const result = {
    id: review.id,
    doctorId: review.doctorId,
    patientId: review.patientId,
    reviewerName: resolvedReviewerName,
    rating: review.rating,
    comment: review.comment,
    tags: Array.isArray(review.tags) ? review.tags : [],
    helpfulCount,
    isMarkedHelpfulByMe,
    createdAt: review.createdAt instanceof Date ? review.createdAt.toISOString() : review.createdAt,
  };

  if (review.patient) {
    result.patient = {
      id: review.patient.id,
      name: resolvedReviewerName,
    };
  }

  return result;
};

/**
 * Serializes a DoctorInquiry record with computed isAnswered.
 */
export const formatInquiry = (inquiry) => {
  const result = {
    id: inquiry.id,
    doctorId: inquiry.doctorId,
    patientId: inquiry.patientId,
    question: inquiry.question,
    doctorReply: inquiry.doctorReply ?? null,
    suggestedBooking: Boolean(inquiry.suggestedBooking),
    isAnswered: Boolean(inquiry.doctorReply),
    repliedAt:
      inquiry.repliedAt instanceof Date
        ? inquiry.repliedAt.toISOString()
        : inquiry.repliedAt ?? null,
    createdAt: inquiry.createdAt instanceof Date ? inquiry.createdAt.toISOString() : inquiry.createdAt,
  };

  if (inquiry.patient) {
    result.patient = {
      id: inquiry.patient.id,
      userId: inquiry.patient.userId,
      name: inquiry.patient.user?.name ?? null,
      lupusType: inquiry.patient.lupusType ?? null,
    };
  }

  if (inquiry.doctor) {
    result.doctor = {
      id: inquiry.doctor.id,
      name: inquiry.doctor.user?.name ?? null,
      specialization: inquiry.doctor.specialization,
      academicDegree: inquiry.doctor.academicDegree,
    };
  }

  return result;
};

/**
 * Serializes a chat peer user for Doctor-Patient Chat.
 */
export const formatDoctorChatPeer = (user) => ({
  userId: user.id,
  name: user.name,
  role: user.role,
  isOnline: isUserOnline(user.id),
  lastSeenAt:
    user.lastSeenAt instanceof Date ? user.lastSeenAt.toISOString() : user.lastSeenAt ?? null,
});

/**
 * Serializes a ChatMessage for Doctor-Patient Chat with isFromDoctor and isMe flags.
 */
export const formatDoctorChatMessage = (message, viewerUserId, doctorUserId) => ({
  id: message.id,
  threadId: message.threadId,
  senderId: message.senderId,
  text: message.text,
  isFromDoctor: message.senderId === doctorUserId,
  isMe: message.senderId === viewerUserId,
  createdAt:
    message.createdAt instanceof Date ? message.createdAt.toISOString() : message.createdAt,
});
