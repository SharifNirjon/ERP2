"use server";

import { revalidatePath } from "next/cache";
import { createEntity, updateEntity, type CreateEntityInput, type UpdateEntityInput } from "@/lib/services/entity-service";
import { runAction } from "@/lib/api/run-action";

export async function createEntityAction(input: CreateEntityInput) {
  return runAction(async () => {
    const created = await createEntity(input);
    revalidatePath("/entities");
    return created;
  });
}

export async function updateEntityAction(entityId: string, input: UpdateEntityInput) {
  return runAction(async () => {
    const updated = await updateEntity(entityId, input);
    revalidatePath("/entities");
    return updated;
  });
}
