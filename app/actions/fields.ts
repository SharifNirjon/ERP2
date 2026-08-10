"use server";

import { revalidatePath } from "next/cache";
import { createField, updateField, reorderFields, softDeleteField, type FieldInput, type UpdateFieldInput } from "@/lib/services/field-service";
import { runAction } from "@/lib/api/run-action";

export async function createFieldAction(entityKey: string, entityId: string, input: FieldInput) {
  return runAction(async () => {
    const created = await createField(entityId, input);
    revalidatePath(`/entities/${entityKey}`);
    return created;
  });
}

export async function updateFieldAction(entityKey: string, fieldId: string, input: UpdateFieldInput) {
  return runAction(async () => {
    const updated = await updateField(fieldId, input);
    revalidatePath(`/entities/${entityKey}`);
    return updated;
  });
}

export async function reorderFieldsAction(entityKey: string, entityId: string, orderedFieldIds: string[]) {
  return runAction(async () => {
    await reorderFields(entityId, orderedFieldIds);
    revalidatePath(`/entities/${entityKey}`);
  });
}

export async function deleteFieldAction(entityKey: string, fieldId: string) {
  return runAction(async () => {
    await softDeleteField(fieldId);
    revalidatePath(`/entities/${entityKey}`);
  });
}
