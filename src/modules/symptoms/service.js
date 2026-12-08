import { prisma } from '../../config/prisma.js';
import { ApiError } from '../../utils/apiError.js';
import {
  addDaysToDateString,
  buildSymptomCalendar,
  buildSymptomReport,
  formatSymptomLog,
  getCurrentWeekSatToFri,
  getLast30DaysBuckets,
  getMonthRange,
  parseEndOfDayUtc,
  parseStartOfDayUtc,
  toLocalDateString,
} from './helpers.js';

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

const getOwnedSymptomLog = async (logId, patientId) => {
  const log = await prisma.symptomLog.findFirst({
    where: {
      id: logId,
      patientId,
    },
  });

  if (!log) {
    throw ApiError.notFound('Symptom log not found');
  }

  return log;
};

const getSymptomReportForPatientId = async (patientId, days = 30) => {
  const now = new Date();
  const todayStr = toLocalDateString(now);
  const to = todayStr;
  const from = addDaysToDateString(todayStr, -(days - 1));
  const prevTo = addDaysToDateString(from, -1);
  const prevFrom = addDaysToDateString(from, -days);

  const [currentLogs, previousLogs] = await Promise.all([
    prisma.symptomLog.findMany({
      where: {
        patientId,
        dateTime: {
          gte: parseStartOfDayUtc(from),
          lte: parseEndOfDayUtc(to),
        },
      },
      orderBy: [{ dateTime: 'desc' }, { createdAt: 'desc' }],
    }),
    prisma.symptomLog.findMany({
      where: {
        patientId,
        dateTime: {
          gte: parseStartOfDayUtc(prevFrom),
          lte: parseEndOfDayUtc(prevTo),
        },
      },
      select: {
        severity: true,
        dateTime: true,
        createdAt: true,
      },
    }),
  ]);

  return buildSymptomReport(currentLogs, previousLogs, days, from, to);
};

export const listSymptomLogs = async (userId, query = {}) => {
  const patient = await getPatientProfileByUserId(userId);

  const where = {
    patientId: patient.id,
  };

  if (query.date) {
    where.dateTime = {
      gte: parseStartOfDayUtc(query.date),
      lte: parseEndOfDayUtc(query.date),
    };
  } else if (query.from || query.to) {
    where.dateTime = {};
    if (query.from) {
      where.dateTime.gte = parseStartOfDayUtc(query.from);
    }
    if (query.to) {
      where.dateTime.lte = parseEndOfDayUtc(query.to);
    }
  }

  let effectiveMinSeverity =
    query.minSeverity !== undefined ? Number(query.minSeverity) : undefined;
  if (query.flareOnly === 'true') {
    effectiveMinSeverity =
      effectiveMinSeverity !== undefined ? Math.max(effectiveMinSeverity, 4) : 4;
  }
  if (effectiveMinSeverity !== undefined) {
    where.severity = { gte: effectiveMinSeverity };
  }

  if (query.symptom) {
    where.symptoms = { has: query.symptom };
  }

  if (query.trigger) {
    where.triggers = { has: query.trigger };
  }

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const [total, logs] = await Promise.all([
    prisma.symptomLog.count({ where }),
    prisma.symptomLog.findMany({
      where,
      orderBy: [{ dateTime: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: limit,
    }),
  ]);

  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

  return {
    logs: logs.map(formatSymptomLog),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
    },
  };
};

export const getSymptomCalendar = async (userId, query = {}) => {
  const patient = await getPatientProfileByUserId(userId);
  const now = new Date();
  const todayStr = toLocalDateString(now);
  const resolvedMonth = query.month || todayStr.slice(0, 7);

  const monthInfo = getMonthRange(resolvedMonth);
  const weekInfo = getCurrentWeekSatToFri(todayStr);
  const bucketsInfo = getLast30DaysBuckets(todayStr);

  const logs = await prisma.symptomLog.findMany({
    where: {
      patientId: patient.id,
      OR: [
        {
          dateTime: {
            gte: parseStartOfDayUtc(monthInfo.startDateStr),
            lte: parseEndOfDayUtc(monthInfo.endDateStr),
          },
        },
        {
          dateTime: {
            gte: parseStartOfDayUtc(weekInfo.startDateStr),
            lte: parseEndOfDayUtc(weekInfo.endDateStr),
          },
        },
        {
          dateTime: {
            gte: parseStartOfDayUtc(bucketsInfo.startDateStr),
            lte: parseEndOfDayUtc(bucketsInfo.endDateStr),
          },
        },
      ],
    },
    orderBy: [{ dateTime: 'desc' }, { createdAt: 'desc' }],
  });

  return buildSymptomCalendar(logs, resolvedMonth, now);
};

export const getSymptomReport = async (userId, query = {}) => {
  const patient = await getPatientProfileByUserId(userId);
  const days = Number(query.days) || 30;
  return getSymptomReportForPatientId(patient.id, days);
};

export const getSymptomLogById = async (userId, logId) => {
  const patient = await getPatientProfileByUserId(userId);
  const log = await getOwnedSymptomLog(logId, patient.id);
  return formatSymptomLog(log);
};

export const createSymptomLog = async (userId, payload) => {
  const patient = await getPatientProfileByUserId(userId);

  const log = await prisma.symptomLog.create({
    data: {
      patientId: patient.id,
      dateTime: payload.dateTime ?? new Date(),
      severity: payload.severity,
      symptoms: payload.symptoms ?? [],
      customSymptoms: payload.customSymptoms ?? [],
      triggers: payload.triggers ?? [],
      medicationAdherence: payload.medicationAdherence ?? 'yes',
      notes: payload.notes ?? null,
    },
  });

  return formatSymptomLog(log);
};

export const updateSymptomLog = async (userId, logId, payload) => {
  const patient = await getPatientProfileByUserId(userId);
  const existing = await getOwnedSymptomLog(logId, patient.id);

  const effectiveSeverity = payload.severity !== undefined ? payload.severity : existing.severity;
  const effectiveSymptoms = payload.symptoms !== undefined ? payload.symptoms : existing.symptoms;
  const effectiveCustomSymptoms =
    payload.customSymptoms !== undefined ? payload.customSymptoms : existing.customSymptoms;

  if (
    effectiveSeverity > 1 &&
    effectiveSymptoms.length === 0 &&
    effectiveCustomSymptoms.length === 0
  ) {
    throw ApiError.badRequest('Validation failed', [
      {
        path: 'body.symptoms',
        message: 'At least one symptom or custom symptom is required when severity is greater than 1',
      },
    ]);
  }

  const updateData = {};
  if (payload.dateTime !== undefined) updateData.dateTime = payload.dateTime;
  if (payload.severity !== undefined) updateData.severity = payload.severity;
  if (payload.symptoms !== undefined) updateData.symptoms = payload.symptoms;
  if (payload.customSymptoms !== undefined) updateData.customSymptoms = payload.customSymptoms;
  if (payload.triggers !== undefined) updateData.triggers = payload.triggers;
  if (payload.medicationAdherence !== undefined) {
    updateData.medicationAdherence = payload.medicationAdherence;
  }
  if (payload.notes !== undefined) updateData.notes = payload.notes;

  const updated = await prisma.symptomLog.update({
    where: { id: logId },
    data: updateData,
  });

  return formatSymptomLog(updated);
};

export const deleteSymptomLog = async (userId, logId) => {
  const patient = await getPatientProfileByUserId(userId);
  await getOwnedSymptomLog(logId, patient.id);

  await prisma.symptomLog.delete({
    where: { id: logId },
  });

  return { id: logId };
};

export const getPatientSymptomReportForCaregiver = async (requesterUser, patientId, query = {}) => {
  if (requesterUser.role === 'FAMILY') {
    const familyProfile = await prisma.familyProfile.findUnique({
      where: { userId: requesterUser.id },
      select: { linkedPatientId: true },
    });

    if (!familyProfile || familyProfile.linkedPatientId !== patientId) {
      throw ApiError.forbidden(
        'You are only authorized to view symptom reports for your linked patient'
      );
    }
  }

  const patient = await prisma.patientProfile.findUnique({
    where: { id: patientId },
    include: {
      user: {
        select: { name: true },
      },
    },
  });

  if (!patient) {
    throw ApiError.notFound('Patient not found');
  }

  const days = Number(query.days) || 30;
  const report = await getSymptomReportForPatientId(patient.id, days);

  return {
    patient: {
      id: patient.id,
      name: patient.user.name,
      lupusType: patient.lupusType ?? null,
    },
    report,
  };
};
