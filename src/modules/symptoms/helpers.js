const MS_PER_DAY = 86_400_000;

const pad2 = (n) => String(n).padStart(2, '0');

export const ADHERENCE_WEIGHTS = {
  yes: 1.0,
  partial: 0.5,
  no: 0.0,
};

export const roundTo1Decimal = (value) => Math.round(value * 10) / 10;

/**
 * Formats a Date into local "YYYY-MM-DD".
 */
export const toLocalDateString = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = pad2(d.getMonth() + 1);
  const day = pad2(d.getDate());
  return `${y}-${m}-${day}`;
};

/**
 * Adds deltaDays to a "YYYY-MM-DD" string and returns a new "YYYY-MM-DD" string.
 */
export const addDaysToDateString = (dateStr, deltaDays) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) + deltaDays * MS_PER_DAY);
  const ny = dt.getUTCFullYear();
  const nm = pad2(dt.getUTCMonth() + 1);
  const nd = pad2(dt.getUTCDate());
  return `${ny}-${nm}-${nd}`;
};

/**
 * Converts a "YYYY-MM-DD" string into start-of-day UTC Date (00:00:00.000Z).
 */
export const parseStartOfDayUtc = (dateStr) => {
  return new Date(`${dateStr}T00:00:00.000Z`);
};

/**
 * Converts a "YYYY-MM-DD" string into end-of-day UTC Date (23:59:59.999Z).
 */
export const parseEndOfDayUtc = (dateStr) => {
  return new Date(`${dateStr}T23:59:59.999Z`);
};

/**
 * Returns start/end date strings and days count for a "YYYY-MM" string.
 */
export const getMonthRange = (monthStr) => {
  const [year, month] = monthStr.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const startDateStr = `${year}-${pad2(month)}-01`;
  const endDateStr = `${year}-${pad2(month)}-${pad2(daysInMonth)}`;
  return {
    month: `${year}-${pad2(month)}`,
    year,
    monthNum: month,
    daysInMonth,
    startDateStr,
    endDateStr,
  };
};

/**
 * Returns the 7 date strings (Saturday to Friday) of the week containing todayStr.
 */
export const getCurrentWeekSatToFri = (todayStr) => {
  const [y, m, d] = todayStr.split('-').map(Number);
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // Sun=0..Sat=6
  const daysSinceSaturday = (utcDay + 1) % 7;
  const saturdayStr = addDaysToDateString(todayStr, -daysSinceSaturday);

  const dates = [];
  for (let i = 0; i < 7; i += 1) {
    dates.push(addDaysToDateString(saturdayStr, i));
  }

  return {
    startDateStr: dates[0],
    endDateStr: dates[6],
    dates,
  };
};

/**
 * Returns 6 chronological 5-day buckets covering the last 30 days ending on todayStr.
 */
export const getLast30DaysBuckets = (todayStr) => {
  const startDateStr = addDaysToDateString(todayStr, -29);
  const buckets = [];

  for (let i = 0; i < 6; i += 1) {
    const from = addDaysToDateString(startDateStr, i * 5);
    const to = addDaysToDateString(from, 4);
    buckets.push({ from, to });
  }

  return {
    startDateStr,
    endDateStr: todayStr,
    buckets,
  };
};

/**
 * Serializes a Prisma SymptomLog record to match Flutter SymptomLogModel.
 */
export const formatSymptomLog = (log) => ({
  id: log.id,
  dateTime: log.dateTime instanceof Date ? log.dateTime.toISOString() : log.dateTime,
  severity: log.severity,
  isFlare: log.severity >= 4,
  symptoms: Array.isArray(log.symptoms) ? log.symptoms : [],
  customSymptoms: Array.isArray(log.customSymptoms) ? log.customSymptoms : [],
  triggers: Array.isArray(log.triggers) ? log.triggers : [],
  medicationAdherence: log.medicationAdherence,
  notes: log.notes ?? null,
  createdAt: log.createdAt instanceof Date ? log.createdAt.toISOString() : log.createdAt,
  updatedAt: log.updatedAt instanceof Date ? log.updatedAt.toISOString() : log.updatedAt,
});

/**
 * Builds calendar days, weekly Saturday-to-Friday chart, and 6x5-day monthly chart buckets.
 */
export const buildSymptomCalendar = (logs, monthStr, now = new Date()) => {
  const todayStr = toLocalDateString(now);
  const resolvedMonth = monthStr || todayStr.slice(0, 7);
  const monthInfo = getMonthRange(resolvedMonth);
  const weekInfo = getCurrentWeekSatToFri(todayStr);
  const bucketsInfo = getLast30DaysBuckets(todayStr);

  // Aggregate logs by date string "YYYY-MM-DD"
  const byDate = new Map();
  for (const log of logs) {
    const dateKey = toLocalDateString(log.dateTime);
    const existing = byDate.get(dateKey) || { count: 0, sum: 0, max: 0 };
    existing.count += 1;
    existing.sum += log.severity;
    if (log.severity > existing.max) {
      existing.max = log.severity;
    }
    byDate.set(dateKey, existing);
  }

  // 1. All days of the requested month
  const days = [];
  for (let day = 1; day <= monthInfo.daysInMonth; day += 1) {
    const date = `${monthInfo.month}-${pad2(day)}`;
    const agg = byDate.get(date);
    if (agg) {
      days.push({
        date,
        logsCount: agg.count,
        maxSeverity: agg.max,
        avgSeverity: roundTo1Decimal(agg.sum / agg.count),
        hasFlare: agg.max >= 4,
      });
    } else {
      days.push({
        date,
        logsCount: 0,
        maxSeverity: null,
        avgSeverity: null,
        hasFlare: false,
      });
    }
  }

  // 2. Weekly chart (current week: Saturday -> Friday)
  const weeklyChart = weekInfo.dates.map((date) => {
    const agg = byDate.get(date);
    return {
      date,
      avgSeverity: agg ? roundTo1Decimal(agg.sum / agg.count) : null,
    };
  });

  // 3. Monthly chart buckets (last 30 days split into 6 buckets of 5 days each)
  const monthlyChartBuckets = bucketsInfo.buckets.map(({ from, to }) => {
    let sum = 0;
    let count = 0;
    for (const log of logs) {
      const dateKey = toLocalDateString(log.dateTime);
      if (dateKey >= from && dateKey <= to) {
        sum += log.severity;
        count += 1;
      }
    }
    return {
      from,
      to,
      avgSeverity: count > 0 ? roundTo1Decimal(sum / count) : null,
    };
  });

  return {
    month: monthInfo.month,
    days,
    weeklyChart,
    monthlyChartBuckets,
  };
};

/**
 * Computes trend matching Flutter SymptomPeriodSummary exactly:
 * - totalLogs < 2 => "notEnoughData"
 * - If previous period has logs: diff = avg(current) - avg(previous)
 * - Else: split current logs chronologically (oldest -> newest) into olderHalf and newerHalf,
 *   diff = avg(newerHalf) - avg(olderHalf)
 * - diff <= -0.35 => "improving"
 * - diff >= 0.35  => "worsening"
 * - else          => "stable"
 */
export const calculateSymptomTrend = (currentLogs, previousLogs = []) => {
  if (currentLogs.length < 2) {
    return 'notEnoughData';
  }

  const avgOf = (list) => list.reduce((acc, item) => acc + item.severity, 0) / list.length;

  let diff;
  if (previousLogs.length > 0) {
    diff = avgOf(currentLogs) - avgOf(previousLogs);
  } else {
    const sortedAsc = [...currentLogs].sort((a, b) => {
      const timeDiff = new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime();
      if (timeDiff !== 0) return timeDiff;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });
    const mid = Math.floor(sortedAsc.length / 2);
    const olderHalf = sortedAsc.slice(0, mid);
    const newerHalf = sortedAsc.slice(mid);
    diff = avgOf(newerHalf) - avgOf(olderHalf);
  }

  if (diff <= -0.35) return 'improving';
  if (diff >= 0.35) return 'worsening';
  return 'stable';
};

/**
 * Builds Doctor Report (SymptomPeriodSummary) matching Flutter equations exactly.
 * Expects currentLogs sorted by dateTime desc, createdAt desc.
 */
export const buildSymptomReport = (currentLogs, previousLogs, periodDays, from, to) => {
  const totalLogs = currentLogs.length;

  let severitySum = 0;
  let adherenceSum = 0;
  const flareDays = new Set();
  const symptomCounts = new Map(); // key: `${isCustom ? 'c' : 'b'}:${name}`
  const triggerCounts = new Map();

  for (const log of currentLogs) {
    severitySum += log.severity;
    adherenceSum += ADHERENCE_WEIGHTS[log.medicationAdherence] ?? 0;

    if (log.severity >= 4) {
      flareDays.add(toLocalDateString(log.dateTime));
    }

    if (Array.isArray(log.symptoms)) {
      for (const sym of log.symptoms) {
        const key = `b:${sym}`;
        const existing = symptomCounts.get(key) || { name: sym, isCustom: false, count: 0 };
        existing.count += 1;
        symptomCounts.set(key, existing);
      }
    }

    if (Array.isArray(log.customSymptoms)) {
      for (const customSym of log.customSymptoms) {
        const key = `c:${customSym}`;
        const existing = symptomCounts.get(key) || { name: customSym, isCustom: true, count: 0 };
        existing.count += 1;
        symptomCounts.set(key, existing);
      }
    }

    if (Array.isArray(log.triggers)) {
      for (const trigger of log.triggers) {
        triggerCounts.set(trigger, (triggerCounts.get(trigger) || 0) + 1);
      }
    }
  }

  const averageSeverity = totalLogs > 0 ? roundTo1Decimal(severitySum / totalLogs) : 0;
  const flareDaysCount = flareDays.size;
  const adherencePercentage = totalLogs > 0 ? Math.round((adherenceSum / totalLogs) * 100) : 0;
  const trend = calculateSymptomTrend(currentLogs, previousLogs);

  const topSymptoms = [...symptomCounts.values()].sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    if (a.isCustom !== b.isCustom) return a.isCustom ? 1 : -1;
    return a.name.localeCompare(b.name);
  });

  const topTriggers = [...triggerCounts.entries()]
    .map(([trigger, count]) => ({ trigger, count }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.trigger.localeCompare(b.trigger);
    });

  return {
    periodDays,
    from,
    to,
    totalLogs,
    averageSeverity,
    flareDaysCount,
    adherencePercentage,
    trend,
    topSymptoms,
    topTriggers,
    logs: currentLogs.map(formatSymptomLog),
  };
};
