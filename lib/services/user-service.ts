import "server-only";
import { db } from "@/db/firestore";
import { COLLECTIONS, type UserDoc, type Role } from "@/db/types";
import { requireRole } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";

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

/** Admin-only: the team roster shown on the Team settings page. */
export async function listUsers(): Promise<UserDoc[]> {
  await requireRole("admin");
  const snap = await db.collection(COLLECTIONS.users).orderBy("createdAt", "asc").get();
  return snap.docs.map((d) => d.data() as UserDoc);
}

/**
 * Admin-only. Refuses to demote the last remaining admin — without this,
 * an owner could accidentally lock every account (including their own) out
 * of entity management with no in-app way back, forcing a return to manual
 * Firestore Console edits.
 */
export async function updateUserRole(userId: string, role: Role): Promise<UserDoc> {
  await requireRole("admin");
  const ref = db.collection(COLLECTIONS.users).doc(userId);
  const before = (await ref.get()).data() as UserDoc | undefined;
  if (!before) throw new AppError("User not found.");

  if (before.role === "admin" && role !== "admin") {
    const adminsSnap = await db.collection(COLLECTIONS.users).where("role", "==", "admin").get();
    if (adminsSnap.size <= 1) {
      throw new AppError("Can't remove the last admin — promote someone else first.");
    }
  }

  await ref.update({ role });
  return { ...before, role };
}
