import { initializeApp, getApps, cert, type App } from "firebase-admin/app";
import { getFirestore, Firestore } from "firebase-admin/firestore";

/**
 * Three ways this resolves credentials, in order:
 * 1. FIRESTORE_EMULATOR_HOST set → local emulator, no credentials needed at all.
 * 2. FIREBASE_SERVICE_ACCOUNT set → explicit key, for running outside GCP
 *    (a different host, your own machine against the real project, etc).
 * 3. Neither set → Application Default Credentials. This is the path that
 *    fires on Firebase App Hosting / Cloud Run / Cloud Functions: those
 *    environments already have a service account attached, and the Admin
 *    SDK finds it automatically with a bare initializeApp() — no key file,
 *    nothing to paste into an env var.
 */
function initAdminApp(): App {
  const existing = getApps();
  if (existing.length) return existing[0];

  if (process.env.FIRESTORE_EMULATOR_HOST) {
    return initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID || "demo-entity-builder" });
  }

  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (serviceAccountJson) {
    return initializeApp({ credential: cert(JSON.parse(serviceAccountJson)) });
  }

  return initializeApp();
}

const globalForFirestore = globalThis as unknown as { firestoreDb?: Firestore };

export const db: Firestore = globalForFirestore.firestoreDb ?? getFirestore(initAdminApp());

if (process.env.NODE_ENV !== "production") {
  globalForFirestore.firestoreDb = db;
}
