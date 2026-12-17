export const formatCaregiverProfile = (family) => ({
  id: family.id,
  name: family.user?.name ?? null,
  kinship: family.kinship,
  notifyMissedDose: family.notifyMissedDose,
  notifyUpcomingTest: family.notifyUpcomingTest,
});

export const formatLinkedPatient = (patient) => ({
  id: patient.id,
  userId: patient.userId,
  name: patient.user?.name ?? null,
  lupusType: patient.lupusType ?? null,
  linkingCode: patient.linkingCode,
});

export const formatEncouragementMessage = (msg) => ({
  id: msg.id,
  text: msg.text,
  isRead: msg.isRead,
  sentAt: msg.sentAt instanceof Date ? msg.sentAt.toISOString() : msg.sentAt,
});

export const formatReceivedEncouragementMessage = (msg) => ({
  id: msg.id,
  text: msg.text,
  isRead: msg.isRead,
  sentAt: msg.sentAt instanceof Date ? msg.sentAt.toISOString() : msg.sentAt,
  sender: {
    name: msg.familyProfile?.user?.name ?? null,
    kinship: msg.familyProfile?.kinship ?? null,
  },
});

export const buildPagination = (page, limit, total) => {
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
  };
};
