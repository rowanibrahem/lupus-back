import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as medicalTestsService from './service.js';

export const listMedicalTests = asyncHandler(async (req, res) => {
  const result = await medicalTestsService.listPatientMedicalTests(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Medical tests retrieved successfully',
    data: result,
  });
});

export const getMedicalTestById = asyncHandler(async (req, res) => {
  const test = await medicalTestsService.getMedicalTestById(req.user.id, req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Medical test retrieved successfully',
    data: { test },
  });
});

export const createOldTest = asyncHandler(async (req, res) => {
  const test = await medicalTestsService.createOldMedicalTest(
    req.user.id,
    req.body,
    req.files || []
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Old medical test created successfully',
    data: { test },
  });
});

export const createScheduledTest = asyncHandler(async (req, res) => {
  const test = await medicalTestsService.createScheduledMedicalTest(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Scheduled medical test created successfully',
    data: { test },
  });
});

export const updateMedicalTest = asyncHandler(async (req, res) => {
  const test = await medicalTestsService.updateMedicalTest(req.user.id, req.params.id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Medical test updated successfully',
    data: { test },
  });
});

export const rescheduleMedicalTest = asyncHandler(async (req, res) => {
  const test = await medicalTestsService.rescheduleMedicalTest(
    req.user.id,
    req.params.id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Medical test rescheduled successfully',
    data: { test },
  });
});

export const completeMedicalTest = asyncHandler(async (req, res) => {
  const test = await medicalTestsService.completeMedicalTest(req.user.id, req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Medical test marked as completed',
    data: { test },
  });
});

export const addMedicalTestFiles = asyncHandler(async (req, res) => {
  const test = await medicalTestsService.addMedicalTestFiles(
    req.user.id,
    req.params.id,
    req.files || []
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Files uploaded successfully',
    data: { test },
  });
});

export const deleteMedicalTestFile = asyncHandler(async (req, res) => {
  const result = await medicalTestsService.deleteMedicalTestFile(
    req.user.id,
    req.params.id,
    req.params.fileId
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Medical test file deleted successfully',
    data: result,
  });
});

export const deleteMedicalTest = asyncHandler(async (req, res) => {
  const result = await medicalTestsService.deleteMedicalTest(req.user.id, req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Medical test deleted successfully',
    data: result,
  });
});

export const getPatientMedicalTests = asyncHandler(async (req, res) => {
  const result = await medicalTestsService.getPatientMedicalTestsForCaregiver(
    req.user,
    req.params.patientId,
    req.query
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Patient medical tests retrieved successfully',
    data: result,
  });
});
