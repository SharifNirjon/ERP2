import "server-only";
import type { Query, DocumentData } from "firebase-admin/firestore";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/db/firestore";
import { COLLECTIONS, type FieldDoc, type RecordDoc } from "@/db/types";
import { requireRole, requireSession } from "@/lib/auth/session";
import { listFields, toFieldMeta, nextAutonumberValue } from "@/lib/services/field-service";
import { buildEntitySchema, coerceRecordData } from "@/lib/schema/build-entity-schema";
import type { FilterOperator } from "@/lib/field-types";
import { AppError } from "@/lib/errors";

export interface RecordFilter {
  key: string;
  operator: FilterOperator;
  value?: string;
}

export interface ListRecordsOptions {
  search?: string;
  filters?: RecordFilter[];
  page?: number;
  pageSize?: number;
  sortKey?: string;
  sortDir?: "asc" | "desc";
}

export interface ListRecordsResult {
  rows: RecordDoc[];
  total: number;
  page: number;
  pageSize: number;
}

const FIRESTORE_OPS: Partial<Record<FilterOperator, FirebaseFirestore.WhereFilterOp>> = {
  eq: "==",
  neq: "!=",
  gt: ">",
  gte: ">=",
  lt: "<",
  lte: "<=",
};
const RANGE_OPS: FilterOperator[] = ["gt", "gte", "lt", "lte"];

function uniqueLookupId(entityId: string, fieldKey: string, value: unknown): string {
  return `${entityId}__${fieldKey}__${encodeURIComponent(String(value))}`;
}

/**
 * Firestore allows range/inequality (>,>=,<,<=,!=) filters on only ONE field
 * per query, and has no free-text search at all. This applies at most one
 * range filter (plus any number of equality filters) natively; anything
 * beyond that, plus `search` and any additional range filters, is applied
 * in-memory on the page's results. That's a real scalability limit — fine
 * for this app's size, wrong for a large collection (would need a search
 * service like Algolia/Typesense for that case).
 */
export async function listRecords(entityId: string, options: ListRecordsOptions = {}): Promise<ListRecordsResult> {
  await requireSession();
  const page = options.page ?? 1;
  const pageSize = options.pageSize ?? 50;

  let query: Query<DocumentData> = db.collection(COLLECTIONS.records).where("entityId", "==", entityId).where("deletedAt", "==", null);

  let rangeFilterUsed = false;
  const leftoverFilters: RecordFilter[] = [];
  for (const filter of options.filters ?? []) {
    const isRange = RANGE_OPS.includes(filter.operator);
    if (isRange && rangeFilterUsed) {
      leftoverFilters.push(filter);
      continue;
    }
    const op = FIRESTORE_OPS[filter.operator];
    if (!op) {
      leftoverFilters.push(filter);
      continue;
    }
    const value = filter.value !== undefined && !Number.isNaN(Number(filter.value)) ? Number(filter.value) : filter.value;
    query = query.where(`data.${filter.key}`, op, value);
    if (isRange) rangeFilterUsed = true;
  }

  if (options.sortKey) {
    query = query.orderBy(`data.${options.sortKey}`, options.sortDir ?? "asc");
  } else {
    query = query.orderBy("createdAt", "desc");
  }

  const snap = await query.get();
  let rows = snap.docs.map((d) => d.data() as RecordDoc);

  for (const filter of leftoverFilters) {
    rows = rows.filter((r) => matchesFilter(r, filter));
  }

  if (options.search) {
    const needle = options.search.toLowerCase();
    rows = rows.filter((r) => JSON.stringify(r.data).toLowerCase().includes(needle));
  }

  const total = rows.length;
  const paged = rows.slice((page - 1) * pageSize, page * pageSize);

  return { rows: paged, total, page, pageSize };
}

function matchesFilter(record: RecordDoc, filter: RecordFilter): boolean {
  const value = record.data[filter.key];
  switch (filter.operator) {
    case "neq":
      return String(value ?? "") !== filter.value;
    case "contains":
      return String(value ?? "").toLowerCase().includes((filter.value ?? "").toLowerCase());
    case "gt":
      return Number(value) > Number(filter.value);
    case "gte":
      return Number(value) >= Number(filter.value);
    case "lt":
      return Number(value) < Number(filter.value);
    case "lte":
      return Number(value) <= Number(filter.value);
    case "isEmpty":
      return value === null || value === undefined || value === "";
    case "isNotEmpty":
      return !(value === null || value === undefined || value === "");
    default:
      return true;
  }
}

export async function getRecord(recordId: string): Promise<RecordDoc | null> {
  await requireSession();
  const doc = await db.collection(COLLECTIONS.records).doc(recordId).get();
  return doc.exists ? (doc.data() as RecordDoc) : null;
}

function editableFields(fields: FieldDoc[]): FieldDoc[] {
  return fields.filter((f) => f.dataType !== "autonumber" && f.dataType !== "computed");
}

export async function createRecord(entityId: string, rawData: Record<string, unknown>): Promise<RecordDoc> {
  const actor = await requireRole("admin", "operator");
  const fields = await listFields(entityId);
  const metas = fields.map(toFieldMeta);
  const editable = editableFields(fields);
  const editableKeys = editable.map((f) => f.key);

  const filtered = Object.fromEntries(Object.entries(rawData).filter(([k]) => editableKeys.includes(k)));
  const schema = buildEntitySchema(metas.filter((m) => editableKeys.includes(m.key)));
  const parsed = schema.safeParse(filtered);
  if (!parsed.success) {
    throw new AppError(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }

  const data = coerceRecordData(metas, parsed.data as Record<string, unknown>);
  for (const field of fields) {
    if (field.dataType === "autonumber") {
      data[field.key] = await nextAutonumberValue(field.id);
    }
  }

  const uniqueFields = fields.filter((f) => f.isUnique && data[f.key] !== null && data[f.key] !== undefined);
  const recordRef = db.collection(COLLECTIONS.records).doc();

  await db.runTransaction(async (tx) => {
    const lookupRefs = uniqueFields.map((f) => db.collection(COLLECTIONS.uniqueLookups).doc(uniqueLookupId(entityId, f.key, data[f.key])));
    const lookupDocs = await Promise.all(lookupRefs.map((ref) => tx.get(ref)));

    const taken = uniqueFields.find((_, i) => lookupDocs[i].exists);
    if (taken) {
      throw new AppError(`"${taken.label}" must be unique — that value is already in use.`);
    }

    const record: RecordDoc = {
      id: recordRef.id,
      entityId,
      data,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      createdBy: actor.userId,
      deletedAt: null,
    };
    tx.set(recordRef, record);
    lookupRefs.forEach((ref) => tx.set(ref, { recordId: recordRef.id }));
    tx.update(db.collection(COLLECTIONS.entities).doc(entityId), { recordCount: FieldValue.increment(1) });
  });

  return (await recordRef.get()).data() as RecordDoc;
}

export async function updateRecord(recordId: string, patch: Record<string, unknown>): Promise<RecordDoc> {
  await requireRole("admin", "operator");
  const recordRef = db.collection(COLLECTIONS.records).doc(recordId);
  const before = (await recordRef.get()).data() as RecordDoc | undefined;
  if (!before) throw new AppError("Record not found.");

  const fields = await listFields(before.entityId);
  const metas = fields.map(toFieldMeta);

  const lockedKeys = fields.filter((f) => f.dataType === "autonumber" || f.dataType === "computed").map((f) => f.key);
  const attemptedLocked = Object.keys(patch).filter((k) => lockedKeys.includes(k));
  if (attemptedLocked.length > 0) {
    const field = fields.find((f) => f.key === attemptedLocked[0]);
    throw new AppError(`"${field?.label ?? attemptedLocked[0]}" is assigned automatically and can't be edited directly.`);
  }

  const schema = buildEntitySchema(metas).partial();
  const parsed = schema.safeParse(patch);
  if (!parsed.success) {
    throw new AppError(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const coerced = coerceRecordData(metas, parsed.data as Record<string, unknown>);

  const changedUniqueFields = fields.filter(
    (f) => f.isUnique && f.key in coerced && coerced[f.key] !== before.data[f.key] && coerced[f.key] !== null && coerced[f.key] !== undefined
  );

  await db.runTransaction(async (tx) => {
    const newLookupRefs = changedUniqueFields.map((f) => db.collection(COLLECTIONS.uniqueLookups).doc(uniqueLookupId(before.entityId, f.key, coerced[f.key])));
    const newLookupDocs = await Promise.all(newLookupRefs.map((ref) => tx.get(ref)));

    const conflict = changedUniqueFields.find((_, i) => {
      const doc = newLookupDocs[i];
      return doc.exists && (doc.data() as { recordId: string }).recordId !== recordId;
    });
    if (conflict) {
      throw new AppError(`"${conflict.label}" must be unique — that value is already in use.`);
    }

    const nextData = { ...before.data, ...coerced };
    tx.update(recordRef, { data: nextData, updatedAt: Date.now() });

    changedUniqueFields.forEach((f, i) => {
      const oldValue = before.data[f.key];
      if (oldValue !== null && oldValue !== undefined) {
        tx.delete(db.collection(COLLECTIONS.uniqueLookups).doc(uniqueLookupId(before.entityId, f.key, oldValue)));
      }
      tx.set(newLookupRefs[i], { recordId });
    });
  });

  return (await recordRef.get()).data() as RecordDoc;
}

export async function softDeleteRecord(recordId: string): Promise<void> {
  await requireRole("admin", "operator");
  const recordRef = db.collection(COLLECTIONS.records).doc(recordId);
  const before = (await recordRef.get()).data() as RecordDoc | undefined;
  if (!before) throw new AppError("Record not found.");

  const fields = await listFields(before.entityId);
  const uniqueFields = fields.filter((f) => f.isUnique && before.data[f.key] !== null && before.data[f.key] !== undefined);

  await db.runTransaction(async (tx) => {
    tx.update(recordRef, { deletedAt: Date.now() });
    uniqueFields.forEach((f) => {
      tx.delete(db.collection(COLLECTIONS.uniqueLookups).doc(uniqueLookupId(before.entityId, f.key, before.data[f.key])));
    });
    tx.update(db.collection(COLLECTIONS.entities).doc(before.entityId), { recordCount: FieldValue.increment(-1) });
  });
}
