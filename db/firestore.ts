import { initializeApp, getApps, cert, type App } from "firebase-admin/app";
import { getFirestore, Firestore } from "firebase-admin/firestore";

/**
 * When FIRESTORE_EMULATOR_HOST is set, the Admin SDK automatically routes
 * every call to the local emulator instead of production — no real
 * credentials needed, just a project id. Production needs a service account
 * (FIREBASE_SERVICE_ACCOUNT, the downloaded JSON as one env var).
 */
function initAdminApp(): App {
  const existing = getApps();
  if (existing.length) return existing[0];

  if (process.env.FIRESTORE_EMULATOR_HOST) {
    return initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID || "demo-entity-builder" });
  }

  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!serviceAccountJson) {
    throw new Error(
      "Neither FIRESTORE_EMULATOR_HOST nor FIREBASE_SERVICE_ACCOUNT is set. For local dev, run the emulator " +
        "(npm run emulator) and set FIRESTORE_EMULATOR_HOST=localhost:8080 in .env.local."
    );
  }
  return initializeApp({ credential: cert(JSON.parse(serviceAccountJson)) });
}

const globalForFirestore = globalThis as unknown as { firestoreDb?: Firestore };

export const db: Firestore = globalForFirestore.firestoreDb ?? getFirestore(initAdminApp());

if (process.env.NODE_ENV !== "production") {
  globalForFirestore.firestoreDb = db;
}
