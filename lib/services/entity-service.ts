import "server-only";
import { db } from "@/db/firestore";
import { COLLECTIONS, type EntityDoc } from "@/db/types";
import { slugify } from "@/lib/slug";
import { requireRole, requireSession } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";

export interface EntityWithCount extends EntityDoc {
  recordCount: number;
}

/**
 * Firestore has no GROUP BY, so record counts can't come from a single
 * joined query — but they also don't need a query at all: `recordCount` is
 * maintained on the entity doc itself (see createRecord/softDeleteRecord),
 * so this is one query total, not one per entity.
 */
export async function listEntities(): Promise<EntityWithCount[]> {
  await requireSession();
  const snap = await db.collection(COLLECTIONS.entities).orderBy("name").get();
  return snap.docs.map((d) => {
    const entity = d.data() as EntityDoc;
    return { ...entity, recordCount: entity.recordCount ?? 0 };
  });
}

export async function getEntityByKey(key: string): Promise<EntityDoc | null> {
  await requireSession();
  const snap = await db.collection(COLLECTIONS.entities).where("key", "==", key).limit(1).get();
  return snap.empty ? null : (snap.docs[0].data() as EntityDoc);
}

export async function getEntityById(id: string): Promise<EntityDoc | null> {
  const doc = await db.collection(COLLECTIONS.entities).doc(id).get();
  return doc.exists ? (doc.data() as EntityDoc) : null;
}

export interface CreateEntityInput {
  name: string;
  description?: string;
  icon?: string;
}

export async function createEntity(input: CreateEntityInput): Promise<EntityDoc> {
  await requireRole("admin");
  const baseKey = slugify(input.name);
  if (!baseKey) throw new AppError("Entity name must contain at least one letter or number.");

  let key = baseKey;
  let suffix = 1;
  while (await getEntityByKeyUnchecked(key)) {
    suffix += 1;
    key = `${baseKey}_${suffix}`;
  }

  const ref = db.collection(COLLECTIONS.entities).doc();
  const entity: EntityDoc = {
    id: ref.id,
    key,
    name: input.name,
    description: input.description ?? null,
    icon: input.icon ?? null,
    isSystem: false,
    createdAt: Date.now(),
    recordCount: 0,
  };
  await ref.set(entity);
  return entity;
}

async function getEntityByKeyUnchecked(key: string): Promise<EntityDoc | null> {
  const snap = await db.collection(COLLECTIONS.entities).where("key", "==", key).limit(1).get();
  return snap.empty ? null : (snap.docs[0].data() as EntityDoc);
}

export interface UpdateEntityInput {
  name?: string;
  description?: string | null;
  icon?: string | null;
}

export async function updateEntity(entityId: string, input: UpdateEntityInput): Promise<EntityDoc> {
  await requireRole("admin");
  const before = await getEntityById(entityId);
  if (!before) throw new AppError("Entity not found.");

  const updated: EntityDoc = { ...before, ...input };
  await db.collection(COLLECTIONS.entities).doc(entityId).set(updated);
  return updated;
}
