import "server-only";
import { db } from "@/db/firestore";
import { COLLECTIONS, type FieldDoc } from "@/db/types";
import { slugify } from "@/lib/slug";
import { requireRole } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { getFieldType, type FieldMeta } from "@/lib/field-types";

export function toFieldMeta(field: FieldDoc): FieldMeta {
  return {
    id: field.id,
    key: field.key,
    label: field.label,
    dataType: field.dataType,
    required: field.required,
    isUnique: field.isUnique,
    defaultValue: field.defaultValue,
    options: field.options,
    refEntityId: field.refEntityId,
    refDisplayFieldId: field.refDisplayFieldId,
    numericScale: field.numericScale,
    min: field.min,
    max: field.max,
    regex: field.regex,
  };
}

export async function listFields(entityId: string): Promise<FieldDoc[]> {
  const snap = await db
    .collection(COLLECTIONS.fields)
    .where("entityId", "==", entityId)
    .where("deletedAt", "==", null)
    .get();
  return snap.docs.map((d) => d.data() as FieldDoc).sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function getField(fieldId: string): Promise<FieldDoc | null> {
  const doc = await db.collection(COLLECTIONS.fields).doc(fieldId).get();
  return doc.exists ? (doc.data() as FieldDoc) : null;
}

async function recordCount(entityId: string): Promise<number> {
  const snap = await db
    .collection(COLLECTIONS.records)
    .where("entityId", "==", entityId)
    .where("deletedAt", "==", null)
    .count()
    .get();
  return snap.data().count;
}

export interface FieldInput {
  label: string;
  dataType: string;
  required?: boolean;
  isUnique?: boolean;
  defaultValue?: unknown;
  options?: unknown;
  refEntityId?: string | null;
  refDisplayFieldId?: string | null;
  numericScale?: number | null;
  min?: string | null;
  max?: string | null;
  regex?: string | null;
}

export async function createField(entityId: string, input: FieldInput): Promise<FieldDoc> {
  await requireRole("admin");
  getFieldType(input.dataType); // throws on unknown type

  const baseKey = slugify(input.label);
  if (!baseKey) throw new AppError("Parameter label must contain at least one letter or number.");

  const existing = await listFields(entityId);
  const taken = new Set(existing.map((f) => f.key));
  let key = baseKey;
  let suffix = 1;
  while (taken.has(key)) {
    suffix += 1;
    key = `${baseKey}_${suffix}`;
  }

  const maxSort = existing.reduce((max, f) => Math.max(max, f.sortOrder), -1);

  const ref = db.collection(COLLECTIONS.fields).doc();
  const field: FieldDoc = {
    id: ref.id,
    entityId,
    key,
    label: input.label,
    dataType: input.dataType,
    required: input.required ?? false,
    isUnique: input.isUnique ?? false,
    defaultValue: input.defaultValue ?? null,
    options: input.options ?? null,
    refEntityId: input.refEntityId ?? null,
    refDisplayFieldId: input.refDisplayFieldId ?? null,
    numericScale: input.numericScale ?? null,
    min: input.min ?? null,
    max: input.max ?? null,
    regex: input.regex ?? null,
    sortOrder: maxSort + 1,
    isSystem: false,
    deletedAt: null,
  };
  await ref.set(field);

  if (field.dataType === "autonumber") {
    await db.collection(COLLECTIONS.counters).doc(field.id).set({ value: 0 });
  }

  return field;
}

export interface UpdateFieldInput extends Partial<FieldInput> {
  sortOrder?: number;
}

export async function updateField(fieldId: string, input: UpdateFieldInput): Promise<FieldDoc> {
  await requireRole("admin");
  const before = await getField(fieldId);
  if (!before) throw new AppError("Parameter not found.");
  if (input.dataType) getFieldType(input.dataType);

  const populated = (await recordCount(before.entityId)) > 0;
  const typeChanged = input.dataType !== undefined && input.dataType !== before.dataType;
  if (typeChanged && populated) {
    throw new AppError(
      `Cannot change the type of "${before.label}" — this entity has existing records. Remove them first or add a new field instead.`
    );
  }

  const updated: FieldDoc = { ...before, ...input };
  await db.collection(COLLECTIONS.fields).doc(fieldId).set(updated);

  if (before.dataType !== "autonumber" && updated.dataType === "autonumber") {
    await db.collection(COLLECTIONS.counters).doc(fieldId).set({ value: 0 });
  }

  return updated;
}

export async function reorderFields(entityId: string, orderedFieldIds: string[]): Promise<void> {
  await requireRole("admin");
  const batch = db.batch();
  orderedFieldIds.forEach((id, index) => {
    batch.update(db.collection(COLLECTIONS.fields).doc(id), { sortOrder: index });
  });
  await batch.commit();
}

export async function softDeleteField(fieldId: string): Promise<void> {
  await requireRole("admin");
  const before = await getField(fieldId);
  if (!before) throw new AppError("Parameter not found.");
  await db.collection(COLLECTIONS.fields).doc(fieldId).update({ deletedAt: Date.now() });
}

/** Atomically returns the next value for an autonumber field's counter. */
export async function nextAutonumberValue(fieldId: string): Promise<number> {
  const ref = db.collection(COLLECTIONS.counters).doc(fieldId);
  return db.runTransaction(async (tx) => {
    const doc = await tx.get(ref);
    const next = ((doc.data()?.value as number | undefined) ?? 0) + 1;
    tx.set(ref, { value: next });
    return next;
  });
}
