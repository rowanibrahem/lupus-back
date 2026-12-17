import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as pharmaciesService from './service.js';

// ============================================================================
// A) Pharmacy Portal Controllers
// ============================================================================

export const getPortalDashboard = asyncHandler(async (req, res) => {
  const dashboard = await pharmaciesService.getPortalDashboard(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Pharmacy portal dashboard retrieved successfully',
    data: dashboard,
  });
});

export const updatePortalStatus = asyncHandler(async (req, res) => {
  const pharmacy = await pharmaciesService.updatePortalStatus(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Pharmacy open status updated successfully',
    data: { pharmacy },
  });
});

export const updatePortalProfile = asyncHandler(async (req, res) => {
  const pharmacy = await pharmaciesService.updatePortalProfile(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Pharmacy profile updated successfully',
    data: { pharmacy },
  });
});

export const listPortalMedicines = asyncHandler(async (req, res) => {
  const result = await pharmaciesService.listPortalMedicines(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Pharmacy medicines retrieved successfully',
    data: result,
  });
});

export const createPortalMedicine = asyncHandler(async (req, res) => {
  const medicine = await pharmaciesService.createPortalMedicine(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Medicine added to pharmacy inventory successfully',
    data: { medicine },
  });
});

export const updatePortalMedicine = asyncHandler(async (req, res) => {
  const medicine = await pharmaciesService.updatePortalMedicine(
    req.user.id,
    req.params.medicineId,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Medicine updated successfully',
    data: { medicine },
  });
});

export const deletePortalMedicine = asyncHandler(async (req, res) => {
  const result = await pharmaciesService.deletePortalMedicine(
    req.user.id,
    req.params.medicineId
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Medicine deleted from inventory successfully',
    data: result,
  });
});

export const listPortalOrders = asyncHandler(async (req, res) => {
  const result = await pharmaciesService.listPortalOrders(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Pharmacy orders retrieved successfully',
    data: result,
  });
});

export const updatePortalOrder = asyncHandler(async (req, res) => {
  const order = await pharmaciesService.updatePortalOrder(
    req.user.id,
    req.params.orderId,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Order updated successfully',
    data: { order },
  });
});

// ============================================================================
// B) Patient Reservations Controllers
// ============================================================================

export const listMyReservations = asyncHandler(async (req, res) => {
  const result = await pharmaciesService.listMyReservations(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Your pharmacy reservations retrieved successfully',
    data: result,
  });
});

export const cancelMyReservation = asyncHandler(async (req, res) => {
  const reservation = await pharmaciesService.cancelMyReservation(
    req.user.id,
    req.params.orderId
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Reservation cancelled successfully',
    data: { reservation },
  });
});

// ============================================================================
// C) Pharmacy-Patient Chat Controllers
// ============================================================================

export const listPharmacyChats = asyncHandler(async (req, res) => {
  const result = await pharmaciesService.listPharmacyChats(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Pharmacy chats retrieved successfully',
    data: result,
  });
});

export const getPharmacyChatMessages = asyncHandler(async (req, res) => {
  const result = await pharmaciesService.getPharmacyChatMessages(
    req.user.id,
    req.params.peerUserId,
    req.query
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Pharmacy chat messages retrieved successfully',
    data: result,
  });
});

export const sendPharmacyMessage = asyncHandler(async (req, res) => {
  const message = await pharmaciesService.sendPharmacyMessage(
    req.user.id,
    req.params.peerUserId,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Message sent successfully',
    data: { message },
  });
});

// ============================================================================
// D) Pharmacies Directory, Details, Reservation & Prescription Controllers
// ============================================================================

export const listPharmacies = asyncHandler(async (req, res) => {
  const result = await pharmaciesService.listPharmacies(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Pharmacies directory retrieved successfully',
    data: result,
  });
});

export const getPharmacyDetails = asyncHandler(async (req, res) => {
  const result = await pharmaciesService.getPharmacyDetails(
    req.params.pharmacyId,
    req.query
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Pharmacy details retrieved successfully',
    data: result,
  });
});

export const createReservation = asyncHandler(async (req, res) => {
  const reservation = await pharmaciesService.createReservation(
    req.user.id,
    req.params.pharmacyId,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Medicine reservation created successfully',
    data: { reservation },
  });
});

export const createPrescriptionOrder = asyncHandler(async (req, res) => {
  const reservation = await pharmaciesService.createPrescriptionOrder(
    req.user.id,
    req.params.pharmacyId,
    req.body,
    req.file
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Prescription order submitted successfully',
    data: { reservation },
  });
});
