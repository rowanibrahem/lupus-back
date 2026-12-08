const MS_PER_DAY = 86_400_000;

const pad2 = (n) => String(n).padStart(2, '0');

export const MOOD_SCORES = {
  great: 5,
  good: 4,
  okay: 3,
  sad: 2,
  bad: 1,
};

/**
 * Counts words in diary content.
 */
export const calculateWordCount = (content) => {
  if (!content || typeof content !== 'string') return 0;
  return content.trim().split(/\s+/).filter(Boolean).length;
};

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
 * Serializes a Prisma DiaryEntry record to match Flutter DiaryEntryModel.
 */
export const formatDiaryEntry = (entry) => ({
  id: entry.id,
  dateTime: entry.dateTime instanceof Date ? entry.dateTime.toISOString() : entry.dateTime,
  mood: entry.mood,
  title: entry.title ?? null,
  content: entry.content,
  tags: Array.isArray(entry.tags) ? entry.tags : [],
  isFavorite: Boolean(entry.isFavorite),
  wordCount: calculateWordCount(entry.content),
  createdAt: entry.createdAt instanceof Date ? entry.createdAt.toISOString() : entry.createdAt,
  updatedAt: entry.updatedAt instanceof Date ? entry.updatedAt.toISOString() : entry.updatedAt,
});

/**
 * Computes Hero Card statistics for a patient's diary entries.
 * Expects entries sorted by dateTime desc (createdAt desc).
 */
export const calculateDiaryStats = (entries, now = new Date()) => {
  const todayStr = toLocalDateString(now);
  const currentMonthPrefix = todayStr.slice(0, 7);
  const sevenDaysStart = addDaysToDateString(todayStr, -6);

  const totalCount = entries.length;
  let favoritesCount = 0;
  let thisMonthCount = 0;
  let totalWords = 0;

  const entryDatesSet = new Set();
  const latestMoodByDate = new Map();
  const moodCounts = new Map();
  const tagCounts = new Map();

  let weekScoreSum = 0;
  let weekEntryCount = 0;

  for (const entry of entries) {
    if (entry.isFavorite) {
      favoritesCount += 1;
    }

    totalWords += calculateWordCount(entry.content);

    const dateKey = toLocalDateString(entry.dateTime);
    entryDatesSet.add(dateKey);

    if (dateKey.startsWith(currentMonthPrefix)) {
      thisMonthCount += 1;
    }

    // Entries are sorted newest-first, so the first entry encountered for a date is its latest mood.
    if (!latestMoodByDate.has(dateKey)) {
      latestMoodByDate.set(dateKey, entry.mood);
    }

    moodCounts.set(entry.mood, (moodCounts.get(entry.mood) || 0) + 1);

    if (dateKey >= sevenDaysStart && dateKey <= todayStr) {
      const score = MOOD_SCORES[entry.mood];
      if (score !== undefined) {
        weekScoreSum += score;
        weekEntryCount += 1;
      }
    }

    if (Array.isArray(entry.tags)) {
      for (const tag of entry.tags) {
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      }
    }
  }

  const hasEntryToday = entryDatesSet.has(todayStr);

  // Streak starts from today if there is an entry today, otherwise from yesterday.
  let streak = 0;
  let cursor = hasEntryToday ? todayStr : addDaysToDateString(todayStr, -1);
  while (entryDatesSet.has(cursor)) {
    streak += 1;
    cursor = addDaysToDateString(cursor, -1);
  }

  // Dominant mood across all entries (tie-breaker: higher mood score).
  let dominantMood = null;
  let maxMoodCount = 0;
  for (const [mood, count] of moodCounts.entries()) {
    if (
      count > maxMoodCount ||
      (count === maxMoodCount && (MOOD_SCORES[mood] || 0) > (MOOD_SCORES[dominantMood] || 0))
    ) {
      dominantMood = mood;
      maxMoodCount = count;
    }
  }

  const weekAverageScore =
    weekEntryCount > 0 ? Math.round((weekScoreSum / weekEntryCount) * 100) / 100 : null;

  // Last 7 days from oldest (today - 6) to today.
  const lastSevenDays = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = addDaysToDateString(todayStr, -offset);
    lastSevenDays.push({
      date,
      mood: latestMoodByDate.get(date) ?? null,
    });
  }

  // Top tags sorted by count desc, then alphabetically.
  const topTags = [...tagCounts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.tag.localeCompare(b.tag);
    });

  return {
    totalCount,
    favoritesCount,
    thisMonthCount,
    totalWords,
    hasEntryToday,
    streak,
    dominantMood,
    weekAverageScore,
    lastSevenDays,
    topTags,
  };
};
