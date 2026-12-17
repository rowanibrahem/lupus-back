import { prisma } from '../../../config/prisma.js';
import { ApiError } from '../../../utils/apiError.js';
import { buildPagination } from '../helpers.js';
import { notifyUser } from '../../notifications/notificationDispatcher.js';

const CREATOR_SELECT = {
  id: true,
  name: true,
  role: true,
};

const formatVolunteerProfile = (profile) => ({
  id: profile.id,
  userId: profile.userId,
  volunteerRole: profile.volunteerRole,
  bio: profile.bio,
  phone: profile.phone,
  email: profile.email,
  createdAt: profile.createdAt instanceof Date ? profile.createdAt.toISOString() : profile.createdAt,
  updatedAt: profile.updatedAt instanceof Date ? profile.updatedAt.toISOString() : profile.updatedAt,
});

const formatGroupSession = (session) => {
  const participantsCount = session._count?.participants ?? 0;
  const isJoinedByMe = Array.isArray(session.participants)
    ? session.participants.length > 0
    : Boolean(session.isJoinedByMe);
  const isFull = session.capacity !== null && session.capacity !== undefined
    ? participantsCount >= session.capacity
    : false;

  return {
    id: session.id,
    title: session.title,
    description: session.description,
    hostName: session.hostName,
    scheduledAt:
      session.scheduledAt instanceof Date
        ? session.scheduledAt.toISOString()
        : session.scheduledAt ?? null,
    scheduleLabel: session.scheduleLabel ?? null,
    durationMinutes: session.durationMinutes,
    capacity: session.capacity ?? null,
    isFree: session.isFree,
    isVideo: session.isVideo,
    isLive: session.isLive,
    participantsCount,
    isJoinedByMe,
    isFull,
    createdBy: {
      userId: session.createdBy.id,
      name: session.createdBy.name,
      role: session.createdBy.role,
    },
    createdAt:
      session.createdAt instanceof Date ? session.createdAt.toISOString() : session.createdAt,
    updatedAt:
      session.updatedAt instanceof Date ? session.updatedAt.toISOString() : session.updatedAt,
  };
};

const formatAudioSession = (session) => ({
  id: session.id,
  title: session.title,
  description: session.description ?? null,
  category: session.category ?? null,
  durationMinutes: session.durationMinutes,
  speakerName: session.speakerName,
  audioUrl: session.audioUrl ?? null,
  createdBy: {
    userId: session.createdBy.id,
    name: session.createdBy.name,
    role: session.createdBy.role,
  },
  createdAt:
    session.createdAt instanceof Date ? session.createdAt.toISOString() : session.createdAt,
});

/**
 * Ensures the user is either a DOCTOR or has the required VolunteerRole.
 */
const assertCanCreateSession = async (user, requiredVolunteerRole, errorMessage) => {
  if (user.role === 'DOCTOR') return;

  const volunteer = await prisma.volunteerProfile.findUnique({
    where: { userId: user.id },
    select: { volunteerRole: true },
  });

  if (!volunteer || volunteer.volunteerRole !== requiredVolunteerRole) {
    throw ApiError.forbidden(errorMessage);
  }
};

// ============================================================================
// 1. GET /api/v1/support/volunteers/me
// ============================================================================

export const getMyVolunteerStatus = async (userId) => {
  const profile = await prisma.volunteerProfile.findUnique({
    where: { userId },
  });

  return {
    isVolunteer: Boolean(profile),
    volunteerRole: profile ? profile.volunteerRole : 'none',
    profile: profile ? formatVolunteerProfile(profile) : null,
  };
};

// ============================================================================
// 2. POST /api/v1/support/volunteers/apply
// ============================================================================

export const applyVolunteer = async (userId, payload) => {
  const profile = await prisma.volunteerProfile.upsert({
    where: { userId },
    create: {
      userId,
      volunteerRole: payload.volunteerRole,
      bio: payload.bio,
      phone: payload.phone,
      email: payload.email,
    },
    update: {
      volunteerRole: payload.volunteerRole,
      bio: payload.bio,
      phone: payload.phone,
      email: payload.email,
    },
  });

  return formatVolunteerProfile(profile);
};

// ============================================================================
// 3. GET /api/v1/support/sessions/group
// ============================================================================

export const listGroupSessions = async (viewerUserId, query = {}) => {
  const where = {};

  if (query.liveOnly === true) {
    where.isLive = true;
  }
  if (query.isFree !== undefined) {
    where.isFree = query.isFree;
  }
  if (query.mine === true) {
    where.createdByUserId = viewerUserId;
  }

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const [total, sessions] = await Promise.all([
    prisma.groupTherapySession.count({ where }),
    prisma.groupTherapySession.findMany({
      where,
      include: {
        createdBy: { select: CREATOR_SELECT },
        participants: {
          where: { userId: viewerUserId },
          select: { id: true },
        },
        _count: {
          select: { participants: true },
        },
      },
      orderBy: [{ isLive: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: limit,
    }),
  ]);

  return {
    sessions: sessions.map(formatGroupSession),
    pagination: buildPagination(page, limit, total),
  };
};

// ============================================================================
// 4. GET /api/v1/support/sessions/group/:sessionId
// ============================================================================

export const getGroupSessionById = async (viewerUserId, sessionId) => {
  const session = await prisma.groupTherapySession.findUnique({
    where: { id: sessionId },
    include: {
      createdBy: { select: CREATOR_SELECT },
      participants: {
        where: { userId: viewerUserId },
        select: { id: true },
      },
      _count: {
        select: { participants: true },
      },
    },
  });

  if (!session) {
    throw ApiError.notFound('Group therapy session not found');
  }

  return formatGroupSession(session);
};

// ============================================================================
// 5. POST /api/v1/support/sessions/group
// ============================================================================

export const createGroupSession = async (user, payload) => {
  await assertCanCreateSession(
    user,
    'therapist',
    'Only doctors or approved therapist volunteers can create group therapy sessions'
  );

  const session = await prisma.groupTherapySession.create({
    data: {
      createdByUserId: user.id,
      title: payload.title,
      description: payload.description,
      hostName: payload.hostName || user.name,
      scheduledAt: payload.scheduledAt ? new Date(payload.scheduledAt) : null,
      scheduleLabel: payload.scheduleLabel ?? null,
      durationMinutes: payload.durationMinutes ?? 45,
      capacity: payload.capacity === undefined ? 25 : payload.capacity,
      isFree: payload.isFree ?? true,
      isVideo: payload.isVideo ?? false,
      isLive: payload.isLive ?? false,
    },
    include: {
      createdBy: { select: CREATOR_SELECT },
      _count: {
        select: { participants: true },
      },
    },
  });

  return formatGroupSession({ ...session, participants: [] });
};

// ============================================================================
// 6. POST /api/v1/support/sessions/group/:sessionId/join
// ============================================================================

export const joinGroupSession = async (userId, sessionId) => {
  const session = await prisma.groupTherapySession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      capacity: true,
      _count: { select: { participants: true } },
    },
  });

  if (!session) {
    throw ApiError.notFound('Group therapy session not found');
  }

  const existing = await prisma.therapySessionParticipant.findUnique({
    where: {
      sessionId_userId: {
        sessionId,
        userId,
      },
    },
  });

  if (!existing) {
    if (session.capacity !== null && session._count.participants >= session.capacity) {
      throw ApiError.badRequest('Session is full');
    }

    await prisma.therapySessionParticipant.upsert({
      where: {
        sessionId_userId: {
          sessionId,
          userId,
        },
      },
      create: {
        sessionId,
        userId,
      },
      update: {},
    });
  }

  const participantsCount = await prisma.therapySessionParticipant.count({
    where: { sessionId },
  });

  return {
    sessionId,
    participantsCount,
    isJoinedByMe: true,
  };
};

// ============================================================================
// 7. DELETE /api/v1/support/sessions/group/:sessionId/join
// ============================================================================

export const leaveGroupSession = async (userId, sessionId) => {
  const session = await prisma.groupTherapySession.findUnique({
    where: { id: sessionId },
    select: { id: true },
  });

  if (!session) {
    throw ApiError.notFound('Group therapy session not found');
  }

  await prisma.therapySessionParticipant.deleteMany({
    where: {
      sessionId,
      userId,
    },
  });

  const participantsCount = await prisma.therapySessionParticipant.count({
    where: { sessionId },
  });

  return {
    sessionId,
    participantsCount,
    isJoinedByMe: false,
  };
};

// ============================================================================
// 8. PATCH /api/v1/support/sessions/group/:sessionId/live
// ============================================================================

export const toggleGroupSessionLive = async (userId, sessionId, payload) => {
  const existing = await prisma.groupTherapySession.findUnique({
    where: { id: sessionId },
    select: { id: true, createdByUserId: true },
  });

  if (!existing) {
    throw ApiError.notFound('Group therapy session not found');
  }

  if (existing.createdByUserId !== userId) {
    throw ApiError.forbidden('Only the session creator can update live status');
  }

  const updated = await prisma.groupTherapySession.update({
    where: { id: sessionId },
    data: { isLive: payload.isLive },
    include: {
      createdBy: { select: CREATOR_SELECT },
      participants: {
        where: { userId },
        select: { id: true },
      },
      _count: {
        select: { participants: true },
      },
    },
  });

  if (payload.isLive) {
    const participants = await prisma.therapySessionParticipant.findMany({
      where: {
        sessionId,
        userId: { not: userId },
      },
      select: { userId: true },
    });

    for (const participant of participants) {
      void notifyUser({
        userId: participant.userId,
        title: 'بدء البث المباشر للجلسة العلاجية',
        body: `بدأت الآن جلسة "${updated.title}" مباشرة`,
        type: 'supportSession',
        data: { sessionId: updated.id, isLive: true },
      });
    }
  }

  return formatGroupSession(updated);
};

// ============================================================================
// 9. DELETE /api/v1/support/sessions/group/:sessionId
// ============================================================================

export const deleteGroupSession = async (userId, sessionId) => {
  const existing = await prisma.groupTherapySession.findUnique({
    where: { id: sessionId },
    select: { id: true, createdByUserId: true },
  });

  if (!existing) {
    throw ApiError.notFound('Group therapy session not found');
  }

  if (existing.createdByUserId !== userId) {
    throw ApiError.forbidden('Only the session creator can delete this session');
  }

  await prisma.groupTherapySession.delete({
    where: { id: sessionId },
  });

  return { deletedSessionId: sessionId };
};

// ============================================================================
// 10. GET /api/v1/support/sessions/audio
// ============================================================================

export const listAudioSessions = async (query = {}) => {
  const where = {};

  if (query.category) {
    where.category = { equals: query.category, mode: 'insensitive' };
  }

  if (query.search) {
    where.OR = [
      { title: { contains: query.search, mode: 'insensitive' } },
      { description: { contains: query.search, mode: 'insensitive' } },
      { speakerName: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const [total, sessions] = await Promise.all([
    prisma.recordedAudioSession.count({ where }),
    prisma.recordedAudioSession.findMany({
      where,
      include: {
        createdBy: { select: CREATOR_SELECT },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    sessions: sessions.map(formatAudioSession),
    pagination: buildPagination(page, limit, total),
  };
};

// ============================================================================
// 11. POST /api/v1/support/sessions/audio
// ============================================================================

export const createAudioSession = async (user, payload) => {
  await assertCanCreateSession(
    user,
    'audioCreator',
    'Only doctors or approved audio creator volunteers can create recorded audio sessions'
  );

  const session = await prisma.recordedAudioSession.create({
    data: {
      createdByUserId: user.id,
      title: payload.title,
      description: payload.description ?? null,
      category: payload.category ?? null,
      durationMinutes: payload.durationMinutes ?? 10,
      speakerName: payload.speakerName || user.name,
      audioUrl: payload.audioUrl ?? null,
    },
    include: {
      createdBy: { select: CREATOR_SELECT },
    },
  });

  return formatAudioSession(session);
};

// ============================================================================
// 12. DELETE /api/v1/support/sessions/audio/:audioId
// ============================================================================

export const deleteAudioSession = async (userId, audioId) => {
  const existing = await prisma.recordedAudioSession.findUnique({
    where: { id: audioId },
    select: { id: true, createdByUserId: true },
  });

  if (!existing) {
    throw ApiError.notFound('Recorded audio session not found');
  }

  if (existing.createdByUserId !== userId) {
    throw ApiError.forbidden('Only the audio session creator can delete this session');
  }

  await prisma.recordedAudioSession.delete({
    where: { id: audioId },
  });

  return { deletedAudioId: audioId };
};
