import swaggerJsdoc from 'swagger-jsdoc';
import { env } from './env.js';

const options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Lupus Care REST API',
      version: '1.0.0',
      description:
        'Backend REST API for Lupus Care (SLE Patient Care, Doctors, Pharmacies, Family & Organizations) — Auth & Profiles, Medications & Adherence, Medical Tests, Private Patient Diary, Symptom Tracker & Doctor Reports, Doctors Directory & Doctor Portal, Sohba Friends & Real-Time Chat, and Psychological Support Community & Group Chat.',
    },
    servers: [
      {
        url: '/',
        description: 'Current Server',
      },
      {
        url: `http://localhost:${env.port}`,
        description: 'Local Development Server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Enter your JWT Access Token',
        },
      },
    },
  },
  apis: ['./src/modules/**/routes.js'],
};

export const swaggerSpec = swaggerJsdoc(options);
