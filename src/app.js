import path from 'path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { swaggerSpec } from './config/swagger.js';
import { sendSuccess } from './utils/apiResponse.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';
import authRoutes from './modules/auth/routes.js';
import medicationsRoutes from './modules/medications/routes.js';
import medicalTestsRoutes from './modules/medical-tests/routes.js';
import diaryRoutes from './modules/diary/routes.js';
import symptomsRoutes from './modules/symptoms/routes.js';
import doctorsRoutes from './modules/doctors/routes.js';
import friendsRoutes from './modules/friends/routes.js';
import supportRoutes from './modules/support/routes.js';
import communitiesRoutes from './modules/communities/routes.js';
import pharmaciesRoutes from './modules/pharmacies/routes.js';
import familyRoutes from './modules/family/routes.js';
import labsRoutes from './modules/labs/routes.js';
import careStoreRoutes from './modules/care-store/routes.js';
import notificationsRoutes from './modules/notifications/routes.js';

const app = express();

// Trust reverse proxy (required behind Render/Nginx for accurate protocol & client IP)
app.set('trust proxy', 1);

// Security & utility middlewares
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((o) => o.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Static serving for local file uploads (development fallback when Cloudinary is unset)
app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

if (env.nodeEnv !== 'test') {
  app.use(morgan(env.nodeEnv === 'development' ? 'dev' : 'combined'));
}

// Health check
app.get('/health', (_req, res) => {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Lupus Care API is healthy',
    data: {
      uptime: process.uptime(),
      environment: env.nodeEnv,
      timestamp: new Date().toISOString(),
    },
  });
});

// Swagger Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, { explorer: true }));

// API v1 Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/medications', medicationsRoutes);
app.use('/api/v1/medical-tests', medicalTestsRoutes);
app.use('/api/v1/diary', diaryRoutes);
app.use('/api/v1/symptoms', symptomsRoutes);
app.use('/api/v1/doctors', doctorsRoutes);
app.use('/api/v1/friends', friendsRoutes);
app.use('/api/v1/support', supportRoutes);
app.use('/api/v1/communities', communitiesRoutes);
app.use('/api/v1/pharmacies', pharmaciesRoutes);
app.use('/api/v1/family', familyRoutes);
app.use('/api/v1/labs', labsRoutes);
app.use('/api/v1/care-store', careStoreRoutes);
app.use('/api/v1/notifications', notificationsRoutes);

// 404 & Unified Error Handling
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
