import { prisma } from '../../config/prisma.js';
import { emitToUser } from '../../config/socket.js';
import { notifyUser } from '../notifications/notificationDispatcher.js';
import { ApiError } from '../../utils/apiError.js';
import { deleteFile, extractFileExtension, uploadFile } from '../../utils/storageService.js';
import {
  buildPagination,
  formatCharityChatMessage,
  formatCharityChatPeer,
  formatContributionItem,
  formatDonationReceipt,
  formatFinancialCase,
  formatLastMessage,
  formatMedicalCase,
  formatOrganizationSummary,
} from './helpers.js';

// ---------------------------------------------------------------------------
// File upload helpers (image / attachment)
// ---------------------------------------------------------------------------

const uploadOptionalFile = async (file, folder) => {
  if (!file) return null;
  const uploaded = await uploadFile(file.buffer, file.originalname, file.mimetype, folder);
  return {
    url: uploaded.url,
    key: uploaded.storageKey,
    name: file.originalname,
    ext: extractFileExtension(file.originalname, file.mimetype),
  };
};

const cleanupStoredFiles = async (items = []) => {
  const results = await Promise.allSettled(
    items.filter((i) => i?.key).map((i) => deleteFile(i.key, i.ext || ''))
  );
  for (const r of results) {
    if (r.status === 'rejected') {
      console.error('[communities] Failed to delete stored file:', r.reason);
    }
  }
};

// Runs a DB write; if it fails, removes any files uploaded for it.
const withUploadCleanup = async (uploaded, fn) => {
  try {
    return await fn();
  } catch (error) {
    await cleanupStoredFiles(uploaded);
    throw error;
  }
};

const keyToStoredFile = (key, name) => {
  if (!key) return null;
  const ext = extractFileExtension(name || key, '');
  return { key, ext };
};

const getOrganizationByUserId = async (userId) => {
  const organization = await prisma.organizationProfile.findUnique({
    where: { userId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          city: true,
          isActive: true,
        },
      },
    },
  });

  if (!organization) {
    throw ApiError.notFound('Organization profile not found for this account');
  }

  return organization;
};

const ensureOrganizationExists = async (organizationId) => {
  const org = await prisma.organizationProfile.findUnique({
    where: { id: organizationId },
    select: { id: true, organizationName: true },
  });
  if (!org) {
    throw ApiError.notFound('Organization not found');
  }
  return org;
};

// ============================================================================
// A) Organization Portal Services (ORGANIZATION only)
// ============================================================================

export const getPortalDashboard = async (userId) => {
  const organization = await getOrganizationByUserId(userId);

  const [
    receiptsAggregate,
    financialCasesCount,
    medicalCasesCount,
    availableContributionsCount,
    recentReceipts,
    counts,
  ] = await Promise.all([
    prisma.donationReceipt.aggregate({
      where: { organizationId: organization.id },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.financialSupportCase.count({
      where: { organizationId: organization.id },
    }),
    prisma.medicalNeedCase.count({
      where: { organizationId: organization.id },
    }),
    prisma.contributionItem.count({
      where: { organizationId: organization.id, status: 'available' },
    }),
    prisma.donationReceipt.findMany({
      where: { organizationId: organization.id },
      orderBy: { donatedAt: 'desc' },
      take: 10,
      include: {
        donor: { select: { id: true, name: true } },
        financialCase: { select: { id: true, title: true } },
      },
    }),
    prisma.contributionItem.count({
      where: { organizationId: organization.id },
    }),
  ]);

  const orgWithCounts = {
    ...organization,
    _count: {
      financialCases: financialCasesCount,
      medicalCases: medicalCasesCount,
      contributions: counts,
    },
  };

  return {
    organization: formatOrganizationSummary(orgWithCounts),
    totalCollectedEgp: Number(receiptsAggregate._sum.amount ?? 0),
    financialCasesCount,
    medicalCasesCount,
    availableContributionsCount,
    receiptsCount: receiptsAggregate._count.id ?? 0,
    recentReceipts: recentReceipts.map(formatDonationReceipt),
  };
};

export const updatePortalProfile = async (userId, payload) => {
  const organization = await getOrganizationByUserId(userId);

  const updateData = {};
  if (payload.organizationName !== undefined) updateData.organizationName = payload.organizationName;
  if (payload.description !== undefined) updateData.description = payload.description;
  if (payload.address !== undefined) updateData.address = payload.address;
  if (payload.contactNumber !== undefined) updateData.contactNumber = payload.contactNumber;
  if (payload.fieldOfWork !== undefined) updateData.fieldOfWork = payload.fieldOfWork;
  if (payload.websiteOrFacebookLink !== undefined) {
    updateData.websiteOrFacebookLink = payload.websiteOrFacebookLink;
  }
  if (payload.availableServices !== undefined) {
    updateData.availableServices = payload.availableServices;
  }

  const updated = await prisma.organizationProfile.update({
    where: { id: organization.id },
    data: updateData,
    include: {
      user: { select: { email: true, city: true } },
      _count: {
        select: { financialCases: true, medicalCases: true, contributions: true },
      },
    },
  });

  return formatOrganizationSummary(updated);
};

export const createPortalFinancialCase = async (userId, payload, files = {}) => {
  const organization = await getOrganizationByUserId(userId);
  const image = await uploadOptionalFile(files.image?.[0], 'communities/financial-cases');

  const created = await withUploadCleanup([image], () =>
    prisma.financialSupportCase.create({
      data: {
        organizationId: organization.id,
        title: payload.title,
        description: payload.description,
        targetAmount: payload.targetAmount,
        imageUrl: image?.url ?? null,
        imageKey: image?.key ?? null,
      },
      include: {
        organization: {
          select: { id: true, userId: true, organizationName: true, contactNumber: true },
        },
      },
    })
  );

  return formatFinancialCase(created);
};

export const deletePortalFinancialCase = async (userId, caseId) => {
  const organization = await getOrganizationByUserId(userId);

  const existing = await prisma.financialSupportCase.findUnique({
    where: { id: caseId },
    select: { id: true, organizationId: true, imageKey: true },
  });

  if (!existing) {
    throw ApiError.notFound('Financial support case not found');
  }

  if (existing.organizationId !== organization.id) {
    throw ApiError.forbidden('You can only delete financial cases belonging to your organization');
  }

  await prisma.financialSupportCase.delete({ where: { id: caseId } });
  await cleanupStoredFiles([keyToStoredFile(existing.imageKey)]);
  return { deletedId: caseId };
};

export const createPortalMedicalCase = async (userId, payload, files = {}) => {
  const organization = await getOrganizationByUserId(userId);
  const image = await uploadOptionalFile(files.image?.[0], 'communities/medical-cases');

  const created = await withUploadCleanup([image], () =>
    prisma.medicalNeedCase.create({
      data: {
        createdByUserId: userId,
        organizationId: organization.id,
        title: payload.title,
        description: payload.description,
        caseType: payload.caseType,
        urgency: payload.urgency ?? 'urgent',
        phone: payload.phone,
        location: payload.location ?? null,
        customQuickMessage: payload.customQuickMessage ?? null,
        imageUrl: image?.url ?? null,
        imageKey: image?.key ?? null,
      },
      include: {
        createdBy: { select: { id: true, name: true, role: true } },
        organization: {
          select: { id: true, userId: true, organizationName: true, contactNumber: true },
        },
      },
    })
  );

  return formatMedicalCase(created);
};

export const deletePortalMedicalCase = async (userId, caseId) => {
  const organization = await getOrganizationByUserId(userId);

  const existing = await prisma.medicalNeedCase.findUnique({
    where: { id: caseId },
    select: { id: true, organizationId: true, imageKey: true },
  });

  if (!existing) {
    throw ApiError.notFound('Medical need case not found');
  }

  if (existing.organizationId !== organization.id) {
    throw ApiError.forbidden('You can only delete medical cases belonging to your organization');
  }

  await prisma.medicalNeedCase.delete({ where: { id: caseId } });
  await cleanupStoredFiles([keyToStoredFile(existing.imageKey)]);
  return { deletedId: caseId };
};

export const listPortalReceipts = async (userId, query = {}) => {
  const organization = await getOrganizationByUserId(userId);
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const where = { organizationId: organization.id };

  const [total, receipts] = await Promise.all([
    prisma.donationReceipt.count({ where }),
    prisma.donationReceipt.findMany({
      where,
      orderBy: { donatedAt: 'desc' },
      skip,
      take: limit,
      include: {
        donor: { select: { id: true, name: true } },
        financialCase: { select: { id: true, title: true } },
      },
    }),
  ]);

  return {
    receipts: receipts.map(formatDonationReceipt),
    pagination: buildPagination(page, limit, total),
  };
};

// ============================================================================
// B) Financial Cases, Donations, Medical Cases & Contributions Services
// ============================================================================

export const listFinancialCases = async (query = {}) => {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const where = {};
  if (query.organizationId) {
    where.organizationId = query.organizationId;
  }
  if (query.onlyActive === true) {
    where.collectedAmount = { lt: prisma.financialSupportCase.fields.targetAmount };
  }

  const [total, cases] = await Promise.all([
    prisma.financialSupportCase.count({ where }),
    prisma.financialSupportCase.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        organization: {
          select: { id: true, userId: true, organizationName: true, contactNumber: true },
        },
      },
    }),
  ]);

  return {
    financialCases: cases.map(formatFinancialCase),
    pagination: buildPagination(page, limit, total),
  };
};

export const donateToFinancialCase = async (userId, caseId, payload) => {
  const { amount, method } = payload;

  if (!amount || amount <= 0) {
    throw ApiError.badRequest('Donation amount must be greater than 0');
  }

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.financialSupportCase.findUnique({
      where: { id: caseId },
    });

    if (!existing) {
      throw ApiError.notFound('Financial support case not found');
    }

    const remainingAmount = Math.max(0, existing.targetAmount - existing.collectedAmount);
    if (remainingAmount <= 0) {
      throw ApiError.badRequest('This financial support case has already reached its target');
    }

    if (amount > remainingAmount) {
      throw ApiError.badRequest(
        `Donation amount exceeds the remaining needed amount (${remainingAmount} EGP)`
      );
    }

    const updatedCase = await tx.financialSupportCase.update({
      where: { id: caseId },
      data: {
        collectedAmount: { increment: amount },
      },
      include: {
        organization: {
          select: { id: true, userId: true, organizationName: true, contactNumber: true },
        },
      },
    });

    const receipt = await tx.donationReceipt.create({
      data: {
        caseId,
        organizationId: existing.organizationId,
        donorUserId: userId,
        amount,
        method,
      },
      include: {
        donor: { select: { id: true, name: true } },
        financialCase: { select: { id: true, title: true } },
        organization: { select: { id: true, organizationName: true } },
      },
    });

    return {
      receipt: formatDonationReceipt(receipt),
      financialCase: formatFinancialCase(updatedCase),
      organizationUserId: updatedCase.organization.userId,
    };
  });

  void notifyUser({
    userId: result.organizationUserId,
    title: 'تبرع مالي جديد للجمعية',
    body: `تم التبرع بمبلغ ${amount} جنيه لصالح حالة "${result.financialCase.title}"`,
    type: 'communityDonation',
    data: { caseId, receiptId: result.receipt.id, amount },
  });

  return {
    receipt: result.receipt,
    financialCase: result.financialCase,
  };
};

export const listMyDonations = async (userId, query = {}) => {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const where = { donorUserId: userId };

  const [total, receipts] = await Promise.all([
    prisma.donationReceipt.count({ where }),
    prisma.donationReceipt.findMany({
      where,
      orderBy: { donatedAt: 'desc' },
      skip,
      take: limit,
      include: {
        financialCase: { select: { id: true, title: true } },
        organization: { select: { id: true, organizationName: true } },
      },
    }),
  ]);

  return {
    donations: receipts.map(formatDonationReceipt),
    pagination: buildPagination(page, limit, total),
  };
};

export const listMedicalCases = async (query = {}) => {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const where = {};
  if (query.caseType) where.caseType = query.caseType;
  if (query.urgency) where.urgency = query.urgency;
  if (query.organizationId) where.organizationId = query.organizationId;

  if (query.search) {
    where.OR = [
      { title: { contains: query.search, mode: 'insensitive' } },
      { description: { contains: query.search, mode: 'insensitive' } },
      { location: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const [total, cases] = await Promise.all([
    prisma.medicalNeedCase.count({ where }),
    prisma.medicalNeedCase.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        createdBy: { select: { id: true, name: true, role: true } },
        organization: {
          select: { id: true, userId: true, organizationName: true, contactNumber: true },
        },
      },
    }),
  ]);

  return {
    medicalCases: cases.map(formatMedicalCase),
    pagination: buildPagination(page, limit, total),
  };
};

export const createMedicalCase = async (userId, payload, files = {}) => {
  if (payload.organizationId) {
    await ensureOrganizationExists(payload.organizationId);
  }
  const image = await uploadOptionalFile(files.image?.[0], 'communities/medical-cases');

  const created = await withUploadCleanup([image], () =>
    prisma.medicalNeedCase.create({
      data: {
        createdByUserId: userId,
        organizationId: payload.organizationId ?? null,
        title: payload.title,
        description: payload.description,
        caseType: payload.caseType,
        urgency: payload.urgency ?? 'urgent',
        phone: payload.phone,
        location: payload.location ?? null,
        customQuickMessage: payload.customQuickMessage ?? null,
        imageUrl: image?.url ?? null,
        imageKey: image?.key ?? null,
      },
      include: {
        createdBy: { select: { id: true, name: true, role: true } },
        organization: {
          select: { id: true, userId: true, organizationName: true, contactNumber: true },
        },
      },
    })
  );

  return formatMedicalCase(created);
};

export const deleteMedicalCase = async (userId, caseId) => {
  const existing = await prisma.medicalNeedCase.findUnique({
    where: { id: caseId },
    include: {
      organization: { select: { userId: true } },
    },
  });

  if (!existing) {
    throw ApiError.notFound('Medical need case not found');
  }

  const isCreator = existing.createdByUserId === userId;
  const isLinkedOrg = existing.organization?.userId === userId;

  if (!isCreator && !isLinkedOrg) {
    throw ApiError.forbidden('You do not have permission to delete this medical case');
  }

  await prisma.medicalNeedCase.delete({ where: { id: caseId } });
  await cleanupStoredFiles([keyToStoredFile(existing.imageKey)]);
  return { deletedId: caseId };
};

export const listContributions = async (query = {}) => {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const where = {};
  if (query.category) where.category = query.category;
  if (query.status) where.status = query.status;
  if (query.organizationId) where.organizationId = query.organizationId;

  if (query.search) {
    where.OR = [
      { title: { contains: query.search, mode: 'insensitive' } },
      { description: { contains: query.search, mode: 'insensitive' } },
      { itemName: { contains: query.search, mode: 'insensitive' } },
      { location: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const [total, items] = await Promise.all([
    prisma.contributionItem.count({ where }),
    prisma.contributionItem.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        donor: { select: { id: true, name: true } },
        organization: { select: { id: true, organizationName: true } },
      },
    }),
  ]);

  return {
    contributions: items.map(formatContributionItem),
    pagination: buildPagination(page, limit, total),
  };
};

export const createContribution = async (userId, payload, files = {}) => {
  if (payload.organizationId) {
    await ensureOrganizationExists(payload.organizationId);
  }
  const image = await uploadOptionalFile(files.image?.[0], 'communities/contributions');
  let attachment = null;
  try {
    attachment = await uploadOptionalFile(files.attachment?.[0], 'communities/contributions');
  } catch (error) {
    await cleanupStoredFiles([image]);
    throw error;
  }

  const created = await withUploadCleanup([image, attachment], () =>
    prisma.contributionItem.create({
      data: {
        donorUserId: userId,
        organizationId: payload.organizationId ?? null,
        title: payload.title,
        description: payload.description,
        phone: payload.phone,
        category: payload.category ?? 'medicine',
        itemName: payload.itemName ?? null,
        quantity: payload.quantity ?? null,
        expiryDate: payload.expiryDate ?? null,
        location: payload.location ?? null,
        imageUrl: image?.url ?? null,
        imageKey: image?.key ?? null,
        attachmentUrl: attachment?.url ?? null,
        attachmentName: attachment?.name ?? null,
        attachmentKey: attachment?.key ?? null,
      },
      include: {
        donor: { select: { id: true, name: true } },
        organization: { select: { id: true, organizationName: true } },
      },
    })
  );

  return formatContributionItem(created);
};

export const toggleContributionStatus = async (userId, userRole, contributionId) => {
  const existing = await prisma.contributionItem.findUnique({
    where: { id: contributionId },
  });

  if (!existing) {
    throw ApiError.notFound('Contribution item not found');
  }

  const isOwner = existing.donorUserId === userId;
  const isOrganization = userRole === 'ORGANIZATION';

  if (!isOwner && !isOrganization) {
    throw ApiError.forbidden('Only the donor or an organization can update contribution status');
  }

  const nextStatus = existing.status === 'available' ? 'delivered' : 'available';

  const updated = await prisma.contributionItem.update({
    where: { id: contributionId },
    data: { status: nextStatus },
    include: {
      donor: { select: { id: true, name: true } },
      organization: { select: { id: true, organizationName: true } },
    },
  });

  return formatContributionItem(updated);
};

export const deleteContribution = async (userId, contributionId) => {
  const existing = await prisma.contributionItem.findUnique({
    where: { id: contributionId },
    select: {
      id: true,
      donorUserId: true,
      imageKey: true,
      attachmentKey: true,
      attachmentName: true,
    },
  });

  if (!existing) {
    throw ApiError.notFound('Contribution item not found');
  }

  if (existing.donorUserId !== userId) {
    throw ApiError.forbidden('You can only delete your own contributions');
  }

  await prisma.contributionItem.delete({ where: { id: contributionId } });
  await cleanupStoredFiles([
    keyToStoredFile(existing.imageKey),
    keyToStoredFile(existing.attachmentKey, existing.attachmentName),
  ]);
  return { deletedId: contributionId };
};

// ============================================================================
// C) Charity-Donor Chat Services (reusing ChatThread / CHARITY_DONOR)
// ============================================================================

const CHAT_USER_SELECT = {
  id: true,
  name: true,
  role: true,
  lastSeenAt: true,
  isActive: true,
  organizationProfile: {
    select: { organizationName: true },
  },
};

const CHAT_CONTEXT_TYPES = ['contribution', 'medicalCase'];

/**
 * Validates that an optional chat context (contribution | medicalCase) exists and relates
 * to one of the two chat participants (as owner, or as the linked organization).
 */
const validateChatContext = async (contextType, contextId, userIdA, userIdB) => {
  if (!contextType && !contextId) return null;
  if (!contextType || !contextId) {
    throw ApiError.badRequest('contextType and contextId must be provided together', [
      { path: 'body.contextId', message: 'contextType and contextId must be provided together' },
    ]);
  }
  if (!CHAT_CONTEXT_TYPES.includes(contextType)) {
    throw ApiError.badRequest('Invalid contextType', [
      { path: 'body.contextType', message: 'contextType must be contribution or medicalCase' },
    ]);
  }

  const pair = [userIdA, userIdB];
  let ownerId;
  let orgUserId = null;

  if (contextType === 'contribution') {
    const item = await prisma.contributionItem.findUnique({
      where: { id: contextId },
      select: { donorUserId: true, organization: { select: { userId: true } } },
    });
    if (!item) throw ApiError.notFound('Chat context contribution not found');
    ownerId = item.donorUserId;
    orgUserId = item.organization?.userId ?? null;
  } else {
    const item = await prisma.medicalNeedCase.findUnique({
      where: { id: contextId },
      select: { createdByUserId: true, organization: { select: { userId: true } } },
    });
    if (!item) throw ApiError.notFound('Chat context medical case not found');
    ownerId = item.createdByUserId;
    orgUserId = item.organization?.userId ?? null;
  }

  if (!pair.includes(ownerId) && !(orgUserId && pair.includes(orgUserId))) {
    throw ApiError.badRequest('Chat context does not belong to either chat participant', [
      { path: 'body.contextId', message: 'The referenced item is not related to these users' },
    ]);
  }

  return { contextType, contextId };
};

const hasDirectChatRelation = async (userIdA, userIdB) => {
  const pair = [userIdA, userIdB];
  const [contribution, medicalCase] = await Promise.all([
    prisma.contributionItem.findFirst({
      where: { donorUserId: { in: pair } },
      select: { id: true },
    }),
    prisma.medicalNeedCase.findFirst({
      where: { createdByUserId: { in: pair } },
      select: { id: true },
    }),
  ]);
  return Boolean(contribution || medicalCase);
};

/**
 * Resolves the chat type for a pair of users:
 * - exactly one ORGANIZATION  -> CHARITY_DONOR (unchanged behaviour)
 * - otherwise (user <-> user) -> DONATION_DIRECT, allowed when either user published a
 *   contribution or a medical case (or when a direct thread already exists).
 */
const validateCharityDonorPair = async (userId, peerUserId) => {
  if (userId === peerUserId) {
    throw ApiError.badRequest('Cannot chat with yourself');
  }

  const [currentUser, peerUser] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: CHAT_USER_SELECT }),
    prisma.user.findUnique({ where: { id: peerUserId }, select: CHAT_USER_SELECT }),
  ]);

  if (!currentUser || !currentUser.isActive) {
    throw ApiError.unauthorized('User account is inactive or no longer exists');
  }

  if (!peerUser || !peerUser.isActive) {
    throw ApiError.notFound('User not found');
  }

  const isOneOrganization =
    (currentUser.role === 'ORGANIZATION' && peerUser.role !== 'ORGANIZATION') ||
    (currentUser.role !== 'ORGANIZATION' && peerUser.role === 'ORGANIZATION');

  if (isOneOrganization) {
    const organizationUserId =
      currentUser.role === 'ORGANIZATION' ? currentUser.id : peerUser.id;
    return { currentUser, peerUser, organizationUserId, threadType: 'CHARITY_DONOR' };
  }

  const existingThread = await prisma.chatThread.findFirst({
    where: {
      type: 'DONATION_DIRECT',
      AND: [
        { participants: { some: { userId } } },
        { participants: { some: { userId: peerUserId } } },
      ],
    },
    select: { id: true },
  });

  if (!existingThread && !(await hasDirectChatRelation(userId, peerUserId))) {
    throw ApiError.badRequest(
      'Direct chat requires a published contribution or medical case between the two users'
    );
  }

  return { currentUser, peerUser, organizationUserId: null, threadType: 'DONATION_DIRECT' };
};

const findOrCreateCharityThread = async (userAId, userBId, type = 'CHARITY_DONOR') => {
  const existing = await prisma.chatThread.findFirst({
    where: {
      type,
      AND: [
        { participants: { some: { userId: userAId } } },
        { participants: { some: { userId: userBId } } },
      ],
    },
    include: {
      participants: true,
    },
  });

  if (existing) return existing;

  return prisma.chatThread.create({
    data: {
      type,
      participants: {
        create: [{ userId: userAId }, { userId: userBId }],
      },
    },
    include: {
      participants: true,
    },
  });
};

export const listCharityChats = async (userId) => {
  const threads = await prisma.chatThread.findMany({
    where: {
      type: { in: ['CHARITY_DONOR', 'DONATION_DIRECT'] },
      participants: { some: { userId } },
    },
    include: {
      participants: {
        include: {
          user: { select: CHAT_USER_SELECT },
        },
      },
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: {
          id: true,
          text: true,
          senderId: true,
          createdAt: true,
          imageUrl: true,
          attachmentUrl: true,
          attachmentName: true,
        },
      },
    },
    orderBy: { updatedAt: 'desc' },
  });

  const chats = await Promise.all(
    threads.map(async (thread) => {
      const peerParticipant = thread.participants.find((p) => p.userId !== userId);
      const myParticipant = thread.participants.find((p) => p.userId === userId);
      const peerUser = peerParticipant?.user;

      if (!peerUser || !peerUser.isActive) return null;

      const lastMsg = thread.messages?.[0] ?? null;
      const myLastReadAt = myParticipant?.lastReadAt ?? new Date(0);

      let unreadCount = 0;
      if (lastMsg) {
        unreadCount = await prisma.chatMessage.count({
          where: {
            threadId: thread.id,
            senderId: { not: userId },
            createdAt: { gt: myLastReadAt },
          },
        });
      }

      return {
        threadId: thread.id,
        peer: formatCharityChatPeer(peerUser),
        lastMessage: formatLastMessage(lastMsg),
        unreadCount,
      };
    })
  );

  return {
    chats: chats.filter(Boolean),
  };
};

export const getCharityChatMessages = async (userId, peerUserId, query = {}) => {
  const { peerUser, organizationUserId, threadType } = await validateCharityDonorPair(
    userId,
    peerUserId
  );
  const thread = await findOrCreateCharityThread(userId, peerUserId, threadType);

  await prisma.chatParticipant.updateMany({
    where: {
      threadId: thread.id,
      userId,
    },
    data: {
      lastReadAt: new Date(),
    },
  });

  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 30;
  const skip = (page - 1) * limit;

  const [total, messages] = await Promise.all([
    prisma.chatMessage.count({ where: { threadId: thread.id } }),
    prisma.chatMessage.findMany({
      where: { threadId: thread.id },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    threadId: thread.id,
    peer: formatCharityChatPeer(peerUser),
    messages: messages.map((m) => formatCharityChatMessage(m, userId, organizationUserId)),
    pagination: buildPagination(page, limit, total),
  };
};

export const sendCharityMessage = async (
  senderId,
  peerUserId,
  payload,
  { emitToSender = false } = {}
) => {
  const { organizationUserId, threadType } = await validateCharityDonorPair(senderId, peerUserId);
  const text = (payload.text ?? '').trim();
  const imageFile = payload.files?.image?.[0];
  const attachmentFile = payload.files?.attachment?.[0];

  if (!text && !imageFile && !attachmentFile) {
    throw ApiError.badRequest('Message must contain text, an image, or an attachment', [
      { path: 'body.text', message: 'text is required when no image or attachment is provided' },
    ]);
  }

  const context = await validateChatContext(
    payload.contextType,
    payload.contextId,
    senderId,
    peerUserId
  );
  const thread = await findOrCreateCharityThread(senderId, peerUserId, threadType);
  const image = await uploadOptionalFile(imageFile, 'communities/chat');
  let attachment = null;
  try {
    attachment = await uploadOptionalFile(attachmentFile, 'communities/chat');
  } catch (error) {
    await cleanupStoredFiles([image]);
    throw error;
  }
  const now = new Date();

  const [createdMessage] = await withUploadCleanup([image, attachment], () =>
    prisma.$transaction([
      prisma.chatMessage.create({
        data: {
          threadId: thread.id,
          senderId,
          text,
          imageUrl: image?.url ?? null,
          imageKey: image?.key ?? null,
          attachmentUrl: attachment?.url ?? null,
          attachmentName: attachment?.name ?? null,
          attachmentKey: attachment?.key ?? null,
          contextType: context?.contextType ?? null,
          contextId: context?.contextId ?? null,
        },
      }),
      prisma.chatThread.update({
        where: { id: thread.id },
        data: { updatedAt: now },
      }),
      prisma.chatParticipant.updateMany({
        where: {
          threadId: thread.id,
          userId: senderId,
        },
        data: { lastReadAt: now },
      }),
    ])
  );

  const messageForSender = formatCharityChatMessage(createdMessage, senderId, organizationUserId);
  const messageForRecipient = formatCharityChatMessage(
    createdMessage,
    peerUserId,
    organizationUserId
  );

  emitToUser(peerUserId, 'charity:message:new', messageForRecipient);
  if (emitToSender) {
    emitToUser(senderId, 'charity:message:new', messageForSender);
  }

  return messageForSender;
};

// ============================================================================
// D) Communities / Organizations Directory Services
// ============================================================================

export const listCommunities = async (query = {}) => {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const where = {
    user: { isActive: true },
  };

  if (query.fieldOfWork) {
    where.fieldOfWork = { contains: query.fieldOfWork, mode: 'insensitive' };
  }

  if (query.search) {
    where.OR = [
      { organizationName: { contains: query.search, mode: 'insensitive' } },
      { description: { contains: query.search, mode: 'insensitive' } },
      { address: { contains: query.search, mode: 'insensitive' } },
      { fieldOfWork: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const [total, organizations] = await Promise.all([
    prisma.organizationProfile.count({ where }),
    prisma.organizationProfile.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        user: { select: { email: true, city: true } },
        _count: {
          select: { financialCases: true, medicalCases: true, contributions: true },
        },
      },
    }),
  ]);

  return {
    organizations: organizations.map(formatOrganizationSummary),
    pagination: buildPagination(page, limit, total),
  };
};

export const getCommunityDetails = async (organizationId) => {
  const organization = await prisma.organizationProfile.findUnique({
    where: { id: organizationId },
    include: {
      user: { select: { email: true, city: true, isActive: true } },
      _count: {
        select: { financialCases: true, medicalCases: true, contributions: true },
      },
      financialCases: {
        orderBy: { createdAt: 'desc' },
      },
      medicalCases: {
        orderBy: { createdAt: 'desc' },
        include: {
          createdBy: { select: { id: true, name: true, role: true } },
          organization: {
            select: { id: true, userId: true, organizationName: true, contactNumber: true },
          },
        },
      },
    },
  });

  if (!organization || !organization.user?.isActive) {
    throw ApiError.notFound('Organization not found');
  }

  return {
    organization: formatOrganizationSummary(organization),
    contact: {
      websiteOrFacebookLink: organization.websiteOrFacebookLink ?? null,
      phone: organization.contactNumber,
      email: organization.user?.email ?? null,
      address: organization.address,
    },
    financialCases: organization.financialCases.map(formatFinancialCase),
    medicalCases: organization.medicalCases.map(formatMedicalCase),
  };
};
