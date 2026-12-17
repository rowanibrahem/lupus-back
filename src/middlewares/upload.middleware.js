import path from 'path';
import multer from 'multer';
import { ApiError } from '../utils/apiError.js';

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
export const MAX_FILES_PER_REQUEST = 5;

export const ALLOWED_FILE_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png', 'webp'];

const ALLOWED_EXTENSION_MIMES = {
  pdf: ['application/pdf'],
  jpg: ['image/jpeg'],
  jpeg: ['image/jpeg'],
  png: ['image/png'],
  webp: ['image/webp'],
};

const fileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase().replace(/^\./, '');
  const allowedMimes = ALLOWED_EXTENSION_MIMES[ext];

  if (!allowedMimes || !allowedMimes.includes(file.mimetype)) {
    return cb(
      ApiError.badRequest(
        `Invalid file "${file.originalname}". Allowed types are: ${ALLOWED_FILE_EXTENSIONS.join(', ')} (matching MIME type required)`
      )
    );
  }

  return cb(null, true);
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_FILES_PER_REQUEST,
  },
  fileFilter,
});

/**
 * Middleware that accepts up to 5 files in the `files` field (pdf, jpg, jpeg, png, webp; max 5MB each).
 * Converts all Multer errors into clean 400 ApiError responses.
 */
export const uploadMedicalTestFiles = (req, res, next) => {
  upload.array('files', MAX_FILES_PER_REQUEST)(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(ApiError.badRequest('File size exceeds the maximum allowed limit of 5MB per file'));
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        return next(ApiError.badRequest(`You can upload at most ${MAX_FILES_PER_REQUEST} files per request`));
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(
          ApiError.badRequest(
            `Unexpected file field or too many files. Upload up to ${MAX_FILES_PER_REQUEST} files under the "files" field`
          )
        );
      }
      return next(ApiError.badRequest(err.message));
    }

    return next(err);
  });
};

const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];

const communityFileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase().replace(/^\./, '');
  const allowedMimes = ALLOWED_EXTENSION_MIMES[ext];
  const allowedExts = file.fieldname === 'image' ? IMAGE_EXTENSIONS : ALLOWED_FILE_EXTENSIONS;

  if (!allowedMimes || !allowedExts.includes(ext) || !allowedMimes.includes(file.mimetype)) {
    return cb(
      ApiError.badRequest('Invalid file type', [
        {
          path: file.fieldname,
          message: `"${file.originalname}" is not allowed. ${file.fieldname} accepts: ${allowedExts.join(', ')} (matching MIME type required)`,
        },
      ])
    );
  }
  return cb(null, true);
};

const communityUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES, files: 2 },
  fileFilter: communityFileFilter,
});

/**
 * Normalizes multipart text fields: drops empty strings / "null" / "undefined" so optional
 * Zod fields behave the same as with JSON bodies.
 */
const normalizeMultipartBody = (req) => {
  if (!req.is('multipart/form-data') || !req.body) return;
  for (const [key, value] of Object.entries(req.body)) {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed === '' || trimmed === 'null' || trimmed === 'undefined') {
        delete req.body[key];
      }
    }
  }
};

/**
 * Optional multipart upload for Communities. Accepts `image` (jpg/png/webp) and/or
 * `attachment` (pdf/jpg/png/webp) fields, max 5MB each. JSON requests pass through untouched.
 * Populates req.files = { image?: [file], attachment?: [file] }.
 */
export const uploadCommunityFiles = (fields = ['image']) => (req, res, next) => {
  const handler = communityUpload.fields(fields.map((name) => ({ name, maxCount: 1 })));
  handler(req, res, (err) => {
    if (!err) {
      normalizeMultipartBody(req);
      return next();
    }

    if (err instanceof multer.MulterError) {
      const fieldPath = err.field || 'file';
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(
          ApiError.badRequest('File too large', [
            { path: fieldPath, message: 'File size exceeds the maximum allowed limit of 5MB' },
          ])
        );
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') {
        return next(
          ApiError.badRequest('Unexpected file field', [
            {
              path: fieldPath,
              message: `Unexpected file field. Allowed fields: ${fields.join(', ')} (1 file each)`,
            },
          ])
        );
      }
      return next(ApiError.badRequest(err.message));
    }

    return next(err);
  });
};

/**
 * Middleware that accepts a single file in the `prescription` field (pdf, jpg, jpeg, png, webp; max 5MB).
 * Converts all Multer errors into clean 400 ApiError responses.
 */
export const uploadPrescriptionFile = (req, res, next) => {
  upload.single('prescription')(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(ApiError.badRequest('Prescription file size exceeds the maximum allowed limit of 5MB'));
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        return next(ApiError.badRequest('You can upload only 1 prescription file per request'));
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(
          ApiError.badRequest(
            'Unexpected file field or too many files. Upload 1 file under the "prescription" field'
          )
        );
      }
      return next(ApiError.badRequest(err.message));
    }

    return next(err);
  });
};
