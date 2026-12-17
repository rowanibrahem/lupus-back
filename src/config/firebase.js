import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { env } from './env.js';

let firebaseApp = null;

const initFirebase = () => {
  const { projectId, clientEmail, privateKey } = env.firebase;

  if (!projectId || !clientEmail || !privateKey) {
    console.warn(
      '[Firebase] Warning: FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, or FIREBASE_PRIVATE_KEY is missing. Push notifications via FCM are disabled (safe fallback).'
    );
    return null;
  }

  try {
    const existingApps = getApps();
    if (existingApps.length > 0) {
      firebaseApp = existingApps[0];
      return firebaseApp;
    }

    firebaseApp = initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey: privateKey.replace(/\\n/g, '\n'),
      }),
    });

    console.info(`[Firebase] Admin SDK initialized for project "${projectId}".`);
    return firebaseApp;
  } catch (error) {
    console.warn(
      `[Firebase] Warning: Failed to initialize Firebase Admin SDK (${error.message}). Push notifications via FCM are disabled (safe fallback).`
    );
    firebaseApp = null;
    return null;
  }
};

initFirebase();

export const isFirebaseInitialized = () => Boolean(firebaseApp);

export const getFirebaseMessaging = () => {
  if (!firebaseApp) return null;
  return getMessaging(firebaseApp);
};
