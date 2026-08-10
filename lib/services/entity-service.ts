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
 * Firestore has no GROUP BY, so record counts are one aggregation query
 * (`.count()`) per entity rather than a single joined query. Fine at the
 * scale this app targets; would need a maintained counter field for very
 * large numbers of entities.
 */
export async function listEntities(): Promise<EntityWithCount[]> {
  await requireSession();
  const snap = await db.collection(COLLECTIONS.entities).orderBy("name").get();
  const entities = snap.docs.map((d) => d.data() as EntityDoc);

  const withCounts = await Promise.all(
    entities.map(async (entity) => {
      const countSnap = await db
        .collection(COLLECTIONS.records)
        .where("entityId", "==", entity.id)
        .where("deletedAt", "==", null)
        .count()
        .get();
      return { ...entity, recordCount: countSnap.data().count };
    })
  );

  return withCounts;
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
