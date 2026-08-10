"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { db } from "@/db/firestore";
import { COLLECTIONS } from "@/db/types";
import { getUserByEmail, createUser } from "@/lib/services/user-service";
import { hashPassword } from "@/lib/auth/password";
import { createSessionCookie } from "@/lib/auth/session";

const registerSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

export interface RegisterState {
  error?: string;
}

/**
 * There is no seed script (by design — see the build brief), so the app
 * needs a way to bootstrap its first user through the UI. The first person
 * to register becomes admin automatically; everyone after that is an
 * operator (there's no user-management screen to change roles yet).
 */
export async function registerAction(_prevState: RegisterState, formData: FormData): Promise<RegisterState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const existing = await getUserByEmail(parsed.data.email);
  if (existing) return { error: "An account with that email already exists." };

  const usersSnap = await db.collection(COLLECTIONS.users).limit(1).get();
  const isFirstUser = usersSnap.empty;

  const passwordHash = await hashPassword(parsed.data.password);
  const user = await createUser({
    name: parsed.data.name,
    email: parsed.data.email,
    passwordHash,
    role: isFirstUser ? "admin" : "operator",
  });

  await createSessionCookie({ userId: user.id, email: user.email, name: user.name, role: user.role });
  redirect("/entities");
}
