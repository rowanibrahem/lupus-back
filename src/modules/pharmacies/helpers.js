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
 * Calculates Haversine distance in kilometers rounded to 1 decimal place.
 */
export const calculateDistanceKm = (lat1, lng1, lat2, lng2) => {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number' ||
    Number.isNaN(lat1) ||
    Number.isNaN(lng1) ||
    Number.isNaN(lat2) ||
    Number.isNaN(lng2)
  ) {
    return null;
  }

  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
};

/**
 * Serializes a PharmacyMedicine record with computed `isAvailable`.
 */
export const formatMedicine = (med) => ({
  id: med.id,
  pharmacyId: med.pharmacyId,
  name: med.name,
  nameEn: med.nameEn ?? null,
  scientificName: med.scientificName,
  strength: med.strength,
  priceEgp: Number(med.priceEgp ?? 0),
  availability: med.availability,
  isAvailable: med.availability !== 'outOfStock',
  category: med.category,
  requiresPrescription: Boolean(med.requiresPrescription),
  alternative: med.alternative ?? null,
  createdAt: toIso(med.createdAt),
  updatedAt: toIso(med.updatedAt),
});

/**
 * Serializes a PharmacyProfile with userId, availableMedsCount, hasLupusCoreMedsAvailable, and distanceKm.
 */
export const formatPharmacyProfile = (
  pharmacy,
  { matchingMedicines, distanceKm = null } = {}
) => {
  const meds = Array.isArray(pharmacy.medicines) ? pharmacy.medicines : [];
  const availableMeds = meds.filter((m) => m.availability !== 'outOfStock');
  const availableMedsCount =
    typeof pharmacy._availableMedsCount === 'number'
      ? pharmacy._availableMedsCount
      : availableMeds.length;

  const hasLupusCoreMedsAvailable =
    typeof pharmacy._hasLupusCoreMedsAvailable === 'boolean'
      ? pharmacy._hasLupusCoreMedsAvailable
      : availableMeds.some(
          (m) => m.category === 'lupusCore' || m.category === 'immunosuppressant'
        );

  const result = {
    id: pharmacy.id,
    userId: pharmacy.userId,
    pharmacyName: pharmacy.pharmacyName,
    pharmacistName: pharmacy.pharmacistName ?? null,
    area: pharmacy.area ?? null,
    contactNumber: pharmacy.contactNumber,
    address: pharmacy.address,
    workingHours: pharmacy.workingHours ?? null,
    isOpenNow: Boolean(pharmacy.isOpenNow),
    is24Hours: Boolean(pharmacy.is24Hours),
    hasDelivery: Boolean(pharmacy.hasDelivery),
    deliveryFee: Number(pharmacy.deliveryFee ?? 0),
    deliveryEta: pharmacy.deliveryEta ?? '30 - 45 دقيقة',
    isLupusPartner: Boolean(pharmacy.isLupusPartner),
    lupusDiscountPercent: Number(pharmacy.lupusDiscountPercent ?? 0),
    rating: Number(pharmacy.rating ?? 4.8),
    reviewsCount: Number(pharmacy.reviewsCount ?? 0),
    latitude: pharmacy.latitude ?? null,
    longitude: pharmacy.longitude ?? null,
    distanceKm,
    availableMedsCount,
    hasLupusCoreMedsAvailable,
    createdAt: toIso(pharmacy.createdAt),
    updatedAt: toIso(pharmacy.updatedAt),
  };

  if (Array.isArray(matchingMedicines)) {
    result.matchingMedicines = matchingMedicines.map(formatMedicine);
  }

  return result;
};

/**
 * Serializes a PharmacyReservation (explicitly omits prescriptionStorageKey).
 */
export const formatReservation = (reservation) => {
  const unitPriceEgp = Number(reservation.unitPriceEgp ?? 0);
  const deliveryFeeEgp = Number(reservation.deliveryFeeEgp ?? 0);
  const quantity = Number(reservation.quantity ?? 1);
  const totalPriceEgp = Number(
    (
      unitPriceEgp * quantity +
      (reservation.fulfillment === 'delivery' ? deliveryFeeEgp : 0)
    ).toFixed(2)
  );

  const result = {
    id: reservation.id,
    pharmacyId: reservation.pharmacyId,
    patientId: reservation.patientId,
    medicineId: reservation.medicineId ?? null,
    medicineName: reservation.medicineName,
    strength: reservation.strength ?? null,
    quantity,
    unitPriceEgp,
    deliveryFeeEgp,
    totalPriceEgp,
    fulfillment: reservation.fulfillment,
    status: reservation.status,
    deliveryAddress: reservation.deliveryAddress ?? null,
    notes: reservation.notes ?? null,
    isPrescriptionOrder: Boolean(
      reservation.prescriptionFileUrl || reservation.prescriptionFileName
    ),
    prescriptionFileUrl: reservation.prescriptionFileUrl ?? null,
    prescriptionFileName: reservation.prescriptionFileName ?? null,
    pharmacistReply: reservation.pharmacistReply ?? null,
    suggestedAlternative: reservation.suggestedAlternative ?? null,
    createdAt: toIso(reservation.createdAt),
    updatedAt: toIso(reservation.updatedAt),
  };

  if (reservation.pharmacy) {
    result.pharmacy = {
      id: reservation.pharmacy.id,
      userId: reservation.pharmacy.userId,
      pharmacyName: reservation.pharmacy.pharmacyName,
      address: reservation.pharmacy.address,
      contactNumber: reservation.pharmacy.contactNumber,
    };
  }

  if (reservation.patient) {
    result.patient = {
      id: reservation.patient.id,
      userId: reservation.patient.userId,
      name: reservation.patient.user?.name ?? null,
      phone: reservation.patient.user?.phone ?? null,
    };
  }

  return result;
};

/**
 * Serializes a chat peer user for Pharmacy-Patient Chat.
 */
export const formatPharmacyChatPeer = (user) => ({
  userId: user.id,
  name: user.name,
  role: user.role,
  pharmacyName: user.pharmacyProfile?.pharmacyName ?? null,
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
  };
};

export const formatAttachedMedicine = (med) => {
  if (!med) return null;
  return {
    id: med.id,
    name: med.name,
    priceEgp: Number(med.priceEgp ?? 0),
    strength: med.strength,
  };
};

export const formatPharmacyChatMessage = (message, viewerUserId, pharmacyUserId) => ({
  id: message.id,
  threadId: message.threadId,
  senderId: message.senderId,
  text: message.text,
  attachedMedicine: formatAttachedMedicine(message.attachedMedicine),
  isFromPharmacy: message.senderId === pharmacyUserId,
  isMe: message.senderId === viewerUserId,
  createdAt: toIso(message.createdAt),
});
