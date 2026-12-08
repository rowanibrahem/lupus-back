import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';

const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');

const MIME_TO_EXT = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

let cloudinaryConfigured = false;

const isCloudinaryConfigured = () =>
  Boolean(env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret);

const ensureCloudinaryConfig = () => {
  if (!cloudinaryConfigured && isCloudinaryConfigured()) {
    cloudinary.config({
      cloud_name: env.cloudinary.cloudName,
      api_key: env.cloudinary.apiKey,
      api_secret: env.cloudinary.apiSecret,
    });
    cloudinaryConfigured = true;
  }
};

const sanitizeFolder = (folder = 'general') => {
  const cleaned = String(folder)
    .replace(/\\/g, '/')
    .split('/')
    .filter((segment) => segment && segment !== '.' && segment !== '..')
    .map((segment) => segment.replace(/[^a-zA-Z0-9_-]/g, '_'))
    .join('/');
  return cleaned || 'general';
};

export const extractFileExtension = (originalName = '', mimeType = '') => {
  const ext = path.extname(originalName).toLowerCase().replace(/^\./, '');
  if (ext) return ext;
  return MIME_TO_EXT[mimeType] || 'bin';
};

/**
 * Uploads a file buffer to Cloudinary (if configured) or to local ./uploads/<folder>/ directory.
 * @returns {Promise<{ url: string, storageKey: string }>}
 */
export const uploadFile = async (fileBuffer, originalName, mimeType, folder = 'general') => {
  const safeFolder = sanitizeFolder(folder);
  const ext = extractFileExtension(originalName, mimeType);

  if (isCloudinaryConfigured()) {
    ensureCloudinaryConfig();

    const result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: `lupus-care/${safeFolder}`,
          resource_type: 'auto',
          use_filename: false,
          unique_filename: true,
        },
        (error, uploadResult) => {
          if (error) return reject(error);
          return resolve(uploadResult);
        }
      );

      uploadStream.end(fileBuffer);
    });

    return {
      url: result.secure_url,
      storageKey: result.public_id,
    };
  }

  // Local disk fallback for development/testing
  const uniqueName = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const targetDir = path.join(UPLOADS_ROOT, safeFolder);
  await fs.mkdir(targetDir, { recursive: true });

  const fullPath = path.join(targetDir, uniqueName);
  await fs.writeFile(fullPath, fileBuffer);

  const relativePath = `${safeFolder}/${uniqueName}`;
  return {
    url: `/uploads/${relativePath}`,
    storageKey: `local:${relativePath}`,
  };
};

/**
 * Permanently deletes a stored file from Cloudinary or local disk.
 * Safe against already-deleted files so orphan cleanup never crashes callers.
 */
export const deleteFile = async (storageKey, extension = '') => {
  if (!storageKey) return { deleted: false };

  if (storageKey.startsWith('local:')) {
    const relativePath = storageKey.slice('local:'.length);
    const fullPath = path.resolve(UPLOADS_ROOT, relativePath);

    // Prevent path traversal outside uploads root
    if (!fullPath.startsWith(UPLOADS_ROOT + path.sep)) {
      return { deleted: false };
    }

    try {
      await fs.unlink(fullPath);
      return { deleted: true };
    } catch (error) {
      if (error.code === 'ENOENT') {
        return { deleted: false };
      }
      throw error;
    }
  }

  if (!isCloudinaryConfigured()) {
    return { deleted: false };
  }

  ensureCloudinaryConfig();

  const normalizedExt = String(extension || '')
    .toLowerCase()
    .replace(/^\./, '');
  const primaryResourceType = normalizedExt === 'pdf' ? 'raw' : 'image';

  const result = await cloudinary.uploader.destroy(storageKey, {
    resource_type: primaryResourceType,
  });

  // Cloudinary `resource_type: "auto"` may store PDFs as `image` on some accounts
  if (normalizedExt === 'pdf' && result?.result === 'not found') {
    await cloudinary.uploader.destroy(storageKey, { resource_type: 'image' });
  }

  return { deleted: true };
};
