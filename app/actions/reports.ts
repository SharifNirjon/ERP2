"use server";

import { revalidatePath } from "next/cache";
import { createReport, deleteReport, type CreateReportInput } from "@/lib/services/report-service";
import { runAction } from "@/lib/api/run-action";

export async function createReportAction(input: CreateReportInput) {
  return runAction(async () => {
    const created = await createReport(input);
    revalidatePath("/reports");
    return created;
  });
}

export async function deleteReportAction(id: string) {
  return runAction(async () => {
    await deleteReport(id);
    revalidatePath("/reports");
  });
}
