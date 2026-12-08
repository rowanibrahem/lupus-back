import { prisma } from '../../config/prisma.js';
import { ApiError } from '../../utils/apiError.js';
import {
  calculateDiaryStats,
  formatDiaryEntry,
  parseEndOfDayUtc,
  parseStartOfDayUtc,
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

const getOwnedDiaryEntry = async (entryId, patientId) => {
  const entry = await prisma.diaryEntry.findFirst({
    where: {
      id: entryId,
      patientId,
    },
  });

  if (!entry) {
    throw ApiError.notFound('Diary entry not found');
  }

  return entry;
};

export const listDiaryEntries = async (userId, query = {}) => {
  const patient = await getPatientProfileByUserId(userId);

  const where = {
    patientId: patient.id,
  };

  if (query.mood) {
    where.mood = query.mood;
  }

  if (query.tag) {
    where.tags = { has: query.tag };
  }

  if (query.favoritesOnly === 'true') {
    where.isFavorite = true;
  }

  if (query.search) {
    where.OR = [
      { title: { contains: query.search, mode: 'insensitive' } },
      { content: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  if (query.from || query.to) {
    where.dateTime = {};
    if (query.from) {
      where.dateTime.gte = parseStartOfDayUtc(query.from);
    }
    if (query.to) {
      where.dateTime.lte = parseEndOfDayUtc(query.to);
    }
  }

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const [total, entries] = await Promise.all([
    prisma.diaryEntry.count({ where }),
    prisma.diaryEntry.findMany({
      where,
      orderBy: [{ dateTime: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: limit,
    }),
  ]);

  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

  return {
    entries: entries.map(formatDiaryEntry),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
    },
  };
};

export const getDiaryStats = async (userId) => {
  const patient = await getPatientProfileByUserId(userId);

  const entries = await prisma.diaryEntry.findMany({
    where: { patientId: patient.id },
    orderBy: [{ dateTime: 'desc' }, { createdAt: 'desc' }],
  });

  return calculateDiaryStats(entries, new Date());
};

export const getDiaryEntryById = async (userId, entryId) => {
  const patient = await getPatientProfileByUserId(userId);
  const entry = await getOwnedDiaryEntry(entryId, patient.id);
  return formatDiaryEntry(entry);
};

export const createDiaryEntry = async (userId, payload) => {
  const patient = await getPatientProfileByUserId(userId);

  const entry = await prisma.diaryEntry.create({
    data: {
      patientId: patient.id,
      dateTime: payload.dateTime ?? new Date(),
      mood: payload.mood,
      title: payload.title ?? null,
      content: payload.content,
      tags: payload.tags ?? [],
      isFavorite: payload.isFavorite ?? false,
    },
  });

  return formatDiaryEntry(entry);
};

export const updateDiaryEntry = async (userId, entryId, payload) => {
  const patient = await getPatientProfileByUserId(userId);
  await getOwnedDiaryEntry(entryId, patient.id);

  const updateData = {};
  if (payload.dateTime !== undefined) updateData.dateTime = payload.dateTime;
  if (payload.mood !== undefined) updateData.mood = payload.mood;
  if (payload.title !== undefined) updateData.title = payload.title;
  if (payload.content !== undefined) updateData.content = payload.content;
  if (payload.tags !== undefined) updateData.tags = payload.tags;
  if (payload.isFavorite !== undefined) updateData.isFavorite = payload.isFavorite;

  const updated = await prisma.diaryEntry.update({
    where: { id: entryId },
    data: updateData,
  });

  return formatDiaryEntry(updated);
};

export const toggleDiaryEntryFavorite = async (userId, entryId) => {
  const patient = await getPatientProfileByUserId(userId);
  const entry = await getOwnedDiaryEntry(entryId, patient.id);

  const updated = await prisma.diaryEntry.update({
    where: { id: entryId },
    data: {
      isFavorite: !entry.isFavorite,
    },
  });

  return formatDiaryEntry(updated);
};

export const deleteDiaryEntry = async (userId, entryId) => {
  const patient = await getPatientProfileByUserId(userId);
  await getOwnedDiaryEntry(entryId, patient.id);

  await prisma.diaryEntry.delete({
    where: { id: entryId },
  });

  return { id: entryId };
};
