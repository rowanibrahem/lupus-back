import { prisma } from '../../config/prisma.js';
import { ApiError } from '../../utils/apiError.js';
import { deleteFile, extractFileExtension, uploadFile } from '../../utils/storageService.js';
import {
  filterUpcomingReminders,
  formatMedicalTest,
  parseDateOnly,
} from './helpers.js';

const medicalTestInclude = {
  files: {
    orderBy: { uploadedAt: 'asc' },
  },
};

const getPatientProfileByUserId = async (userId) => {
  const patient = await prisma.patientProfile.findUnique({
    where: { userId },
    include: {
      user: { select: { name: true } },
    },
  });
  if (!patient) {
    throw ApiError.notFound('Patient profile not found');
  }
  return patient;
};

const getOwnedMedicalTest = async (testId, patientId) => {
  const test = await prisma.medicalTest.findUnique({
    where: { id: testId },
    include: medicalTestInclude,
  });

  if (!test) {
    throw ApiError.notFound('Medical test not found');
  }

  if (test.patientId !== patientId) {
    throw ApiError.forbidden('You do not have permission to access this medical test');
  }

  return test;
};

const cleanupStorageFiles = async (refs = []) => {
  if (!refs.length) return;
  const results = await Promise.allSettled(
    refs.map((ref) => deleteFile(ref.storageKey, ref.extension))
  );
  for (const res of results) {
    if (res.status === 'rejected') {
      console.error('[storageService] Failed to delete file during cleanup:', res.reason);
    }
  }
};

const uploadFilesBatch = async (files = [], folder = 'medical-tests') => {
  const fileRecords = [];
  const uploadedRefs = [];

  try {
    for (const file of files) {
      const ext = extractFileExtension(file.originalname, file.mimetype);
      const uploaded = await uploadFile(file.buffer, file.originalname, file.mimetype, folder);

      uploadedRefs.push({ storageKey: uploaded.storageKey, extension: ext });
      fileRecords.push({
        name: file.originalname,
        path: uploaded.url,
        storageKey: uploaded.storageKey,
        extension: ext,
        mimeType: file.mimetype,
        sizeBytes: file.size,
      });
    }
    return { fileRecords, uploadedRefs };
  } catch (error) {
    await cleanupStorageFiles(uploadedRefs);
    throw error;
  }
};

export const listPatientMedicalTests = async (userId, query = {}) => {
  const patient = await getPatientProfileByUserId(userId);
  const now = new Date();

  const records = await prisma.medicalTest.findMany({
    where: { patientId: patient.id },
    include: medicalTestInclude,
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
  });

  const allFormatted = records.map((t) => formatMedicalTest(t, now));
  const tests = query.type ? allFormatted.filter((t) => t.type === query.type) : allFormatted;
  const upcomingReminders = filterUpcomingReminders(allFormatted);

  return {
    tests,
    upcomingReminders,
  };
};

export const getMedicalTestById = async (userId, testId) => {
  const patient = await getPatientProfileByUserId(userId);
  const test = await getOwnedMedicalTest(testId, patient.id);
  return formatMedicalTest(test);
};

export const createOldMedicalTest = async (userId, payload, files = []) => {
  const patient = await getPatientProfileByUserId(userId);
  const { fileRecords, uploadedRefs } = await uploadFilesBatch(
    files,
    `medical-tests/${patient.id}`
  );

  try {
    const created = await prisma.medicalTest.create({
      data: {
        patientId: patient.id,
        type: 'oldTest',
        testName: payload.testName,
        doctorName: payload.doctorName ?? null,
        date: parseDateOnly(payload.date),
        notes: payload.notes ?? null,
        isCompleted: false,
        ...(fileRecords.length > 0
          ? {
              files: {
                create: fileRecords,
              },
            }
          : {}),
      },
      include: medicalTestInclude,
    });

    return formatMedicalTest(created);
  } catch (error) {
    await cleanupStorageFiles(uploadedRefs);
    throw error;
  }
};

export const createScheduledMedicalTest = async (userId, payload) => {
  const patient = await getPatientProfileByUserId(userId);

  const created = await prisma.medicalTest.create({
    data: {
      patientId: patient.id,
      type: 'scheduledTest',
      testName: payload.testName,
      date: parseDateOnly(payload.date),
      time: { hour: payload.time.hour, minute: payload.time.minute },
      recurrence: payload.recurrence ?? null,
      location: payload.location ?? null,
      reminderBefore: payload.reminderBefore ?? null,
      notes: payload.notes ?? null,
      isCompleted: false,
    },
    include: medicalTestInclude,
  });

  return formatMedicalTest(created);
};

export const updateMedicalTest = async (userId, testId, payload) => {
  const patient = await getPatientProfileByUserId(userId);
  await getOwnedMedicalTest(testId, patient.id);

  const updateData = {};
  if (payload.testName !== undefined) updateData.testName = payload.testName;
  if (payload.doctorName !== undefined) updateData.doctorName = payload.doctorName;
  if (payload.location !== undefined) updateData.location = payload.location;
  if (payload.recurrence !== undefined) updateData.recurrence = payload.recurrence;
  if (payload.reminderBefore !== undefined) updateData.reminderBefore = payload.reminderBefore;
  if (payload.notes !== undefined) updateData.notes = payload.notes;

  const updated = await prisma.medicalTest.update({
    where: { id: testId },
    data: updateData,
    include: medicalTestInclude,
  });

  return formatMedicalTest(updated);
};

export const rescheduleMedicalTest = async (userId, testId, payload) => {
  const patient = await getPatientProfileByUserId(userId);
  const existing = await getOwnedMedicalTest(testId, patient.id);

  if (existing.type !== 'scheduledTest') {
    throw ApiError.badRequest('Only scheduled tests can be rescheduled');
  }

  const updateData = {
    date: parseDateOnly(payload.date),
    time: { hour: payload.time.hour, minute: payload.time.minute },
    isCompleted: false,
  };

  if (payload.reminderBefore !== undefined) {
    updateData.reminderBefore = payload.reminderBefore;
  }

  const updated = await prisma.medicalTest.update({
    where: { id: testId },
    data: updateData,
    include: medicalTestInclude,
  });

  return formatMedicalTest(updated);
};

export const completeMedicalTest = async (userId, testId) => {
  const patient = await getPatientProfileByUserId(userId);
  const existing = await getOwnedMedicalTest(testId, patient.id);

  if (existing.type !== 'scheduledTest') {
    throw ApiError.badRequest('Only scheduled tests can be marked as completed');
  }

  const updated = await prisma.medicalTest.update({
    where: { id: testId },
    data: { isCompleted: true },
    include: medicalTestInclude,
  });

  return formatMedicalTest(updated);
};

export const addMedicalTestFiles = async (userId, testId, files = []) => {
  if (!files || files.length === 0) {
    throw ApiError.badRequest('At least one file is required in the "files" field');
  }

  const patient = await getPatientProfileByUserId(userId);
  const existing = await getOwnedMedicalTest(testId, patient.id);

  const { fileRecords, uploadedRefs } = await uploadFilesBatch(
    files,
    `medical-tests/${patient.id}`
  );

  try {
    const updated = await prisma.$transaction(async (tx) => {
      await tx.medicalTestFile.createMany({
        data: fileRecords.map((record) => ({
          ...record,
          medicalTestId: testId,
        })),
      });

      if (existing.type === 'scheduledTest' && !existing.isCompleted) {
        return tx.medicalTest.update({
          where: { id: testId },
          data: { isCompleted: true },
          include: medicalTestInclude,
        });
      }

      return tx.medicalTest.findUnique({
        where: { id: testId },
        include: medicalTestInclude,
      });
    });

    return formatMedicalTest(updated);
  } catch (error) {
    await cleanupStorageFiles(uploadedRefs);
    throw error;
  }
};

export const deleteMedicalTestFile = async (userId, testId, fileId) => {
  const patient = await getPatientProfileByUserId(userId);
  const existing = await getOwnedMedicalTest(testId, patient.id);

  const targetFile = existing.files.find((f) => f.id === fileId);
  if (!targetFile) {
    throw ApiError.notFound('Medical test file not found');
  }

  await prisma.medicalTestFile.delete({
    where: { id: fileId },
  });

  await cleanupStorageFiles([
    { storageKey: targetFile.storageKey, extension: targetFile.extension },
  ]);

  return {
    id: fileId,
    medicalTestId: testId,
  };
};

export const deleteMedicalTest = async (userId, testId) => {
  const patient = await getPatientProfileByUserId(userId);
  const existing = await getOwnedMedicalTest(testId, patient.id);

  await prisma.medicalTest.delete({
    where: { id: testId },
  });

  await cleanupStorageFiles(
    existing.files.map((f) => ({ storageKey: f.storageKey, extension: f.extension }))
  );

  return {
    id: testId,
    deletedFilesCount: existing.files.length,
  };
};

export const getPatientMedicalTestsForCaregiver = async (requesterUser, patientId, query = {}) => {
  if (requesterUser.role === 'FAMILY') {
    const familyProfile = await prisma.familyProfile.findUnique({
      where: { userId: requesterUser.id },
      select: { linkedPatientId: true },
    });

    if (!familyProfile || familyProfile.linkedPatientId !== patientId) {
      throw ApiError.forbidden(
        'You are only authorized to view medical tests for your linked patient'
      );
    }
  }

  const patient = await prisma.patientProfile.findUnique({
    where: { id: patientId },
    include: {
      user: { select: { name: true } },
    },
  });

  if (!patient) {
    throw ApiError.notFound('Patient not found');
  }

  const now = new Date();
  const records = await prisma.medicalTest.findMany({
    where: { patientId: patient.id },
    include: medicalTestInclude,
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
  });

  const allFormatted = records.map((t) => formatMedicalTest(t, now));
  const tests = query.type ? allFormatted.filter((t) => t.type === query.type) : allFormatted;
  const upcomingReminders = filterUpcomingReminders(allFormatted);

  return {
    patient: {
      id: patient.id,
      name: patient.user.name,
      lupusType: patient.lupusType,
    },
    tests,
    upcomingReminders,
  };
};
