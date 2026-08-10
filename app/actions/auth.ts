"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { getUserByEmail } from "@/lib/services/user-service";
import { verifyPassword } from "@/lib/auth/password";
import { createSessionCookie, clearSessionCookie } from "@/lib/auth/session";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export interface LoginState {
  error?: string;
}

export async function loginAction(_prevState: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "Enter a valid email and password." };
  }

  const user = await getUserByEmail(parsed.data.email);
  if (!user) return { error: "Invalid email or password." };

  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) return { error: "Invalid email or password." };

  await createSessionCookie({ userId: user.id, email: user.email, name: user.name, role: user.role });
  redirect("/entities");
}

export async function logoutAction() {
  await clearSessionCookie();
  redirect("/login");
}
