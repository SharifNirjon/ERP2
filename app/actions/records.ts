"use server";

import { revalidatePath } from "next/cache";
import {
  createRecord,
  updateRecord,
  softDeleteRecord,
  listRecords,
  type ListRecordsOptions,
} from "@/lib/services/record-service";
import { runAction } from "@/lib/api/run-action";

export async function createRecordAction(entityKey: string, entityId: string, data: Record<string, unknown>) {
  return runAction(async () => {
    const created = await createRecord(entityId, data);
    revalidatePath(`/entities/${entityKey}/records`);
    return created;
  });
}

export async function updateRecordAction(entityKey: string, recordId: string, patch: Record<string, unknown>) {
  return runAction(async () => {
    const updated = await updateRecord(recordId, patch);
    revalidatePath(`/entities/${entityKey}/records`);
    return updated;
  });
}

export async function deleteRecordAction(entityKey: string, recordId: string) {
  return runAction(async () => {
    await softDeleteRecord(recordId);
    revalidatePath(`/entities/${entityKey}/records`);
  });
}

export async function listRecordsAction(entityId: string, options: ListRecordsOptions) {
  return runAction(() => listRecords(entityId, options));
}
