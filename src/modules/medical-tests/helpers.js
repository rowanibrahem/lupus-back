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
 * Parses a "YYYY-MM-DD" string into a Date at UTC midnight (for Prisma @db.Date columns).
 */
export const parseDateOnly = (dateStr) => {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

/**
 * Constructs a local Date combining YYYY-MM-DD and { hour, minute } for due-time comparison.
 */
export const getScheduledDateTime = (dateStr, time) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const hour = time && typeof time.hour === 'number' ? time.hour : 0;
  const minute = time && typeof time.minute === 'number' ? time.minute : 0;
  return new Date(y, m - 1, d, hour, minute, 0, 0);
};

/**
 * Serializes a MedicalTestFile record for API responses (strictly omits storageKey).
 */
export const formatMedicalTestFile = (file) => ({
  id: file.id,
  name: file.name,
  path: file.path,
  extension: file.extension,
  sizeBytes: file.sizeBytes,
  uploadedAt: file.uploadedAt instanceof Date ? file.uploadedAt.toISOString() : file.uploadedAt,
});

/**
 * Computes the Arabic statusLabel matching Flutter MedicalTestModel.statusLabel.
 */
export const computeStatusLabel = ({ type, hasResults, isCompleted, isDueAndPending }) => {
  if (type === 'oldTest') {
    return hasResults ? 'تم إرفاق النتائج' : 'تحليل سابق';
  }

  if (hasResults) return 'تم إرفاق النتائج';
  if (isCompleted) return 'مكتمل';
  if (isDueAndPending) return 'متأخر';
  return 'قادم';
};

/**
 * Serializes a MedicalTest record with all computed fields matching Flutter MedicalTestModel.
 */
export const formatMedicalTest = (test, now = new Date()) => {
  const dateStr = toDateString(test.date);
  const formattedFiles = (test.files || []).map(formatMedicalTestFile);

  const normalizedTime =
    test.time && typeof test.time === 'object'
      ? { hour: Number(test.time.hour), minute: Number(test.time.minute) }
      : null;

  const hasResults = formattedFiles.length > 0;
  const isDueOrPast =
    test.type === 'scheduledTest' &&
    getScheduledDateTime(dateStr, normalizedTime).getTime() <= now.getTime();
  const isDueAndPending = isDueOrPast && !test.isCompleted && !hasResults;
  const statusLabel = computeStatusLabel({
    type: test.type,
    hasResults,
    isCompleted: test.isCompleted,
    isDueAndPending,
  });

  return {
    id: test.id,
    type: test.type,
    testName: test.testName,
    doctorName: test.doctorName ?? null,
    date: dateStr,
    time: normalizedTime,
    recurrence: test.recurrence ?? null,
    location: test.location ?? null,
    reminderBefore: test.reminderBefore ?? null,
    notes: test.notes ?? null,
    isCompleted: test.isCompleted,
    createdAt: test.createdAt instanceof Date ? test.createdAt.toISOString() : test.createdAt,
    files: formattedFiles,
    hasResults,
    isDueOrPast,
    isDueAndPending,
    statusLabel,
  };
};

/**
 * Extracts active scheduled test reminders sorted chronologically (soonest first).
 */
export const filterUpcomingReminders = (formattedTests) => {
  return formattedTests
    .filter(
      (t) =>
        t.type === 'scheduledTest' &&
        !t.isCompleted &&
        !t.hasResults &&
        Boolean(t.reminderBefore) &&
        t.reminderBefore !== 'بدون تنبيه'
    )
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      const aMin = a.time ? a.time.hour * 60 + a.time.minute : 0;
      const bMin = b.time ? b.time.hour * 60 + b.time.minute : 0;
      return aMin - bMin;
    });
};
