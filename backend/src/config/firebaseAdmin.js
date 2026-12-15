import 'dotenv/config';

import {
    initializeApp,
    getApps,
    getApp
} from 'firebase-admin/app';

import { getAuth } from 'firebase-admin/auth';

export async function verifyFirebaseToken(idToken) {

    const projectId = process.env.FIREBASE_PROJECT_ID;

    if (!projectId) {
        throw new Error('Firebase project ID is missing');
    }

    const app = getApps().length
        ? getApp()
        : initializeApp({ projectId });

    return getAuth(app).verifyIdToken(idToken);
}