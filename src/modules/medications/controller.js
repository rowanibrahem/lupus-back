import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as medicationsService from './service.js';

export const createMedication = asyncHandler(async (req, res) => {
  const medication = await medicationsService.createMedicationForPatient(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Medication created successfully',
    data: { medication },
  });
});

export const listMedications = asyncHandler(async (req, res) => {
  const result = await medicationsService.listPatientMedications(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Medications retrieved successfully',
    data: result,
  });
});

export const getAdherence = asyncHandler(async (req, res) => {
  const adherence = await medicationsService.getPatientAdherence(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Medication adherence retrieved successfully',
    data: adherence,
  });
});

export const getMedicationById = asyncHandler(async (req, res) => {
  const result = await medicationsService.getMedicationDetails(
    req.user.id,
    req.params.id,
    req.query
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Medication details retrieved successfully',
    data: result,
  });
});

export const updateMedication = asyncHandler(async (req, res) => {
  const medication = await medicationsService.updateMedication(
    req.user.id,
    req.params.id,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Medication updated successfully',
    data: { medication },
  });
});

export const deleteMedication = asyncHandler(async (req, res) => {
  const result = await medicationsService.deleteMedication(req.user.id, req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Medication deleted successfully',
    data: result,
  });
});

export const checkDose = asyncHandler(async (req, res) => {
  const doseLog = await medicationsService.checkDose(req.user.id, req.params.id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Dose marked as taken',
    data: { doseLog },
  });
});

export const uncheckDose = asyncHandler(async (req, res) => {
  const date = req.query?.date ?? req.body?.date;
  const timeIndex = req.query?.timeIndex ?? req.body?.timeIndex;

  const result = await medicationsService.uncheckDose(req.user.id, req.params.id, {
    date,
    timeIndex,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Dose log removed successfully',
    data: result,
  });
});

export const getPatientMedications = asyncHandler(async (req, res) => {
  const result = await medicationsService.getPatientMedicationsForCaregiver(
    req.user,
    req.params.patientId,
    req.query
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Patient medications retrieved successfully',
    data: result,
  });
});

export const doctorCreateMedication = asyncHandler(async (req, res) => {
  const medication = await medicationsService.doctorCreateMedicationForPatient(
    req.user.id,
    req.params.patientId,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Medication prescribed successfully',
    data: { medication },
  });
});
