import { prisma } from '../../config/prisma.js';
import { emitToUser, isUserOnline } from '../../config/socket.js';
import { notifyUser } from '../notifications/notificationDispatcher.js';
import { ApiError } from '../../utils/apiError.js';
import { deleteFile, extractFileExtension, uploadFile } from '../../utils/storageService.js';
import {
  buildPagination,
  calculateDistanceKm,
  formatLastMessage,
  formatMedicine,
  formatPharmacyChatMessage,
  formatPharmacyChatPeer,
  formatPharmacyProfile,
  formatReservation,
} from './helpers.js';

const RESERVATION_INCLUDE = {
  pharmacy: {
    select: {
      id: true,
      userId: true,
      pharmacyName: true,
      address: true,
      contactNumber: true,
    },
  },
  patient: {
    select: {
      id: true,
      userId: true,
      user: {
        select: {
          name: true,
          phone: true,
        },
      },
    },
  },
};

const getPharmacyByUserId = async (userId) => {
  const pharmacy = await prisma.pharmacyProfile.findUnique({
    where: { userId },
    include: {
      medicines: {
        select: {
          availability: true,
          category: true,
        },
      },
    },
  });
  if (!pharmacy) {
    throw ApiError.notFound('Pharmacy profile not found');
  }
  return pharmacy;
};

const getPatientByUserId = async (userId) => {
  const patient = await prisma.patientProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      userId: true,
    },
  });
  if (!patient) {
    throw ApiError.notFound('Patient profile not found');
  }
  return patient;
};

// ============================================================================
// A) Pharmacy Portal Services (PHARMACY only)
// ============================================================================

export const getPortalDashboard = async (userId) => {
  const pharmacy = await getPharmacyByUserId(userId);

  const [pendingOrdersCount, availableMedsCount, lowOrOutMedsCount, recentOrders] =
    await Promise.all([
      prisma.pharmacyReservation.count({
        where: {
          pharmacyId: pharmacy.id,
          status: { in: ['pending', 'confirmed'] },
        },
      }),
      prisma.pharmacyMedicine.count({
        where: {
          pharmacyId: pharmacy.id,
          availability: 'inStock',
        },
      }),
      prisma.pharmacyMedicine.count({
        where: {
          pharmacyId: pharmacy.id,
          availability: { in: ['lowStock', 'outOfStock'] },
        },
      }),
      prisma.pharmacyReservation.findMany({
        where: { pharmacyId: pharmacy.id },
        include: RESERVATION_INCLUDE,
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

  return {
    pharmacy: formatPharmacyProfile(pharmacy),
    isOpenNow: Boolean(pharmacy.isOpenNow),
    pendingOrdersCount,
    availableMedsCount,
    lowOrOutMedsCount,
    recentOrders: recentOrders.map(formatReservation),
  };
};

export const updatePortalStatus = async (userId, payload) => {
  const pharmacy = await getPharmacyByUserId(userId);

  const updated = await prisma.pharmacyProfile.update({
    where: { id: pharmacy.id },
    data: { isOpenNow: payload.isOpenNow },
    include: {
      medicines: {
        select: { availability: true, category: true },
      },
    },
  });

  return formatPharmacyProfile(updated);
};

export const updatePortalProfile = async (userId, payload) => {
  const pharmacy = await getPharmacyByUserId(userId);

  const data = {};
  const updatableFields = [
    'pharmacyName',
    'pharmacistName',
    'area',
    'address',
    'contactNumber',
    'workingHours',
    'is24Hours',
    'hasDelivery',
    'deliveryFee',
    'deliveryEta',
    'isLupusPartner',
    'lupusDiscountPercent',
    'latitude',
    'longitude',
  ];

  for (const field of updatableFields) {
    if (payload[field] !== undefined) {
      data[field] = payload[field];
    }
  }

  const updated = await prisma.pharmacyProfile.update({
    where: { id: pharmacy.id },
    data,
    include: {
      medicines: {
        select: { availability: true, category: true },
      },
    },
  });

  return formatPharmacyProfile(updated);
};

export const listPortalMedicines = async (userId, query = {}) => {
  const pharmacy = await getPharmacyByUserId(userId);
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const where = {
    pharmacyId: pharmacy.id,
    ...(query.category ? { category: query.category } : {}),
    ...(query.availability ? { availability: query.availability } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { nameEn: { contains: query.search, mode: 'insensitive' } },
            { scientificName: { contains: query.search, mode: 'insensitive' } },
            { strength: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [total, items] = await Promise.all([
    prisma.pharmacyMedicine.count({ where }),
    prisma.pharmacyMedicine.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    medicines: items.map(formatMedicine),
    pagination: buildPagination(page, limit, total),
  };
};

export const createPortalMedicine = async (userId, payload) => {
  const pharmacy = await getPharmacyByUserId(userId);

  const created = await prisma.pharmacyMedicine.create({
    data: {
      pharmacyId: pharmacy.id,
      name: payload.name,
      nameEn: payload.nameEn ?? null,
      scientificName: payload.scientificName,
      strength: payload.strength,
      priceEgp: payload.priceEgp,
      availability: payload.availability ?? 'inStock',
      category: payload.category ?? 'general',
      requiresPrescription: payload.requiresPrescription ?? false,
      alternative: payload.alternative ?? null,
    },
  });

  return formatMedicine(created);
};

export const updatePortalMedicine = async (userId, medicineId, payload) => {
  const pharmacy = await getPharmacyByUserId(userId);

  const existing = await prisma.pharmacyMedicine.findUnique({
    where: { id: medicineId },
  });

  if (!existing) {
    throw ApiError.notFound('Medicine not found');
  }

  if (existing.pharmacyId !== pharmacy.id) {
    throw ApiError.forbidden('You can only update medicines in your own pharmacy');
  }

  const data = {};
  const updatableFields = [
    'name',
    'nameEn',
    'scientificName',
    'strength',
    'priceEgp',
    'availability',
    'category',
    'requiresPrescription',
    'alternative',
  ];

  for (const field of updatableFields) {
    if (payload[field] !== undefined) {
      data[field] = payload[field];
    }
  }

  const updated = await prisma.pharmacyMedicine.update({
    where: { id: medicineId },
    data,
  });

  return formatMedicine(updated);
};

export const deletePortalMedicine = async (userId, medicineId) => {
  const pharmacy = await getPharmacyByUserId(userId);

  const existing = await prisma.pharmacyMedicine.findUnique({
    where: { id: medicineId },
    select: { id: true, pharmacyId: true },
  });

  if (!existing) {
    throw ApiError.notFound('Medicine not found');
  }

  if (existing.pharmacyId !== pharmacy.id) {
    throw ApiError.forbidden('You can only delete medicines in your own pharmacy');
  }

  await prisma.pharmacyMedicine.delete({ where: { id: medicineId } });
  return { deletedId: medicineId };
};

export const listPortalOrders = async (userId, query = {}) => {
  const pharmacy = await getPharmacyByUserId(userId);
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const where = {
    pharmacyId: pharmacy.id,
    ...(query.status ? { status: query.status } : {}),
  };

  if (query.type === 'prescription') {
    where.OR = [
      { prescriptionFileUrl: { not: null } },
      { prescriptionFileName: { not: null } },
    ];
  } else if (query.type === 'medicine') {
    where.prescriptionFileUrl = null;
    where.prescriptionFileName = null;
  }

  const [total, items] = await Promise.all([
    prisma.pharmacyReservation.count({ where }),
    prisma.pharmacyReservation.findMany({
      where,
      include: RESERVATION_INCLUDE,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    orders: items.map(formatReservation),
    pagination: buildPagination(page, limit, total),
  };
};

export const updatePortalOrder = async (userId, orderId, payload) => {
  const pharmacy = await getPharmacyByUserId(userId);

  const existing = await prisma.pharmacyReservation.findUnique({
    where: { id: orderId },
  });

  if (!existing) {
    throw ApiError.notFound('Order not found');
  }

  if (existing.pharmacyId !== pharmacy.id) {
    throw ApiError.forbidden('You can only manage orders for your own pharmacy');
  }

  if (existing.status === 'cancelled') {
    throw ApiError.badRequest('Cannot update a cancelled order');
  }

  const data = {};
  if (payload.status !== undefined) data.status = payload.status;
  if (payload.unitPriceEgp !== undefined) data.unitPriceEgp = payload.unitPriceEgp;
  if (payload.pharmacistReply !== undefined) data.pharmacistReply = payload.pharmacistReply;
  if (payload.suggestedAlternative !== undefined) {
    data.suggestedAlternative = payload.suggestedAlternative;
  }

  const updated = await prisma.pharmacyReservation.update({
    where: { id: orderId },
    data,
    include: RESERVATION_INCLUDE,
  });

  void notifyUser({
    userId: updated.patient.userId,
    title: 'تحديث طلب الصيدلية',
    body: `تم تحديث حالة طلبك (${updated.medicineName}) إلى ${updated.status}`,
    type: 'pharmacyOrder',
    data: { orderId: updated.id, pharmacyId: pharmacy.id, status: updated.status },
  });

  return formatReservation(updated);
};

// ============================================================================
// B) Patient Reservations Services (PATIENT only)
// ============================================================================

export const listMyReservations = async (userId, query = {}) => {
  const patient = await getPatientByUserId(userId);
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;

  const where = {
    patientId: patient.id,
    ...(query.status ? { status: query.status } : {}),
  };

  const [total, items] = await Promise.all([
    prisma.pharmacyReservation.count({ where }),
    prisma.pharmacyReservation.findMany({
      where,
      include: RESERVATION_INCLUDE,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    reservations: items.map(formatReservation),
    pagination: buildPagination(page, limit, total),
  };
};

export const cancelMyReservation = async (userId, orderId) => {
  const patient = await getPatientByUserId(userId);

  const existing = await prisma.pharmacyReservation.findUnique({
    where: { id: orderId },
  });

  if (!existing) {
    throw ApiError.notFound('Reservation not found');
  }

  if (existing.patientId !== patient.id) {
    throw ApiError.forbidden('You can only cancel your own reservations');
  }

  if (existing.status !== 'pending' && existing.status !== 'confirmed') {
    throw ApiError.badRequest(
      'Only pending or confirmed reservations can be cancelled'
    );
  }

  const updated = await prisma.pharmacyReservation.update({
    where: { id: orderId },
    data: { status: 'cancelled' },
    include: RESERVATION_INCLUDE,
  });

  void notifyUser({
    userId: updated.patient.userId,
    title: 'تحديث طلب الصيدلية',
    body: `تم تحديث حالة طلبك (${updated.medicineName}) إلى ${updated.status}`,
    type: 'pharmacyOrder',
    data: { orderId: updated.id, pharmacyId: pharmacy.id, status: updated.status },
  });

  return formatReservation(updated);
};

// ============================================================================
// C) Pharmacy-Patient Chat Services (reusing ChatThread / PHARMACY_PATIENT)
// ============================================================================

const CHAT_USER_SELECT = {
  id: true,
  name: true,
  role: true,
  lastSeenAt: true,
  isActive: true,
  pharmacyProfile: {
    select: { pharmacyName: true },
  },
};

const validatePharmacyPatientPair = async (userId, peerUserId) => {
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

  const isValidPair =
    (currentUser.role === 'PHARMACY' && peerUser.role === 'PATIENT') ||
    (currentUser.role === 'PATIENT' && peerUser.role === 'PHARMACY');

  if (!isValidPair) {
    throw ApiError.badRequest(
      'Pharmacy chat requires one PHARMACY account and one PATIENT account'
    );
  }

  const pharmacyUserId =
    currentUser.role === 'PHARMACY' ? currentUser.id : peerUser.id;

  return { currentUser, peerUser, pharmacyUserId };
};

const findOrCreatePharmacyThread = async (userAId, userBId) => {
  const existing = await prisma.chatThread.findFirst({
    where: {
      type: 'PHARMACY_PATIENT',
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
      type: 'PHARMACY_PATIENT',
      participants: {
        create: [{ userId: userAId }, { userId: userBId }],
      },
    },
    include: {
      participants: true,
    },
  });
};

export const listPharmacyChats = async (userId) => {
  const threads = await prisma.chatThread.findMany({
    where: {
      type: 'PHARMACY_PATIENT',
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
        select: { id: true, text: true, senderId: true, createdAt: true },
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
        peer: formatPharmacyChatPeer(peerUser),
        lastMessage: formatLastMessage(lastMsg),
        unreadCount,
      };
    })
  );

  return {
    chats: chats.filter(Boolean),
  };
};

export const getPharmacyChatMessages = async (userId, peerUserId, query = {}) => {
  const { peerUser, pharmacyUserId } = await validatePharmacyPatientPair(
    userId,
    peerUserId
  );
  const thread = await findOrCreatePharmacyThread(userId, peerUserId);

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
      include: {
        attachedMedicine: {
          select: { id: true, name: true, priceEgp: true, strength: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    threadId: thread.id,
    peer: formatPharmacyChatPeer(peerUser),
    messages: messages.map((m) =>
      formatPharmacyChatMessage(m, userId, pharmacyUserId)
    ),
    pagination: buildPagination(page, limit, total),
  };
};

export const sendPharmacyMessage = async (
  senderId,
  peerUserId,
  payload,
  { emitToSender = false } = {}
) => {
  const { pharmacyUserId } = await validatePharmacyPatientPair(senderId, peerUserId);

  let attachedMedicineId = null;
  if (payload.attachedMedicineId) {
    const medicine = await prisma.pharmacyMedicine.findFirst({
      where: {
        id: payload.attachedMedicineId,
        pharmacy: { userId: pharmacyUserId },
      },
      select: { id: true },
    });
    if (!medicine) {
      throw ApiError.badRequest('Attached medicine not found in this pharmacy');
    }
    attachedMedicineId = medicine.id;
  }

  const thread = await findOrCreatePharmacyThread(senderId, peerUserId);
  const now = new Date();

  const [createdMessage] = await prisma.$transaction([
    prisma.chatMessage.create({
      data: {
        threadId: thread.id,
        senderId,
        text: payload.text,
        attachedMedicineId,
      },
      include: {
        attachedMedicine: {
          select: { id: true, name: true, priceEgp: true, strength: true },
        },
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
  ]);

  const messageForSender = formatPharmacyChatMessage(
    createdMessage,
    senderId,
    pharmacyUserId
  );
  const messageForRecipient = formatPharmacyChatMessage(
    createdMessage,
    peerUserId,
    pharmacyUserId
  );

  emitToUser(peerUserId, 'pharmacy:message:new', messageForRecipient);
  if (emitToSender) {
    emitToUser(senderId, 'pharmacy:message:new', messageForSender);
  }

  if (!isUserOnline(peerUserId)) {
    void notifyUser({
      userId: peerUserId,
      title: 'رسالة جديدة من الصيدلية',
      body: payload.text.slice(0, 120),
      type: 'chat',
      data: { chatScope: 'pharmacy', threadId: thread.id, peerUserId: senderId },
    });
  }

  return messageForSender;
};

// ============================================================================
// D) Pharmacies Directory, Details, Reservation & Prescription Services
// ============================================================================

export const listPharmacies = async (query = {}) => {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;
  const search = query.search?.trim() || '';

  const where = {
    user: { isActive: true },
    ...(query.area
      ? { area: { contains: query.area, mode: 'insensitive' } }
      : {}),
    ...(query.openNow === true ? { isOpenNow: true } : {}),
    ...(query.open24Hours === true ? { is24Hours: true } : {}),
    ...(query.hasDelivery === true ? { hasDelivery: true } : {}),
    ...(query.lupusMeds === true
      ? {
          medicines: {
            some: {
              category: { in: ['lupusCore', 'immunosuppressant'] },
              availability: { not: 'outOfStock' },
            },
          },
        }
      : {}),
  };

  if (search) {
    where.OR = [
      { pharmacyName: { contains: search, mode: 'insensitive' } },
      { area: { contains: search, mode: 'insensitive' } },
      { address: { contains: search, mode: 'insensitive' } },
      {
        medicines: {
          some: {
            availability: { not: 'outOfStock' },
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { nameEn: { contains: search, mode: 'insensitive' } },
              { scientificName: { contains: search, mode: 'insensitive' } },
            ],
          },
        },
      },
    ];
  }

  const hasCoords = typeof query.lat === 'number' && typeof query.lng === 'number';
  const isNearestSort = query.sort === 'nearest';

  const orderBy =
    query.sort === 'newest'
      ? [{ createdAt: 'desc' }]
      : [{ rating: 'desc' }, { reviewsCount: 'desc' }, { createdAt: 'desc' }];

  let total;
  let items;

  if (isNearestSort) {
    const allItems = await prisma.pharmacyProfile.findMany({
      where,
      include: { medicines: true },
      orderBy,
    });
    total = allItems.length;

    const withDist = allItems.map((pharmacy) => ({
      pharmacy,
      distanceKm: hasCoords
        ? calculateDistanceKm(query.lat, query.lng, pharmacy.latitude, pharmacy.longitude)
        : null,
    }));

    withDist.sort((a, b) => {
      if (a.distanceKm === null && b.distanceKm === null) return 0;
      if (a.distanceKm === null) return 1;
      if (b.distanceKm === null) return -1;
      return a.distanceKm - b.distanceKm;
    });

    items = withDist.slice(skip, skip + limit);
  } else {
    const [count, paged] = await Promise.all([
      prisma.pharmacyProfile.count({ where }),
      prisma.pharmacyProfile.findMany({
        where,
        include: {
          medicines: true,
        },
        orderBy,
        skip,
        take: limit,
      }),
    ]);
    total = count;
    items = paged.map((pharmacy) => ({
      pharmacy,
      distanceKm: hasCoords
        ? calculateDistanceKm(query.lat, query.lng, pharmacy.latitude, pharmacy.longitude)
        : null,
    }));
  }

  const lowerSearch = search.toLowerCase();

  const pharmacies = items.map(({ pharmacy, distanceKm }) => {
    if (!search) {
      return formatPharmacyProfile(pharmacy, { distanceKm });
    }

    const matchingMedicines = pharmacy.medicines.filter(
      (m) =>
        m.availability !== 'outOfStock' &&
        (m.name.toLowerCase().includes(lowerSearch) ||
          (m.nameEn && m.nameEn.toLowerCase().includes(lowerSearch)) ||
          m.scientificName.toLowerCase().includes(lowerSearch))
    );

    return formatPharmacyProfile(pharmacy, { matchingMedicines, distanceKm });
  });

  return {
    pharmacies,
    pagination: buildPagination(page, limit, total),
  };
};

export const getPharmacyDetails = async (pharmacyId, query = {}) => {
  const pharmacy = await prisma.pharmacyProfile.findUnique({
    where: { id: pharmacyId },
    include: {
      medicines: {
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
      },
    },
  });

  if (!pharmacy) {
    throw ApiError.notFound('Pharmacy not found');
  }

  let filteredMedicines = pharmacy.medicines;

  if (query.category) {
    filteredMedicines = filteredMedicines.filter((m) => m.category === query.category);
  }

  if (query.medicineSearch) {
    const q = query.medicineSearch.trim().toLowerCase();
    filteredMedicines = filteredMedicines.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.nameEn && m.nameEn.toLowerCase().includes(q)) ||
        m.scientificName.toLowerCase().includes(q) ||
        m.strength.toLowerCase().includes(q)
    );
  }

  return {
    pharmacy: formatPharmacyProfile(pharmacy),
    medicines: filteredMedicines.map(formatMedicine),
  };
};

export const createReservation = async (userId, pharmacyId, payload) => {
  const [patient, pharmacy] = await Promise.all([
    getPatientByUserId(userId),
    prisma.pharmacyProfile.findUnique({ where: { id: pharmacyId } }),
  ]);

  if (!pharmacy) {
    throw ApiError.notFound('Pharmacy not found');
  }

  if (!pharmacy.isOpenNow) {
    throw ApiError.badRequest('Pharmacy is currently closed and not accepting reservations');
  }

  const medicine = await prisma.pharmacyMedicine.findUnique({
    where: { id: payload.medicineId },
  });

  if (!medicine || medicine.pharmacyId !== pharmacy.id) {
    throw ApiError.notFound('Medicine not found in this pharmacy');
  }

  if (medicine.availability === 'outOfStock') {
    throw ApiError.badRequest('This medicine is currently out of stock');
  }

  if (payload.fulfillment === 'delivery') {
    if (!pharmacy.hasDelivery) {
      throw ApiError.badRequest('This pharmacy does not offer delivery');
    }
    if (!payload.deliveryAddress || !payload.deliveryAddress.trim()) {
      throw ApiError.badRequest('deliveryAddress is required when fulfillment is delivery');
    }
  }

  const deliveryFeeEgp =
    payload.fulfillment === 'delivery' ? Number(pharmacy.deliveryFee ?? 0) : 0;

  const created = await prisma.pharmacyReservation.create({
    data: {
      pharmacyId: pharmacy.id,
      patientId: patient.id,
      medicineId: medicine.id,
      medicineName: medicine.name,
      strength: medicine.strength,
      quantity: payload.quantity,
      unitPriceEgp: medicine.priceEgp,
      deliveryFeeEgp,
      fulfillment: payload.fulfillment,
      status: 'pending',
      deliveryAddress:
        payload.fulfillment === 'delivery' ? payload.deliveryAddress.trim() : null,
      notes: payload.notes ?? null,
    },
    include: RESERVATION_INCLUDE,
  });

  void notifyUser({
    userId: pharmacy.userId,
    title: 'طلب حجز دواء جديد',
    body: `طلب جديد لحجز ${medicine.name} (الكمية: ${payload.quantity})`,
    type: 'pharmacyOrder',
    data: { orderId: created.id, pharmacyId: pharmacy.id, medicineId: medicine.id },
  });

  return formatReservation(created);
};

export const createPrescriptionOrder = async (userId, pharmacyId, payload, file) => {
  if (!file) {
    throw ApiError.badRequest('Prescription file is required under the "prescription" field');
  }

  const [patient, pharmacy] = await Promise.all([
    getPatientByUserId(userId),
    prisma.pharmacyProfile.findUnique({ where: { id: pharmacyId } }),
  ]);

  if (!pharmacy) {
    throw ApiError.notFound('Pharmacy not found');
  }

  if (!pharmacy.isOpenNow) {
    throw ApiError.badRequest('Pharmacy is currently closed and not accepting prescriptions');
  }

  if (payload.fulfillment === 'delivery') {
    if (!pharmacy.hasDelivery) {
      throw ApiError.badRequest('This pharmacy does not offer delivery');
    }
    if (!payload.deliveryAddress || !payload.deliveryAddress.trim()) {
      throw ApiError.badRequest('deliveryAddress is required when fulfillment is delivery');
    }
  }

  const ext = extractFileExtension(file.originalname, file.mimetype);
  const uploaded = await uploadFile(file.buffer, file.originalname, file.mimetype, 'prescriptions');

  const deliveryFeeEgp =
    payload.fulfillment === 'delivery' ? Number(pharmacy.deliveryFee ?? 0) : 0;

  try {
    const created = await prisma.pharmacyReservation.create({
      data: {
        pharmacyId: pharmacy.id,
        patientId: patient.id,
        medicineId: null,
        medicineName: 'طلب صرف روشتة طبية',
        strength: null,
        quantity: 1,
        unitPriceEgp: 0,
        deliveryFeeEgp,
        fulfillment: payload.fulfillment,
        status: 'pending',
        deliveryAddress:
          payload.fulfillment === 'delivery' ? payload.deliveryAddress.trim() : null,
        notes: payload.notes ?? null,
        prescriptionFileUrl: uploaded.url,
        prescriptionFileName: file.originalname,
        prescriptionStorageKey: uploaded.storageKey,
      },
      include: RESERVATION_INCLUDE,
    });

    void notifyUser({
      userId: pharmacy.userId,
      title: 'طلب صرف روشتة طبية جديد',
      body: 'أرسل مريض روشتة طبية جديدة للمراجعة والتسعير',
      type: 'pharmacyOrder',
      data: { orderId: created.id, pharmacyId: pharmacy.id },
    });

    return formatReservation(created);
  } catch (error) {
    try {
      await deleteFile(uploaded.storageKey, ext);
    } catch (cleanupErr) {
      console.error('[storageService] Failed to cleanup prescription file:', cleanupErr);
    }
    throw error;
  }
};
