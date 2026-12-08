import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as diaryService from './service.js';

export const listDiaryEntries = asyncHandler(async (req, res) => {
  const result = await diaryService.listDiaryEntries(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Diary entries retrieved successfully',
    data: result,
  });
});

export const getDiaryStats = asyncHandler(async (req, res) => {
  const stats = await diaryService.getDiaryStats(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Diary statistics retrieved successfully',
    data: stats,
  });
});

export const getDiaryEntryById = asyncHandler(async (req, res) => {
  const entry = await diaryService.getDiaryEntryById(req.user.id, req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Diary entry retrieved successfully',
    data: { entry },
  });
});

export const createDiaryEntry = asyncHandler(async (req, res) => {
  const entry = await diaryService.createDiaryEntry(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Diary entry created successfully',
    data: { entry },
  });
});

export const updateDiaryEntry = asyncHandler(async (req, res) => {
  const entry = await diaryService.updateDiaryEntry(req.user.id, req.params.id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Diary entry updated successfully',
    data: { entry },
  });
});

export const toggleDiaryEntryFavorite = asyncHandler(async (req, res) => {
  const entry = await diaryService.toggleDiaryEntryFavorite(req.user.id, req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Diary entry favorite status updated successfully',
    data: { entry },
  });
});

export const deleteDiaryEntry = asyncHandler(async (req, res) => {
  const result = await diaryService.deleteDiaryEntry(req.user.id, req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Diary entry deleted successfully',
    data: result,
  });
});
