import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as labsService from './service.js';

// ============================================================================
// A) Admin Dashboard Controllers
// ============================================================================

export const createLab = asyncHandler(async (req, res) => {
  const lab = await labsService.createLab(req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Lab created successfully',
    data: { lab },
  });
});

export const updateLab = asyncHandler(async (req, res) => {
  const lab = await labsService.updateLab(req.params.labId, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Lab updated successfully',
    data: { lab },
  });
});

export const deleteLab = asyncHandler(async (req, res) => {
  const result = await labsService.deleteLab(req.params.labId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Lab deleted successfully',
    data: result,
  });
});

export const createLabTest = asyncHandler(async (req, res) => {
  const test = await labsService.createLabTest(req.params.labId, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Lab test offer created successfully',
    data: { test },
  });
});

export const bulkCreateLabTests = asyncHandler(async (req, res) => {
  const result = await labsService.bulkCreateLabTests(req.params.labId, req.body.tests);
  return sendSuccess(res, {
    statusCode: 201,
    message: `${result.insertedCount} lab test offers created successfully`,
    data: result,
  });
});

export const updateLabTest = asyncHandler(async (req, res) => {
  const test = await labsService.updateLabTest(req.params.labId, req.params.testId, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Lab test offer updated successfully',
    data: { test },
  });
});

export const deleteLabTest = asyncHandler(async (req, res) => {
  const result = await labsService.deleteLabTest(req.params.labId, req.params.testId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Lab test offer deleted successfully',
    data: result,
  });
});

export const adminListBookings = asyncHandler(async (req, res) => {
  const result = await labsService.adminListBookings(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Lab bookings retrieved successfully',
    data: result,
  });
});

export const adminUpdateBookingStatus = asyncHandler(async (req, res) => {
  const booking = await labsService.adminUpdateBookingStatus(
    req.params.bookingId,
    req.body.status
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Lab booking status updated successfully',
    data: { booking },
  });
});

// ============================================================================
// B) Patient & Directory Controllers
// ============================================================================

export const listPatientBookings = asyncHandler(async (req, res) => {
  const result = await labsService.listPatientBookings(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Patient lab bookings retrieved successfully',
    data: result,
  });
});

export const cancelPatientBooking = asyncHandler(async (req, res) => {
  const booking = await labsService.cancelPatientBooking(req.user.id, req.params.bookingId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Lab booking cancelled successfully',
    data: { booking },
  });
});

export const listLabs = asyncHandler(async (req, res) => {
  const result = await labsService.listLabs(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Labs retrieved successfully',
    data: result,
  });
});

export const getLabDetails = asyncHandler(async (req, res) => {
  const result = await labsService.getLabDetails(req.params.labId, req.query, req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Lab details retrieved successfully',
    data: result,
  });
});

export const createLabBooking = asyncHandler(async (req, res) => {
  const booking = await labsService.createLabBooking(req.user.id, req.params.labId, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Lab booking created successfully',
    data: { booking },
  });
});

export const createLabReview = asyncHandler(async (req, res) => {
  const review = await labsService.createLabReview(req.user.id, req.params.labId, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Lab review submitted successfully',
    data: { review },
  });
});

export const toggleLabReviewHelpful = asyncHandler(async (req, res) => {
  const result = await labsService.toggleLabReviewHelpful(
    req.user.id,
    req.params.labId,
    req.params.reviewId
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Lab review helpful vote toggled successfully',
    data: result,
  });
});
