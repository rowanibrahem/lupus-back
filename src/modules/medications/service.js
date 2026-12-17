import { prisma } from '../../config/prisma.js';
import { ApiError } from '../../utils/apiError.js';
import { notifyUser } from '../notifications/notificationDispatcher.js';
import {
  buildDoseLogMap,
  calculateAdherenceStats,
  calculateTreatmentProgress,
  formatDoseLog,
  formatMedication,
  getAdherenceRange,
  getAllDosesForDate,
  getDateRangeList,
  getDaySummaryStatus,
  getLocalDateString,
  getLocalMonthString,
  getMedicationDosesForDate,
  getMonthBounds,
  getPhaseForDate,
  isDayScheduledInPhase,
  parseDateOnly,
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

const getPatientProfileByUserId = async (userId) => {
  const patient = await prisma.patientProfile.findUnique({
    where: { userId },
    include: {
      user: { select: { name: true } },
    },
  });
  if (!patient) {
    throw ApiError.notFound('Patient profile not found');
  }
  return patient;
};

const getDoctorProfileByUserId = async (userId) => {
  const doctor = await prisma.doctorProfile.findUnique({
    where: { userId },
  });
  if (!doctor) {
    throw ApiError.notFound('Doctor profile not found');
  }
  return doctor;
};

const getOwnedMedication = async (medicationId, patientId, includeDoseLogs = false) => {
  const medication = await prisma.medication.findUnique({
    where: { id: medicationId },
    include: {
      ...medicationInclude,
      ...(includeDoseLogs
        ? {
            doseLogs: {
              orderBy: [{ date: 'desc' }, { timeIndex: 'asc' }],
            },
          }
        : {}),
    },
  });

  if (!medication) {
    throw ApiError.notFound('Medication not found');
  }

  if (medication.patientId !== patientId) {
    throw ApiError.forbidden('You do not have permission to access this medication');
  }

  return medication;
};

const preparePhasesForCreate = (phases) => {
  return [...phases]
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .map((phase, index) => ({
      orderIndex: index,
      startDate: parseDateOnly(phase.startDate),
      endDate: phase.endDate ? parseDateOnly(phase.endDate) : null,
      dosage: phase.dosage,
      quantityCount: phase.quantityCount,
      quantityUnit: phase.quantityUnit ?? 'قرص',
      frequency: phase.frequency ?? 'daily',
      doseTimes: phase.doseTimes.map((t) => ({ hour: t.hour, minute: t.minute })),
      mealTiming: phase.mealTiming ?? 'قبل الفطار',
    }));
};

export const createMedicationForPatient = async (userId, payload) => {
  const patient = await getPatientProfileByUserId(userId);
  const phasesData = preparePhasesForCreate(payload.phases);

  const medication = await prisma.medication.create({
    data: {
      patientId: patient.id,
      name: payload.name,
      scientificName: payload.scientificName ?? null,
      reminderBeforeMinutes: payload.reminderBeforeMinutes ?? 15,
      repeatReminderEveryMinutes: payload.repeatReminderEveryMinutes ?? 15,
      notes: payload.notes ?? null,
      phases: {
        create: phasesData,
      },
    },
    include: medicationInclude,
  });

  return formatMedication(medication);
};

export const doctorCreateMedicationForPatient = async (doctorUserId, patientId, payload) => {
  const doctor = await getDoctorProfileByUserId(doctorUserId);

  const patient = await prisma.patientProfile.findUnique({
    where: { id: patientId },
  });
  if (!patient) {
    throw ApiError.notFound('Patient not found');
  }

  const phasesData = preparePhasesForCreate(payload.phases);

  const medication = await prisma.medication.create({
    data: {
      patientId: patient.id,
      prescribedByDoctorId: doctor.id,
      name: payload.name,
      scientificName: payload.scientificName ?? null,
      reminderBeforeMinutes: payload.reminderBeforeMinutes ?? 15,
      repeatReminderEveryMinutes: payload.repeatReminderEveryMinutes ?? 15,
      notes: payload.notes ?? null,
      phases: {
        create: phasesData,
      },
    },
    include: medicationInclude,
  });

  void notifyUser({
    userId: patient.userId,
    title: 'وصفة دوائية جديدة',
    body: `أضاف طبيبك دواء "${medication.name}" إلى جدول أدويتك`,
    type: 'doctorBooking',
    data: { medicationId: medication.id, doctorId: doctor.id },
  });

  return formatMedication(medication);
};

export const listPatientMedications = async (userId, query = {}) => {
  const patient = await getPatientProfileByUserId(userId);
  const now = new Date();
  const targetDate = query.date || getLocalDateString(now);

  const medications = await prisma.medication.findMany({
    where: { patientId: patient.id },
    include: medicationInclude,
    orderBy: { createdAt: 'desc' },
  });

  const formattedMeds = medications.map((m) => formatMedication(m, now));

  const logDateFilter = {};
  if (query.from) logDateFilter.gte = parseDateOnly(query.from);
  if (query.to) logDateFilter.lte = parseDateOnly(query.to);
  const hasRangeFilter = Boolean(query.from || query.to);

  const [responseDoseLogs, targetDateLogs] = await Promise.all([
    prisma.doseLog.findMany({
      where: {
        patientId: patient.id,
        ...(hasRangeFilter ? { date: logDateFilter } : {}),
      },
      orderBy: [{ date: 'desc' }, { timeIndex: 'asc' }],
    }),
    hasRangeFilter
      ? prisma.doseLog.findMany({
          where: {
            patientId: patient.id,
            date: parseDateOnly(targetDate),
          },
        })
      : Promise.resolve(null),
  ]);

  const mapSourceLogs = hasRangeFilter ? [...responseDoseLogs, ...(targetDateLogs || [])] : responseDoseLogs;
  const doseLogMap = buildDoseLogMap(mapSourceLogs);

  const dosesForDate = getAllDosesForDate(formattedMeds, targetDate, doseLogMap, now);

  return {
    medications: formattedMeds,
    doseLogs: responseDoseLogs.map(formatDoseLog),
    dosesForDate,
  };
};

export const getPatientAdherence = async (userId, query = {}) => {
  const patient = await getPatientProfileByUserId(userId);
  const now = new Date();
  const range = query.range || 'week';
  const targetDate = query.date || getLocalDateString(now);
  const { from, to } = getAdherenceRange(range, targetDate);

  const [medications, doseLogs] = await Promise.all([
    prisma.medication.findMany({
      where: { patientId: patient.id },
      include: medicationInclude,
    }),
    prisma.doseLog.findMany({
      where: {
        patientId: patient.id,
        date: {
          gte: parseDateOnly(from),
          lte: parseDateOnly(to),
        },
      },
    }),
  ]);

  const formattedMeds = medications.map((m) => formatMedication(m, now));
  const doseLogMap = buildDoseLogMap(doseLogs);
  const stats = calculateAdherenceStats(formattedMeds, doseLogMap, from, to, now);

  return {
    range,
    from,
    to,
    ...stats,
  };
};

export const getMedicationDetails = async (userId, medicationId, query = {}) => {
  const patient = await getPatientProfileByUserId(userId);
  const medicationRecord = await getOwnedMedication(medicationId, patient.id, true);

  const now = new Date();
  const todayStr = getLocalDateString(now);
  const selectedDate = query.date || todayStr;
  const monthStr = query.month || getLocalMonthString(now);

  const formattedMed = formatMedication(medicationRecord, now);
  const doseLogMap = buildDoseLogMap(medicationRecord.doseLogs);

  const treatmentProgress = calculateTreatmentProgress(formattedMed, now);

  let adherenceStats = {
    takenCount: 0,
    missedCount: 0,
    overdueCount: 0,
    totalDueSoFar: 0,
    adherencePercentage: 0,
  };
  if (formattedMed.startDate && formattedMed.startDate <= todayStr) {
    const adherenceEnd =
      formattedMed.endDate && formattedMed.endDate < todayStr ? formattedMed.endDate : todayStr;
    adherenceStats = calculateAdherenceStats(
      [formattedMed],
      doseLogMap,
      formattedMed.startDate,
      adherenceEnd,
      now
    );
  }

  const { from: monthFrom, to: monthTo } = getMonthBounds(monthStr);
  const monthDays = getDateRangeList(monthFrom, monthTo);
  const monthlyCalendar = monthDays.map((dayStr) => {
    const doses = getMedicationDosesForDate(formattedMed, dayStr, doseLogMap, now);
    const status = getDaySummaryStatus(doses.map((d) => d.status));
    return { date: dayStr, status };
  });

  const selectedDayDoses = getMedicationDosesForDate(formattedMed, selectedDate, doseLogMap, now);

  return {
    medication: formattedMed,
    treatmentProgress,
    adherenceStats,
    monthlyCalendar,
    selectedDayDoses,
    doseLogs: medicationRecord.doseLogs.map(formatDoseLog),
  };
};

export const updateMedication = async (userId, medicationId, payload) => {
  const patient = await getPatientProfileByUserId(userId);
  await getOwnedMedication(medicationId, patient.id);

  const updateData = {};
  if (payload.name !== undefined) updateData.name = payload.name;
  if (payload.scientificName !== undefined) updateData.scientificName = payload.scientificName;
  if (payload.reminderBeforeMinutes !== undefined) {
    updateData.reminderBeforeMinutes = payload.reminderBeforeMinutes;
  }
  if (payload.repeatReminderEveryMinutes !== undefined) {
    updateData.repeatReminderEveryMinutes = payload.repeatReminderEveryMinutes;
  }
  if (payload.notes !== undefined) updateData.notes = payload.notes;

  const updated = await prisma.$transaction(async (tx) => {
    if (payload.phases) {
      await tx.medicationPhase.deleteMany({
        where: { medicationId },
      });

      const phasesData = preparePhasesForCreate(payload.phases);
      await tx.medicationPhase.createMany({
        data: phasesData.map((p) => ({
          ...p,
          medicationId,
        })),
      });
    }

    return tx.medication.update({
      where: { id: medicationId },
      data: updateData,
      include: medicationInclude,
    });
  });

  return formatMedication(updated);
};

export const deleteMedication = async (userId, medicationId) => {
  const patient = await getPatientProfileByUserId(userId);
  await getOwnedMedication(medicationId, patient.id);

  await prisma.medication.delete({
    where: { id: medicationId },
  });

  return { id: medicationId };
};

export const checkDose = async (userId, medicationId, { date, timeIndex }) => {
  const patient = await getPatientProfileByUserId(userId);
  const medicationRecord = await getOwnedMedication(medicationId, patient.id);
  const formattedMed = formatMedication(medicationRecord);

  const phase = getPhaseForDate(formattedMed.phases, date);
  if (!phase || !isDayScheduledInPhase(phase, date)) {
    throw ApiError.badRequest('No dose is scheduled for this medication on the selected date');
  }
  if (timeIndex < 0 || timeIndex >= phase.doseTimes.length) {
    throw ApiError.badRequest(
      `Invalid timeIndex ${timeIndex}. This phase has ${phase.doseTimes.length} scheduled dose time(s)`
    );
  }

  const parsedDate = parseDateOnly(date);

  const doseLog = await prisma.doseLog.upsert({
    where: {
      medicationId_date_timeIndex: {
        medicationId,
        date: parsedDate,
        timeIndex,
      },
    },
    update: {},
    create: {
      medicationId,
      patientId: patient.id,
      date: parsedDate,
      timeIndex,
    },
  });

  return formatDoseLog(doseLog);
};

export const uncheckDose = async (userId, medicationId, { date, timeIndex }) => {
  const patient = await getPatientProfileByUserId(userId);
  await getOwnedMedication(medicationId, patient.id);

  const parsedDate = parseDateOnly(date);

  const result = await prisma.doseLog.deleteMany({
    where: {
      medicationId,
      date: parsedDate,
      timeIndex,
    },
  });

  return {
    medicationId,
    date,
    timeIndex,
    deleted: result.count > 0,
  };
};

export const getPatientMedicationsForCaregiver = async (requesterUser, patientId, query = {}) => {
  if (requesterUser.role === 'FAMILY') {
    const familyProfile = await prisma.familyProfile.findUnique({
      where: { userId: requesterUser.id },
      select: { linkedPatientId: true },
    });

    if (!familyProfile || familyProfile.linkedPatientId !== patientId) {
      throw ApiError.forbidden('You are only authorized to view medications for your linked patient');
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

  const now = new Date();
  const targetDate = query.date || getLocalDateString(now);
  const range = query.range || 'week';
  const { from, to } = getAdherenceRange(range, targetDate);

  const [medications, doseLogs] = await Promise.all([
    prisma.medication.findMany({
      where: { patientId: patient.id },
      include: medicationInclude,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.doseLog.findMany({
      where: {
        patientId: patient.id,
        OR: [
          {
            date: {
              gte: parseDateOnly(from),
              lte: parseDateOnly(to),
            },
          },
          {
            date: parseDateOnly(targetDate),
          },
        ],
      },
    }),
  ]);

  const formattedMeds = medications.map((m) => formatMedication(m, now));
  const doseLogMap = buildDoseLogMap(doseLogs);

  const adherenceStats = calculateAdherenceStats(formattedMeds, doseLogMap, from, to, now);
  const dosesForDate = getAllDosesForDate(formattedMeds, targetDate, doseLogMap, now);

  return {
    patient: {
      id: patient.id,
      name: patient.user.name,
      lupusType: patient.lupusType,
    },
    adherence: {
      range,
      from,
      to,
      ...adherenceStats,
    },
    dosesForDate,
    medications: formattedMeds,
  };
};
