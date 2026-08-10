"use server";

import { revalidatePath } from "next/cache";
import { updateUserRole } from "@/lib/services/user-service";
import type { Role } from "@/db/types";
import { runAction } from "@/lib/api/run-action";

export async function updateUserRoleAction(userId: string, role: Role) {
  return runAction(async () => {
    const updated = await updateUserRole(userId, role);
    revalidatePath("/team");
    return updated;
  });
}
