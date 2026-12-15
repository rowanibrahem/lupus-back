import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as doctorsService from './service.js';

// ============================================================================
// A) Doctor Portal Controllers
// ============================================================================

export const getPortalDashboard = asyncHandler(async (req, res) => {
  const dashboard = await doctorsService.getPortalDashboard(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Doctor portal dashboard retrieved successfully',
    data: dashboard,
  });
});

export const updatePortalAvailability = asyncHandler(async (req, res) => {
  const result = await doctorsService.updatePortalAvailability(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Doctor availability updated successfully',
    data: result,
  });
});

export const updatePortalPricingSchedule = asyncHandler(async (req, res) => {
  const result = await doctorsService.updatePortalPricingSchedule(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Doctor pricing and schedule updated successfully',
    data: result,
  });
});

export const listPortalBookings = asyncHandler(async (req, res) => {
  const result = await doctorsService.listPortalBookings(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Doctor bookings retrieved successfully',
    data: result,
  });
});

export const updatePortalBookingStatus = asyncHandler(async (req, res) => {
  const booking = await doctorsService.updatePortalBookingStatus(
    req.user.id,
    req.params.bookingId,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Booking status updated successfully',
    data: { booking },
  });
});

export const listPortalInquiries = asyncHandler(async (req, res) => {
  const result = await doctorsService.listPortalInquiries(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Doctor inquiries retrieved successfully',
    data: result,
  });
});

export const replyPortalInquiry = asyncHandler(async (req, res) => {
  const inquiry = await doctorsService.replyPortalInquiry(
    req.user.id,
    req.params.inquiryId,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Inquiry reply sent successfully',
    data: { inquiry },
  });
});

export const listPortalReviews = asyncHandler(async (req, res) => {
  const result = await doctorsService.listPortalReviews(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Doctor reviews retrieved successfully',
    data: result,
  });
});

export const getPortalPatientProfile = asyncHandler(async (req, res) => {
  const profile = await doctorsService.getPortalPatientProfile(req.params.patientId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Patient medical profile retrieved successfully',
    data: profile,
  });
});

// ============================================================================
// B) Patient Self Bookings & Inquiries Controllers
// ============================================================================

export const listPatientBookings = asyncHandler(async (req, res) => {
  const result = await doctorsService.listPatientBookings(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Patient bookings retrieved successfully',
    data: result,
  });
});

export const cancelPatientBooking = asyncHandler(async (req, res) => {
  const booking = await doctorsService.cancelPatientBooking(req.user.id, req.params.bookingId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Booking cancelled successfully',
    data: { booking },
  });
});

export const listPatientInquiries = asyncHandler(async (req, res) => {
  const result = await doctorsService.listPatientInquiries(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Patient inquiries retrieved successfully',
    data: result,
  });
});

// ============================================================================
// C) Directory & Interaction Controllers
// ============================================================================

export const listDoctors = asyncHandler(async (req, res) => {
  const result = await doctorsService.listDoctors(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Doctors retrieved successfully',
    data: result,
  });
});

export const getDoctorDetails = asyncHandler(async (req, res) => {
  const result = await doctorsService.getDoctorDetails(req.params.doctorId, req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Doctor details retrieved successfully',
    data: result,
  });
});

export const createBooking = asyncHandler(async (req, res) => {
  const booking = await doctorsService.createBooking(req.user.id, req.params.doctorId, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Booking created successfully',
    data: { booking },
  });
});

export const createReview = asyncHandler(async (req, res) => {
  const review = await doctorsService.createReview(req.user.id, req.params.doctorId, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Review submitted successfully',
    data: { review },
  });
});

export const toggleReviewHelpful = asyncHandler(async (req, res) => {
  const result = await doctorsService.toggleReviewHelpful(
    req.user.id,
    req.params.doctorId,
    req.params.reviewId
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Review helpful vote updated successfully',
    data: result,
  });
});

export const createInquiry = asyncHandler(async (req, res) => {
  const inquiry = await doctorsService.createInquiry(req.user.id, req.params.doctorId, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Inquiry sent successfully',
    data: { inquiry },
  });
});

// ============================================================================
// D) Doctor-Patient Chat Controllers
// ============================================================================

export const listDoctorChats = asyncHandler(async (req, res) => {
  const result = await doctorsService.listDoctorChats(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Doctor chats retrieved successfully',
    data: result,
  });
});

export const getDoctorChatMessages = asyncHandler(async (req, res) => {
  const result = await doctorsService.getDoctorChatMessages(
    req.user.id,
    req.params.peerUserId,
    req.query
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Chat messages retrieved successfully',
    data: result,
  });
});

export const sendDoctorChatMessage = asyncHandler(async (req, res) => {
  const message = await doctorsService.sendDoctorMessage(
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
