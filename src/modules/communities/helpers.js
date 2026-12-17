import { isUserOnline } from '../../config/socket.js';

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

const toIso = (val) => (val instanceof Date ? val.toISOString() : val ?? null);

/**
 * Serializes a FinancialSupportCase with computed progress fields.
 */
export const formatFinancialCase = (c) => {
  const targetAmount = Number(c.targetAmount ?? 0);
  const collectedAmount = Number(c.collectedAmount ?? 0);
  const remainingAmount = Math.max(0, targetAmount - collectedAmount);
  const progress = targetAmount <= 0 ? 0 : Math.min(1, collectedAmount / targetAmount);
  const percent = Math.round(progress * 100);
  const isCompleted = remainingAmount <= 0;

  const result = {
    id: c.id,
    organizationId: c.organizationId,
    title: c.title,
    description: c.description,
    targetAmount,
    collectedAmount,
    remainingAmount,
    progress,
    percent,
    isCompleted,
    imageUrl: c.imageUrl ?? null,
    createdAt: toIso(c.createdAt),
    updatedAt: toIso(c.updatedAt),
  };

  if (c.organization) {
    result.organization = {
      id: c.organization.id,
      userId: c.organization.userId,
      organizationName: c.organization.organizationName,
      contactNumber: c.organization.contactNumber,
    };
  }

  return result;
};

/**
 * Serializes a DonationReceipt record.
 */
export const formatDonationReceipt = (r) => {
  const result = {
    id: r.id,
    caseId: r.caseId,
    organizationId: r.organizationId,
    donorUserId: r.donorUserId,
    amount: Number(r.amount),
    method: r.method,
    donatedAt: toIso(r.donatedAt),
  };

  if (r.donor) {
    result.donor = {
      userId: r.donor.id,
      name: r.donor.name,
    };
  }

  if (r.financialCase) {
    result.financialCase = {
      id: r.financialCase.id,
      title: r.financialCase.title,
    };
  }

  if (r.organization) {
    result.organization = {
      id: r.organization.id,
      organizationName: r.organization.organizationName,
    };
  }

  return result;
};

/**
 * Serializes a MedicalNeedCase with computed charity & Arabic labels.
 */
export const formatMedicalCase = (c) => {
  const isLinkedToCharity = Boolean(c.organizationId);
  const organizationLabel = c.organization?.organizationName ?? 'طلب مباشر من مستخدم';
  const requestTypeLabel = c.caseType === 'bloodDonation' ? 'التبرع بالدم' : 'احتياج دواء';
  const urgencyLabel = c.urgency === 'urgent' ? 'عاجل' : 'عادي';

  const result = {
    id: c.id,
    createdByUserId: c.createdByUserId,
    organizationId: c.organizationId ?? null,
    title: c.title,
    description: c.description,
    caseType: c.caseType,
    urgency: c.urgency,
    phone: c.phone,
    location: c.location ?? null,
    customQuickMessage: c.customQuickMessage ?? null,
    imageUrl: c.imageUrl ?? null,
    isLinkedToCharity,
    organizationLabel,
    requestTypeLabel,
    urgencyLabel,
    createdAt: toIso(c.createdAt),
  };

  if (c.createdBy) {
    result.createdBy = {
      userId: c.createdBy.id,
      name: c.createdBy.name,
      role: c.createdBy.role,
    };
  }

  if (c.organization) {
    result.organization = {
      id: c.organization.id,
      userId: c.organization.userId,
      organizationName: c.organization.organizationName,
      contactNumber: c.organization.contactNumber,
    };
  }

  return result;
};

/**
 * Serializes a ContributionItem with donor details and computed flags.
 */
export const formatContributionItem = (c) => {
  const isLinkedToCharity = Boolean(c.organizationId);
  const isDelivered = c.status === 'delivered';

  const result = {
    id: c.id,
    donorUserId: c.donorUserId,
    organizationId: c.organizationId ?? null,
    title: c.title,
    description: c.description,
    phone: c.phone,
    category: c.category,
    status: c.status,
    itemName: c.itemName ?? null,
    quantity: c.quantity ?? null,
    expiryDate: c.expiryDate ?? null,
    location: c.location ?? null,
    imageUrl: c.imageUrl ?? null,
    attachmentUrl: c.attachmentUrl ?? null,
    attachmentName: c.attachmentName ?? null,
    donor: {
      userId: c.donor?.id ?? c.donorUserId,
      name: c.donor?.name ?? null,
      phone: c.phone,
    },
    isLinkedToCharity,
    organizationLabel: c.organization?.organizationName ?? null,
    isDelivered,
    createdAt: toIso(c.createdAt),
    updatedAt: toIso(c.updatedAt),
  };

  return result;
};

/**
 * Serializes an OrganizationProfile for the communities directory.
 */
export const formatOrganizationSummary = (org) => ({
  id: org.id,
  userId: org.userId,
  organizationName: org.organizationName,
  address: org.address,
  contactNumber: org.contactNumber,
  email: org.user?.email ?? null,
  city: org.user?.city ?? null,
  fieldOfWork: org.fieldOfWork,
  websiteOrFacebookLink: org.websiteOrFacebookLink ?? null,
  description: org.description ?? null,
  availableServices: org.availableServices ?? [],
  financialCasesCount: org._count?.financialCases ?? 0,
  medicalCasesCount: org._count?.medicalCases ?? 0,
  contributionsCount: org._count?.contributions ?? 0,
  createdAt: toIso(org.createdAt),
  updatedAt: toIso(org.updatedAt),
});

/**
 * Serializes a chat peer user for Charity-Donor Chat.
 */
export const formatCharityChatPeer = (user) => ({
  userId: user.id,
  name: user.name,
  role: user.role,
  organizationName: user.organizationProfile?.organizationName ?? null,
  isOnline: isUserOnline(user.id),
  lastSeenAt: toIso(user.lastSeenAt),
});

export const formatLastMessage = (message) => {
  if (!message) return null;
  return {
    id: message.id,
    text: message.text,
    senderId: message.senderId,
    createdAt: toIso(message.createdAt),
    imageUrl: message.imageUrl ?? null,
    attachmentUrl: message.attachmentUrl ?? null,
    attachmentName: message.attachmentName ?? null,
  };
};

export const formatCharityChatMessage = (message, viewerUserId, organizationUserId) => ({
  id: message.id,
  threadId: message.threadId,
  senderId: message.senderId,
  text: message.text,
  imageUrl: message.imageUrl ?? null,
  attachmentUrl: message.attachmentUrl ?? null,
  attachmentName: message.attachmentName ?? null,
  contextType: message.contextType ?? null,
  contextId: message.contextId ?? null,
  isFromOrganization: Boolean(organizationUserId) && message.senderId === organizationUserId,
  isMe: message.senderId === viewerUserId,
  createdAt: toIso(message.createdAt),
});
