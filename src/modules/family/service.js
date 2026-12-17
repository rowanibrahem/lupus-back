import { prisma } from '../../config/prisma.js';
import { emitToUser } from '../../config/socket.js';
import { notifyUser } from '../notifications/notificationDispatcher.js';
import { ApiError } from '../../utils/apiError.js';
import {
  buildDoseLogMap,
  formatMedication,
  getAllDosesForDate,
  getLocalDateString,
  parseDateOnly,
} from '../medications/helpers.js';
import { formatMedicalTest } from '../medical-tests/helpers.js';
import {
  addDaysToDateString,
  parseEndOfDayUtc,
  parseStartOfDayUtc,
  toLocalDateString,
} from '../symptoms/helpers.js';
import {
  buildPagination,
  formatCaregiverProfile,
  formatEncouragementMessage,
  formatLinkedPatient,
  formatReceivedEncouragementMessage,
} from './helpers.js';

const medicationInclude = {
  phases: {
    orderBy: [{ orderIndex: 'asc' }, { startDate: 'asc' }],
  },
  prescribedByDoctor: {
    include: {
      user: {
        select: {
          name: true,
        },
      },
    },
  },
};

const getFamilyProfileByUserId = async (userId) => {
  const family = await prisma.familyProfile.findUnique({
    where: { userId },
    include: {
      user: {
        select: {
          name: true,
        },
      },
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
  });

  if (!family) {
    throw ApiError.notFound('Family profile not found');
  }

  return family;
};

const getPatientProfileByUserId = async (userId) => {
  const patient = await prisma.patientProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      userId: true,
    },
  });

  if (!patient) {
    throw ApiError.notFound('Patient profile not found');
  }

  return patient;
};

export const getFamilyDashboard = async (userId) => {
  const family = await getFamilyProfileByUserId(userId);
  const caregiver = formatCaregiverProfile(family);

  if (!family.linkedPatientId || !family.linkedPatient) {
    return {
      isLinked: false,
      caregiver,
      linkedPatient: null,
      todaySummary: null,
      todayDoses: [],
      upcomingTests: [],
      recentEncouragements: [],
    };
  }

  const patient = family.linkedPatient;
  const patientId = patient.id;
  const now = new Date();
  const todayMedStr = getLocalDateString(now);
  const todaySymStr = toLocalDateString(now);
  const from30DaysStr = addDaysToDateString(todaySymStr, -29);

  const [
    medications,
    todayDoseLogs,
    scheduledTests,
    flareSymptomLogs,
    recentEncouragementsRaw,
    unreadMessagesByPatientCount,
  ] = await Promise.all([
    prisma.medication.findMany({
      where: { patientId },
      include: medicationInclude,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.doseLog.findMany({
      where: {
        patientId,
        date: parseDateOnly(todayMedStr),
      },
    }),
    prisma.medicalTest.findMany({
      where: {
        patientId,
        type: 'scheduledTest',
        isCompleted: false,
      },
      include: {
        files: {
          orderBy: { uploadedAt: 'asc' },
        },
      },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    }),
    prisma.symptomLog.findMany({
      where: {
        patientId,
        severity: { gte: 4 },
        dateTime: {
          gte: parseStartOfDayUtc(from30DaysStr),
          lte: parseEndOfDayUtc(todaySymStr),
        },
      },
      select: {
        dateTime: true,
      },
    }),
    prisma.familyEncouragementMessage.findMany({
      where: {
        familyProfileId: family.id,
        patientId,
      },
      orderBy: { sentAt: 'desc' },
      take: 10,
    }),
    prisma.familyEncouragementMessage.count({
      where: {
        familyProfileId: family.id,
        patientId,
        isRead: false,
      },
    }),
  ]);

  const formattedMeds = medications.map((med) => formatMedication(med, now));
  const doseLogMap = buildDoseLogMap(todayDoseLogs);
  const todayDoses = getAllDosesForDate(formattedMeds, todayMedStr, doseLogMap, now);

  let takenCount = 0;
  let overdueCount = 0;
  let missedCount = 0;
  for (const dose of todayDoses) {
    if (dose.status === 'taken') takenCount += 1;
    else if (dose.status === 'overdue') overdueCount += 1;
    else if (dose.status === 'missed') missedCount += 1;
  }

  const totalTodayDoses = todayDoses.length;
  const adherencePercent =
    totalTodayDoses > 0 ? Math.round((takenCount / totalTodayDoses) * 100) : 0;

  const upcomingTests = scheduledTests
    .map((test) => formatMedicalTest(test, now))
    .filter((test) => !test.isCompleted && !test.hasResults)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      const aMin = a.time ? a.time.hour * 60 + a.time.minute : 0;
      const bMin = b.time ? b.time.hour * 60 + b.time.minute : 0;
      return aMin - bMin;
    });

  const flareDays = new Set(flareSymptomLogs.map((log) => toLocalDateString(log.dateTime)));

  return {
    isLinked: true,
    caregiver,
    linkedPatient: formatLinkedPatient(patient),
    todaySummary: {
      takenCount,
      overdueCount,
      missedCount,
      totalTodayDoses,
      adherencePercent,
      upcomingTestsCount: upcomingTests.length,
      last30DaysFlareDays: flareDays.size,
      unreadMessagesByPatientCount,
    },
    todayDoses,
    upcomingTests,
    recentEncouragements: recentEncouragementsRaw.map(formatEncouragementMessage),
  };
};

export const updateAlertSettings = async (userId, payload) => {
  const family = await getFamilyProfileByUserId(userId);

  const updateData = {};
  if (payload.notifyMissedDose !== undefined) {
    updateData.notifyMissedDose = payload.notifyMissedDose;
  }
  if (payload.notifyUpcomingTest !== undefined) {
    updateData.notifyUpcomingTest = payload.notifyUpcomingTest;
  }

  const updated = await prisma.familyProfile.update({
    where: { id: family.id },
    data: updateData,
    select: {
      notifyMissedDose: true,
      notifyUpcomingTest: true,
    },
  });

  return updated;
};

export const sendEncouragementMessage = async (userId, payload) => {
  const family = await getFamilyProfileByUserId(userId);

  if (!family.linkedPatientId || !family.linkedPatient) {
    throw ApiError.badRequest('Please link a patient first');
  }

  const created = await prisma.familyEncouragementMessage.create({
    data: {
      familyProfileId: family.id,
      patientId: family.linkedPatientId,
      text: payload.text,
    },
  });

  const message = formatEncouragementMessage(created);

  emitToUser(family.linkedPatient.userId, 'family:encouragement:new', {
    ...message,
    sender: {
      name: family.user?.name ?? null,
      kinship: family.kinship,
    },
  });

  void notifyUser({
    userId: family.linkedPatient.userId,
    title: `رسالة تشجيع من ${family.user?.name || 'عائلتك'}`,
    body: payload.text.slice(0, 120),
    type: 'familyEncouragement',
    data: { messageId: created.id, familyProfileId: family.id },
  });

  return { message };
};

export const listSentEncouragements = async (userId, query = {}) => {
  const family = await getFamilyProfileByUserId(userId);
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;

  if (!family.linkedPatientId) {
    return {
      encouragements: [],
      pagination: buildPagination(page, limit, 0),
    };
  }

  const where = {
    familyProfileId: family.id,
    patientId: family.linkedPatientId,
  };

  const skip = (page - 1) * limit;

  const [total, items] = await Promise.all([
    prisma.familyEncouragementMessage.count({ where }),
    prisma.familyEncouragementMessage.findMany({
      where,
      orderBy: { sentAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    encouragements: items.map(formatEncouragementMessage),
    pagination: buildPagination(page, limit, total),
  };
};

export const listLinkedPatientTests = async (userId, query = {}) => {
  const family = await getFamilyProfileByUserId(userId);
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;

  if (!family.linkedPatientId) {
    return {
      tests: [],
      pagination: buildPagination(page, limit, 0),
    };
  }

  const where = {
    patientId: family.linkedPatientId,
  };
  const skip = (page - 1) * limit;
  const now = new Date();

  const [total, records] = await Promise.all([
    prisma.medicalTest.count({ where }),
    prisma.medicalTest.findMany({
      where,
      include: {
        files: {
          orderBy: { uploadedAt: 'asc' },
        },
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: limit,
    }),
  ]);

  return {
    tests: records.map((test) => formatMedicalTest(test, now)),
    pagination: buildPagination(page, limit, total),
  };
};

export const listReceivedEncouragements = async (userId, query = {}) => {
  const patient = await getPatientProfileByUserId(userId);
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const where = {
    patientId: patient.id,
  };

  const [total, unreadCount, items] = await Promise.all([
    prisma.familyEncouragementMessage.count({ where }),
    prisma.familyEncouragementMessage.count({
      where: {
        patientId: patient.id,
        isRead: false,
      },
    }),
    prisma.familyEncouragementMessage.findMany({
      where,
      include: {
        familyProfile: {
          select: {
            kinship: true,
            user: {
              select: {
                name: true,
              },
            },
          },
        },
      },
      orderBy: { sentAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    encouragements: items.map(formatReceivedEncouragementMessage),
    unreadCount,
    pagination: buildPagination(page, limit, total),
  };
};

export const markEncouragementAsRead = async (userId, messageId) => {
  const patient = await getPatientProfileByUserId(userId);

  const existing = await prisma.familyEncouragementMessage.findFirst({
    where: {
      id: messageId,
      patientId: patient.id,
    },
    include: {
      familyProfile: {
        select: {
          kinship: true,
          user: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  });

  if (!existing) {
    throw ApiError.notFound('Encouragement message not found');
  }

  const updated = existing.isRead
    ? existing
    : await prisma.familyEncouragementMessage.update({
        where: { id: existing.id },
        data: { isRead: true },
        include: {
          familyProfile: {
            select: {
              kinship: true,
              user: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
      });

  return {
    encouragement: formatReceivedEncouragementMessage(updated),
  };
};
