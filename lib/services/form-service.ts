import "server-only";
import { db } from "@/db/firestore";
import { COLLECTIONS, type FormDoc, type FormEffectDoc, type EffectSelector } from "@/db/types";
import { slugify } from "@/lib/slug";
import { requireRole, requireSession } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";

export async function listForms(): Promise<FormDoc[]> {
  await requireSession();
  const snap = await db.collection(COLLECTIONS.forms).orderBy("name").get();
  return snap.docs.map((d) => d.data() as FormDoc);
}

export async function getFormByKey(key: string): Promise<FormDoc | null> {
  await requireSession();
  const snap = await db.collection(COLLECTIONS.forms).where("key", "==", key).limit(1).get();
  return snap.empty ? null : (snap.docs[0].data() as FormDoc);
}

export async function getFormById(id: string): Promise<FormDoc | null> {
  const doc = await db.collection(COLLECTIONS.forms).doc(id).get();
  return doc.exists ? (doc.data() as FormDoc) : null;
}

export interface CreateFormInput {
  name: string;
  entityId: string;
  lineItemsEntityId?: string | null;
  lineItemsRefFieldKey?: string | null;
}

export async function createForm(input: CreateFormInput): Promise<FormDoc> {
  await requireRole("admin");
  const baseKey = slugify(input.name);
  if (!baseKey) throw new AppError("Form name must contain at least one letter or number.");

  let key = baseKey;
  let suffix = 1;
  while (await getFormByKeyUnchecked(key)) {
    suffix += 1;
    key = `${baseKey}_${suffix}`;
  }

  const ref = db.collection(COLLECTIONS.forms).doc();
  const form: FormDoc = {
    id: ref.id,
    key,
    name: input.name,
    entityId: input.entityId,
    lineItemsEntityId: input.lineItemsEntityId ?? null,
    lineItemsRefFieldKey: input.lineItemsRefFieldKey ?? null,
    status: "draft",
    version: 1,
    createdAt: Date.now(),
  };
  await ref.set(form);
  return form;
}

async function getFormByKeyUnchecked(key: string): Promise<FormDoc | null> {
  const snap = await db.collection(COLLECTIONS.forms).where("key", "==", key).limit(1).get();
  return snap.empty ? null : (snap.docs[0].data() as FormDoc);
}

export interface UpdateFormInput {
  name?: string;
  entityId?: string;
  lineItemsEntityId?: string | null;
  lineItemsRefFieldKey?: string | null;
}

export async function updateForm(formId: string, input: UpdateFormInput): Promise<FormDoc> {
  await requireRole("admin");
  const before = await getFormById(formId);
  if (!before) throw new AppError("Form not found.");
  const updated: FormDoc = { ...before, ...input };
  await db.collection(COLLECTIONS.forms).doc(formId).set(updated);
  return updated;
}

export async function publishForm(formId: string): Promise<FormDoc> {
  await requireRole("admin");
  const before = await getFormById(formId);
  if (!before) throw new AppError("Form not found.");

  const effects = await listEffects(formId);
  if (effects.length === 0) {
    throw new AppError("Add at least one effect before publishing (a form that saves nothing isn't useful).");
  }

  const updated: FormDoc = { ...before, status: "published", version: before.version + 1 };
  await db.collection(COLLECTIONS.forms).doc(formId).set(updated);
  return updated;
}

export async function unpublishForm(formId: string): Promise<FormDoc> {
  await requireRole("admin");
  const before = await getFormById(formId);
  if (!before) throw new AppError("Form not found.");
  const updated: FormDoc = { ...before, status: "draft" };
  await db.collection(COLLECTIONS.forms).doc(formId).set(updated);
  return updated;
}

export async function listEffects(formId: string): Promise<FormEffectDoc[]> {
  const snap = await db.collection(COLLECTIONS.formEffects).where("formId", "==", formId).get();
  return snap.docs.map((d) => d.data() as FormEffectDoc).sort((a, b) => a.sortOrder - b.sortOrder);
}

export interface CreateEffectInput {
  effectType: "increment" | "decrement" | "validate";
  targetEntityId?: string | null;
  targetFieldId?: string | null;
  selector: EffectSelector;
}

export async function createEffect(formId: string, input: CreateEffectInput): Promise<FormEffectDoc> {
  await requireRole("admin");
  const existing = await listEffects(formId);

  const ref = db.collection(COLLECTIONS.formEffects).doc();
  const effect: FormEffectDoc = {
    id: ref.id,
    formId,
    sortOrder: existing.length,
    effectType: input.effectType,
    targetEntityId: input.targetEntityId ?? null,
    targetFieldId: input.targetFieldId ?? null,
    selector: input.selector,
  };
  await ref.set(effect);
  return effect;
}

export async function deleteEffect(effectId: string): Promise<void> {
  await requireRole("admin");
  const doc = await db.collection(COLLECTIONS.formEffects).doc(effectId).get();
  if (!doc.exists) throw new AppError("Effect not found.");
  await db.collection(COLLECTIONS.formEffects).doc(effectId).delete();
}

export type { EffectSelector };
