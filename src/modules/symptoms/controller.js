import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as symptomsService from './service.js';

export const listSymptomLogs = asyncHandler(async (req, res) => {
  const result = await symptomsService.listSymptomLogs(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Symptom logs retrieved successfully',
    data: result,
  });
});

export const getSymptomCalendar = asyncHandler(async (req, res) => {
  const calendar = await symptomsService.getSymptomCalendar(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Symptom calendar retrieved successfully',
    data: calendar,
  });
});

export const getSymptomReport = asyncHandler(async (req, res) => {
  const report = await symptomsService.getSymptomReport(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Symptom report retrieved successfully',
    data: report,
  });
});

export const getSymptomLogById = asyncHandler(async (req, res) => {
  const log = await symptomsService.getSymptomLogById(req.user.id, req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Symptom log retrieved successfully',
    data: { log },
  });
});

export const createSymptomLog = asyncHandler(async (req, res) => {
  const log = await symptomsService.createSymptomLog(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Symptom log created successfully',
    data: { log },
  });
});

export const updateSymptomLog = asyncHandler(async (req, res) => {
  const log = await symptomsService.updateSymptomLog(req.user.id, req.params.id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Symptom log updated successfully',
    data: { log },
  });
});

export const deleteSymptomLog = asyncHandler(async (req, res) => {
  const result = await symptomsService.deleteSymptomLog(req.user.id, req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Symptom log deleted successfully',
    data: result,
  });
});

export const getPatientSymptomReport = asyncHandler(async (req, res) => {
  const result = await symptomsService.getPatientSymptomReportForCaregiver(
    req.user,
    req.params.patientId,
    req.query
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Patient symptom report retrieved successfully',
    data: result,
  });
});
