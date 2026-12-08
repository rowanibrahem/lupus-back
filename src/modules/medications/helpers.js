const MS_PER_DAY = 86_400_000;

const pad2 = (n) => String(n).padStart(2, '0');

/**
 * Converts a Date object or YYYY-MM-DD string into a normalized "YYYY-MM-DD" string (UTC).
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
 * Formats a Date in server local time as "YYYY-MM".
 */
export const getLocalMonthString = (now = new Date()) => {
  const y = now.getFullYear();
  const m = pad2(now.getMonth() + 1);
  return `${y}-${m}`;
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
 * Returns UTC midnight timestamp in ms for a "YYYY-MM-DD" string.
 */
const toUtcMidnightMs = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

/**
 * Exact integer day difference (dateStrA - dateStrB).
 */
export const diffDays = (dateStrA, dateStrB) => {
  return Math.round((toUtcMidnightMs(dateStrA) - toUtcMidnightMs(dateStrB)) / MS_PER_DAY);
};

/**
 * Adds deltaDays to a "YYYY-MM-DD" string and returns a new "YYYY-MM-DD" string.
 */
export const addDays = (dateStr, deltaDays) => {
  const ms = toUtcMidnightMs(dateStr) + deltaDays * MS_PER_DAY;
  return toDateString(new Date(ms));
};

/**
 * Returns UTC day of week (0 = Sunday ... 6 = Saturday) for a "YYYY-MM-DD" string.
 */
export const getDayOfWeek = (dateStr) => {
  return new Date(toUtcMidnightMs(dateStr)).getUTCDay();
};

/**
 * Generates an inclusive array of "YYYY-MM-DD" strings from fromStr to toStr.
 */
export const getDateRangeList = (fromStr, toStr) => {
  if (fromStr > toStr) return [];
  const total = diffDays(toStr, fromStr) + 1;
  const result = [];
  for (let i = 0; i < total; i += 1) {
    result.push(addDays(fromStr, i));
  }
  return result;
};

/**
 * Computes Saturday-to-Friday week range or full calendar month range for a target date.
 */
export const getAdherenceRange = (range, targetDateStr) => {
  if (range === 'month') {
    const [y, m] = targetDateStr.split('-').map(Number);
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return {
      from: `${y}-${pad2(m)}-01`,
      to: `${y}-${pad2(m)}-${pad2(lastDay)}`,
    };
  }

  // Week: Saturday (0 offset) through Friday (+6)
  // JS getUTCDay(): Sun=0, Mon=1, Tue=2, Wed=3, Thu=4, Fri=5, Sat=6
  const dow = getDayOfWeek(targetDateStr);
  const offsetFromSaturday = (dow + 1) % 7;
  const from = addDays(targetDateStr, -offsetFromSaturday);
  const to = addDays(from, 6);
  return { from, to };
};

/**
 * Returns { from, to } for a "YYYY-MM" month string.
 */
export const getMonthBounds = (monthStr) => {
  const [y, m] = monthStr.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    from: `${y}-${pad2(m)}-01`,
    to: `${y}-${pad2(m)}-${pad2(lastDay)}`,
  };
};

/**
 * Checks whether a given dateStr is scheduled in a medication phase.
 * Matches Flutter MedicationDosePhase scheduling rules:
 * - daily / asNeeded => every day between startDate and endDate (or ongoing if endDate=null)
 * - everyOtherDay => (day - startDate) % 2 === 0
 * - weekly => same day of week as startDate
 */
export const isDayScheduledInPhase = (phase, dateStr) => {
  const startStr = toDateString(phase.startDate);
  const endStr = phase.endDate ? toDateString(phase.endDate) : null;

  if (dateStr < startStr) return false;
  if (endStr && dateStr > endStr) return false;

  switch (phase.frequency) {
    case 'daily':
    case 'asNeeded':
      return true;
    case 'everyOtherDay':
      return diffDays(dateStr, startStr) % 2 === 0;
    case 'weekly':
      return getDayOfWeek(dateStr) === getDayOfWeek(startStr);
    default:
      return false;
  }
};

/**
 * Returns the active phase for a specific dateStr from an ordered list of phases.
 */
export const getPhaseForDate = (phases, dateStr) => {
  if (!phases || phases.length === 0) return null;
  for (const phase of phases) {
    const startStr = toDateString(phase.startDate);
    const endStr = phase.endDate ? toDateString(phase.endDate) : null;
    if (dateStr >= startStr && (!endStr || dateStr <= endStr)) {
      return phase;
    }
  }
  return null;
};

/**
 * Computes dose status matching Flutter rules:
 * - If present in DoseLog => "taken"
 * - If date < today => "missed"
 * - If date === today and scheduled time has passed => "overdue"
 * - Otherwise => "upcoming"
 */
export const getDoseStatus = ({ isTaken, dateStr, time, now = new Date() }) => {
  if (isTaken) return 'taken';

  const todayStr = getLocalDateString(now);
  if (dateStr < todayStr) return 'missed';

  if (dateStr === todayStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const scheduledTime = new Date(y, m - 1, d, time.hour, time.minute, 0, 0);
    if (scheduledTime.getTime() < now.getTime()) {
      return 'overdue';
    }
  }

  return 'upcoming';
};

/**
 * Computes calendar day summary status matching Flutter rules:
 * - No doses => "none"
 * - All taken => "allTaken"
 * - Some taken => "partial"
 * - Any overdue => "overdue"
 * - Any missed => "missed"
 * - Otherwise => "upcoming"
 */
export const getDaySummaryStatus = (statuses) => {
  if (!statuses || statuses.length === 0) return 'none';

  const takenCount = statuses.filter((s) => s === 'taken').length;
  if (takenCount === statuses.length) return 'allTaken';
  if (takenCount > 0) return 'partial';
  if (statuses.includes('overdue')) return 'overdue';
  if (statuses.includes('missed')) return 'missed';
  return 'upcoming';
};

/**
 * Builds a fast lookup map for DoseLogs keyed by `${medicationId}|${YYYY-MM-DD}|${timeIndex}`.
 */
export const buildDoseLogMap = (doseLogs) => {
  const map = new Map();
  for (const log of doseLogs) {
    const key = `${log.medicationId}|${toDateString(log.date)}|${log.timeIndex}`;
    map.set(key, log);
  }
  return map;
};

/**
 * Formats a MedicationPhase record for API responses.
 */
export const formatPhase = (phase) => ({
  id: phase.id,
  medicationId: phase.medicationId,
  orderIndex: phase.orderIndex,
  startDate: toDateString(phase.startDate),
  endDate: phase.endDate ? toDateString(phase.endDate) : null,
  dosage: phase.dosage,
  quantityCount: phase.quantityCount,
  quantityUnit: phase.quantityUnit,
  frequency: phase.frequency,
  doseTimes: Array.isArray(phase.doseTimes) ? phase.doseTimes : [],
  mealTiming: phase.mealTiming,
});

/**
 * Formats a DoseLog record for API responses (matching Flutter DoseLogEntry).
 */
export const formatDoseLog = (log) => ({
  id: log.id,
  medicationId: log.medicationId,
  date: toDateString(log.date),
  timeIndex: log.timeIndex,
  takenAt: log.takenAt instanceof Date ? log.takenAt.toISOString() : log.takenAt,
});

/**
 * Formats a Medication record with computed Flutter MedicationModel fields:
 * isTapered, startDate, endDate, isCompleted, currentOrLatestPhase.
 */
export const formatMedication = (med, now = new Date()) => {
  const todayStr = getLocalDateString(now);
  const sortedPhases = [...(med.phases || [])]
    .sort((a, b) => {
      if (a.orderIndex !== b.orderIndex) return a.orderIndex - b.orderIndex;
      return toDateString(a.startDate).localeCompare(toDateString(b.startDate));
    })
    .map(formatPhase);

  const isTapered = sortedPhases.length > 1;
  const startDate = sortedPhases.length > 0 ? sortedPhases[0].startDate : null;

  let endDate = null;
  if (sortedPhases.length > 0) {
    const hasContinuous = sortedPhases.some((p) => p.endDate === null);
    if (!hasContinuous) {
      endDate = sortedPhases.reduce(
        (max, p) => (p.endDate > max ? p.endDate : max),
        sortedPhases[0].endDate
      );
    }
  }

  const isCompleted = endDate !== null && endDate < todayStr;

  let currentOrLatestPhase = null;
  if (sortedPhases.length > 0) {
    const activeToday = getPhaseForDate(sortedPhases, todayStr);
    if (activeToday) {
      currentOrLatestPhase = activeToday;
    } else if (todayStr < sortedPhases[0].startDate) {
      currentOrLatestPhase = sortedPhases[0];
    } else {
      const startedPhases = sortedPhases.filter((p) => p.startDate <= todayStr);
      currentOrLatestPhase =
        startedPhases.length > 0
          ? startedPhases[startedPhases.length - 1]
          : sortedPhases[sortedPhases.length - 1];
    }
  }

  const formatted = {
    id: med.id,
    patientId: med.patientId,
    prescribedByDoctorId: med.prescribedByDoctorId ?? null,
    name: med.name,
    scientificName: med.scientificName ?? null,
    reminderBeforeMinutes: med.reminderBeforeMinutes,
    repeatReminderEveryMinutes: med.repeatReminderEveryMinutes,
    notes: med.notes ?? null,
    createdAt: med.createdAt,
    updatedAt: med.updatedAt,
    phases: sortedPhases,
    isTapered,
    startDate,
    endDate,
    isCompleted,
    currentOrLatestPhase,
  };

  if (med.prescribedByDoctor) {
    formatted.prescribedByDoctor = {
      id: med.prescribedByDoctor.id,
      name: med.prescribedByDoctor.user?.name ?? null,
      specialization: med.prescribedByDoctor.specialization,
      academicDegree: med.prescribedByDoctor.academicDegree,
    };
  }

  return formatted;
};

/**
 * Generates all scheduled doses for a single medication on a specific dateStr.
 */
export const getMedicationDosesForDate = (formattedMed, dateStr, doseLogMap, now = new Date()) => {
  const phase = getPhaseForDate(formattedMed.phases, dateStr);
  if (!phase || !isDayScheduledInPhase(phase, dateStr)) {
    return [];
  }

  return phase.doseTimes.map((time, timeIndex) => {
    const log = doseLogMap.get(`${formattedMed.id}|${dateStr}|${timeIndex}`) || null;
    const status = getDoseStatus({
      isTaken: Boolean(log),
      dateStr,
      time,
      now,
    });

    return {
      medicationId: formattedMed.id,
      medicationName: formattedMed.name,
      phaseId: phase.id,
      dosage: phase.dosage,
      quantityCount: phase.quantityCount,
      quantityUnit: phase.quantityUnit,
      mealTiming: phase.mealTiming,
      frequency: phase.frequency,
      date: dateStr,
      time: { hour: time.hour, minute: time.minute },
      timeIndex,
      status,
      takenAt: log ? (log.takenAt instanceof Date ? log.takenAt.toISOString() : log.takenAt) : null,
    };
  });
};

/**
 * Generates all doses across multiple medications for a specific dateStr, sorted by time ascending.
 */
export const getAllDosesForDate = (formattedMeds, dateStr, doseLogMap, now = new Date()) => {
  const doses = [];
  for (const med of formattedMeds) {
    doses.push(...getMedicationDosesForDate(med, dateStr, doseLogMap, now));
  }

  doses.sort((a, b) => {
    const aMin = a.time.hour * 60 + a.time.minute;
    const bMin = b.time.hour * 60 + b.time.minute;
    if (aMin !== bMin) return aMin - bMin;
    return a.medicationName.localeCompare(b.medicationName);
  });

  return doses;
};

/**
 * Computes adherence stats across a list of formatted medications over [fromStr, toStr].
 */
export const calculateAdherenceStats = (formattedMeds, doseLogMap, fromStr, toStr, now = new Date()) => {
  let takenCount = 0;
  let missedCount = 0;
  let overdueCount = 0;

  const days = getDateRangeList(fromStr, toStr);
  for (const dayStr of days) {
    for (const med of formattedMeds) {
      const doses = getMedicationDosesForDate(med, dayStr, doseLogMap, now);
      for (const dose of doses) {
        if (dose.status === 'taken') takenCount += 1;
        else if (dose.status === 'missed') missedCount += 1;
        else if (dose.status === 'overdue') overdueCount += 1;
      }
    }
  }

  const totalDueSoFar = takenCount + missedCount + overdueCount;
  const adherencePercentage =
    totalDueSoFar > 0 ? Math.round((takenCount / totalDueSoFar) * 100) : 0;

  return {
    takenCount,
    missedCount,
    overdueCount,
    totalDueSoFar,
    adherencePercentage,
  };
};

/**
 * Computes treatmentProgress for a single formatted medication.
 */
export const calculateTreatmentProgress = (formattedMed, now = new Date()) => {
  const todayStr = getLocalDateString(now);
  const { startDate, endDate } = formattedMed;

  if (!startDate) {
    return {
      elapsedDays: 0,
      totalTreatmentDays: null,
      courseProgress: null,
    };
  }

  const totalTreatmentDays = endDate ? diffDays(endDate, startDate) + 1 : null;

  let elapsedDays = 0;
  if (todayStr >= startDate) {
    const effectiveEnd = endDate && todayStr > endDate ? endDate : todayStr;
    elapsedDays = diffDays(effectiveEnd, startDate) + 1;
  }

  const courseProgress =
    totalTreatmentDays && totalTreatmentDays > 0
      ? Math.min(1, Math.round((elapsedDays / totalTreatmentDays) * 100) / 100)
      : null;

  return {
    elapsedDays,
    totalTreatmentDays,
    courseProgress,
  };
};
