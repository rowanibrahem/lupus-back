import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as communitiesService from './service.js';

// ============================================================================
// A) Organization Portal Controllers
// ============================================================================

export const getPortalDashboard = asyncHandler(async (req, res) => {
  const dashboard = await communitiesService.getPortalDashboard(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Organization portal dashboard retrieved successfully',
    data: dashboard,
  });
});

export const updatePortalProfile = asyncHandler(async (req, res) => {
  const organization = await communitiesService.updatePortalProfile(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Organization profile updated successfully',
    data: { organization },
  });
});

export const createPortalFinancialCase = asyncHandler(async (req, res) => {
  const financialCase = await communitiesService.createPortalFinancialCase(req.user.id, req.body, req.files);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Financial support case created successfully',
    data: { financialCase },
  });
});

export const deletePortalFinancialCase = asyncHandler(async (req, res) => {
  const result = await communitiesService.deletePortalFinancialCase(
    req.user.id,
    req.params.caseId
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Financial support case deleted successfully',
    data: result,
  });
});

export const createPortalMedicalCase = asyncHandler(async (req, res) => {
  const medicalCase = await communitiesService.createPortalMedicalCase(req.user.id, req.body, req.files);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Medical need case created successfully',
    data: { medicalCase },
  });
});

export const deletePortalMedicalCase = asyncHandler(async (req, res) => {
  const result = await communitiesService.deletePortalMedicalCase(req.user.id, req.params.caseId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Medical need case deleted successfully',
    data: result,
  });
});

export const listPortalReceipts = asyncHandler(async (req, res) => {
  const result = await communitiesService.listPortalReceipts(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Organization donation receipts retrieved successfully',
    data: result,
  });
});

// ============================================================================
// B) Financial Cases, Donations, Medical Cases & Contributions Controllers
// ============================================================================

export const listFinancialCases = asyncHandler(async (req, res) => {
  const result = await communitiesService.listFinancialCases(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Financial support cases retrieved successfully',
    data: result,
  });
});

export const donateToFinancialCase = asyncHandler(async (req, res) => {
  const result = await communitiesService.donateToFinancialCase(
    req.user.id,
    req.params.caseId,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Donation completed successfully',
    data: result,
  });
});

export const listMyDonations = asyncHandler(async (req, res) => {
  const result = await communitiesService.listMyDonations(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Donation history retrieved successfully',
    data: result,
  });
});

export const listMedicalCases = asyncHandler(async (req, res) => {
  const result = await communitiesService.listMedicalCases(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Medical need cases retrieved successfully',
    data: result,
  });
});

export const createMedicalCase = asyncHandler(async (req, res) => {
  const medicalCase = await communitiesService.createMedicalCase(req.user.id, req.body, req.files);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Medical need case created successfully',
    data: { medicalCase },
  });
});

export const deleteMedicalCase = asyncHandler(async (req, res) => {
  const result = await communitiesService.deleteMedicalCase(req.user.id, req.params.caseId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Medical need case deleted successfully',
    data: result,
  });
});

export const listContributions = asyncHandler(async (req, res) => {
  const result = await communitiesService.listContributions(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Contributions retrieved successfully',
    data: result,
  });
});

export const createContribution = asyncHandler(async (req, res) => {
  const contribution = await communitiesService.createContribution(req.user.id, req.body, req.files);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Contribution created successfully',
    data: { contribution },
  });
});

export const toggleContributionStatus = asyncHandler(async (req, res) => {
  const contribution = await communitiesService.toggleContributionStatus(
    req.user.id,
    req.user.role,
    req.params.contributionId
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Contribution status updated successfully',
    data: { contribution },
  });
});

export const deleteContribution = asyncHandler(async (req, res) => {
  const result = await communitiesService.deleteContribution(
    req.user.id,
    req.params.contributionId
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Contribution deleted successfully',
    data: result,
  });
});

// ============================================================================
// C) Charity-Donor Chat Controllers
// ============================================================================

export const listCharityChats = asyncHandler(async (req, res) => {
  const result = await communitiesService.listCharityChats(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Charity chats retrieved successfully',
    data: result,
  });
});

export const getCharityChatMessages = asyncHandler(async (req, res) => {
  const result = await communitiesService.getCharityChatMessages(
    req.user.id,
    req.params.peerUserId,
    req.query
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Charity chat messages retrieved successfully',
    data: result,
  });
});

export const sendCharityMessage = asyncHandler(async (req, res) => {
  const message = await communitiesService.sendCharityMessage(
    req.user.id,
    req.params.peerUserId,
    { ...req.body, files: req.files }
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Message sent successfully',
    data: { message },
  });
});

// ============================================================================
// D) Communities / Organizations Directory Controllers
// ============================================================================

export const listCommunities = asyncHandler(async (req, res) => {
  const result = await communitiesService.listCommunities(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Organizations directory retrieved successfully',
    data: result,
  });
});

export const getCommunityDetails = asyncHandler(async (req, res) => {
  const result = await communitiesService.getCommunityDetails(req.params.organizationId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Organization details retrieved successfully',
    data: result,
  });
});
