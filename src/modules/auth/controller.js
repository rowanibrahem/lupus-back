import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as authService from './service.js';

const createRegisterHandler = (role) =>
  asyncHandler(async (req, res) => {
    const result = await authService.registerUserWithRole(role, req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: `${role} registered successfully`,
      data: result,
    });
  });

export const registerPatient = createRegisterHandler('PATIENT');
export const registerDoctor = createRegisterHandler('DOCTOR');
export const registerPharmacy = createRegisterHandler('PHARMACY');
export const registerFamily = createRegisterHandler('FAMILY');
export const registerOrganization = createRegisterHandler('ORGANIZATION');

export const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Logged in successfully',
    data: result,
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const result = await authService.refreshAuthTokens(req.body.refreshToken);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Tokens refreshed successfully',
    data: result,
  });
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logoutUser(req.body.refreshToken);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Logged out successfully',
  });
});

export const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUserProfile(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'User profile retrieved successfully',
    data: { user },
  });
});

export const updateMe = asyncHandler(async (req, res) => {
  const user = await authService.updateCurrentUserProfile(
    req.user.id,
    req.user.role,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Profile updated successfully',
    data: { user },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  await authService.changeUserPassword(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Password changed successfully. Please sign in again with your new password.',
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const devData = await authService.forgotPassword(req.body.email);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'If an account with that email exists, a password reset code has been sent.',
    data: devData,
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Password has been reset successfully. You can now sign in with your new password.',
  });
});

export const linkPatient = asyncHandler(async (req, res) => {
  const user = await authService.linkFamilyToPatient(req.user.id, req.body.linkingCode);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Successfully linked to patient',
    data: { user },
  });
});
