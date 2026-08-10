import "server-only";
import { db } from "@/db/firestore";
import { COLLECTIONS, type UserDoc } from "@/db/types";

export async function getUserByEmail(email: string): Promise<UserDoc | null> {
  const snap = await db.collection(COLLECTIONS.users).where("email", "==", email).limit(1).get();
  return snap.empty ? null : (snap.docs[0].data() as UserDoc);
}

export async function createUser(user: Omit<UserDoc, "id" | "createdAt">): Promise<UserDoc> {
  const ref = db.collection(COLLECTIONS.users).doc();
  const doc: UserDoc = { ...user, id: ref.id, createdAt: Date.now() };
  await ref.set(doc);
  return doc;
}
