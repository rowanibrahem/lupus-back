import dotenv from 'dotenv';

// Load .env.local first (written by `neon deploy` / `neon env pull`), then .env for app secrets
dotenv.config({ path: '.env.local' });
dotenv.config();

const requiredEnvVars = ['DATABASE_URL', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];

for (const key of requiredEnvVars) {
  if (!process.env[key]) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(`Missing required environment variable: ${key}`);
    }
    console.warn(`[env] Warning: Missing environment variable ${key}`);
  }
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || '',
  databaseUrlUnpooled: process.env.DATABASE_URL_UNPOOLED || '',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'dev_access_secret_change_me',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_change_me',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID || '',
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL || '',
    privateKey: process.env.FIREBASE_PRIVATE_KEY || '',
  },
  neon: {
    branch: process.env.NEON_BRANCH || '',
    branchId: process.env.NEON_BRANCH_ID || '',
    authBaseUrl: process.env.NEON_AUTH_BASE_URL || '',
    authJwksUrl: process.env.NEON_AUTH_JWKS_URL || '',
    functionHostSuffix: process.env.NEON_FUNCTION_HOST_SUFFIX || '',
    realtimeUrl: process.env.NEON_REALTIME_URL || '',
    realtimeSecret: process.env.NEON_REALTIME_SECRET || '',
    storage: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
      endpointUrl: process.env.AWS_ENDPOINT_URL_S3 || '',
      region: process.env.AWS_REGION || '',
    },
  },
};
