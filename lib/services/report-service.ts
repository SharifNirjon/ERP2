import "server-only";
import { db } from "@/db/firestore";
import { COLLECTIONS, type ReportDoc, type ReportFilter } from "@/db/types";
import { requireRole, requireSession } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";

export async function listReports(): Promise<ReportDoc[]> {
  await requireSession();
  const snap = await db.collection(COLLECTIONS.reports).orderBy("name").get();
  return snap.docs.map((d) => d.data() as ReportDoc);
}

export async function getReportById(id: string): Promise<ReportDoc | null> {
  await requireSession();
  const doc = await db.collection(COLLECTIONS.reports).doc(id).get();
  return doc.exists ? (doc.data() as ReportDoc) : null;
}

export interface CreateReportInput {
  name: string;
  sourceType: "transactions" | "entity";
  sourceEntityId?: string | null;
  search?: string | null;
  filters?: ReportFilter[];
}

export async function createReport(input: CreateReportInput): Promise<ReportDoc> {
  const actor = await requireRole("admin", "operator");
  if (!input.name.trim()) throw new AppError("Report name is required.");
  if (input.sourceType === "entity" && !input.sourceEntityId) {
    throw new AppError("An entity-scoped report needs an entity.");
  }

  const ref = db.collection(COLLECTIONS.reports).doc();
  const report: ReportDoc = {
    id: ref.id,
    name: input.name,
    sourceType: input.sourceType,
    sourceEntityId: input.sourceEntityId ?? null,
    search: input.search ?? null,
    filters: input.filters ?? [],
    createdBy: actor.userId,
    createdAt: Date.now(),
  };
  await ref.set(report);
  return report;
}

export async function deleteReport(id: string): Promise<void> {
  await requireRole("admin", "operator");
  const doc = await db.collection(COLLECTIONS.reports).doc(id).get();
  if (!doc.exists) throw new AppError("Report not found.");
  await db.collection(COLLECTIONS.reports).doc(id).delete();
}
