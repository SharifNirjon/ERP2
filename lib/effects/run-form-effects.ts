import "server-only";
import Decimal from "decimal.js";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/db/firestore";
import { COLLECTIONS, type FieldDoc, type EffectSelector } from "@/db/types";
import { requireRole } from "@/lib/auth/session";
import { listFields, toFieldMeta, getField } from "@/lib/services/field-service";
import { getEntityById } from "@/lib/services/entity-service";
import { getFormByKey, listEffects } from "@/lib/services/form-service";
import { buildEntitySchema, coerceRecordData } from "@/lib/schema/build-entity-schema";
import { AppError } from "@/lib/errors";

export interface SubmitFormInput {
  formValues: Record<string, unknown>;
  lines: Record<string, unknown>[];
}

export interface SubmitFormResult {
  recordId: string;
  lineRecordIds: string[];
  effectSummary: string[];
}

function editableFieldKeys(fields: FieldDoc[]): string[] {
  return fields.filter((f) => f.dataType !== "autonumber" && f.dataType !== "computed").map((f) => f.key);
}

function validateAndCoerce(fields: FieldDoc[], raw: Record<string, unknown>, excludeKeys: string[] = []): Record<string, unknown> {
  const metas = fields.map(toFieldMeta);
  const editable = editableFieldKeys(fields).filter((k) => !excludeKeys.includes(k));
  const filtered = Object.fromEntries(Object.entries(raw).filter(([k]) => editable.includes(k)));
  const editableMetas = metas.filter((m) => editable.includes(m.key));
  const schema = buildEntitySchema(editableMetas);
  const parsed = schema.safeParse(filtered);
  if (!parsed.success) {
    throw new AppError(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  return coerceRecordData(metas, parsed.data as Record<string, unknown>);
}

function checkCondition(value: unknown, operator: EffectSelector["operator"], compare: number): boolean {
  const num = Number(value);
  if (Number.isNaN(num)) return false;
  switch (operator) {
    case "gt":
      return num > compare;
    case "gte":
      return num >= compare;
    case "lt":
      return num < compare;
    case "lte":
      return num <= compare;
    case "eq":
      return num === compare;
    default:
      return true;
  }
}

export async function submitForm(formKey: string, input: SubmitFormInput): Promise<SubmitFormResult> {
  const actor = await requireRole("admin", "operator");

  const form = await getFormByKey(formKey);
  if (!form) throw new AppError("Form not found.");
  if (form.status !== "published") throw new AppError("This form isn't published yet.");

  const primaryEntity = await getEntityById(form.entityId);
  if (!primaryEntity) throw new AppError("Form's entity no longer exists.");

  const primaryFields = await listFields(form.entityId);
  const hasLines = !!form.lineItemsEntityId && !!form.lineItemsRefFieldKey;
  const lineFields = hasLines ? await listFields(form.lineItemsEntityId!) : [];

  if (hasLines && input.lines.length === 0) {
    throw new AppError("Add at least one line item.");
  }

  const coercedHeader = validateAndCoerce(primaryFields, input.formValues);
  const lineExclude = form.lineItemsRefFieldKey ? [form.lineItemsRefFieldKey] : [];
  const coercedLines = hasLines ? input.lines.map((line) => validateAndCoerce(lineFields, line, lineExclude)) : [];

  const effects = await listEffects(form.id);

  // Validate effects run before any writes.
  for (const effect of effects) {
    if (effect.effectType !== "validate") continue;
    const selector = effect.selector;
    if (selector.scope === "form") {
      const ok = checkCondition(coercedHeader[selector.fieldKey ?? ""], selector.operator, selector.value ?? 0);
      if (!ok) throw new AppError(selector.message || `Validation failed: ${selector.fieldKey} ${selector.operator} ${selector.value}`);
    } else {
      for (const line of coercedLines) {
        const ok = checkCondition(line[selector.fieldKey ?? ""], selector.operator, selector.value ?? 0);
        if (!ok) throw new AppError(selector.message || `Validation failed on a line: ${selector.fieldKey} ${selector.operator} ${selector.value}`);
      }
    }
  }

  const effectSummary: string[] = [];
  const headerRef = db.collection(COLLECTIONS.records).doc();
  const headerLabel = `${primaryEntity.name} ${headerRef.id.slice(0, 8)}`;
  const lineRefs = hasLines ? coercedLines.map(() => db.collection(COLLECTIONS.records).doc()) : [];

  // Pre-resolve increment/decrement targets so all Firestore reads happen
  // before any writes, as Firestore transactions require.
  const adjustEffects = effects.filter((e) => e.effectType === "increment" || e.effectType === "decrement");
  const targetFieldCache = new Map<string, FieldDoc>();
  for (const effect of adjustEffects) {
    if (effect.targetFieldId && !targetFieldCache.has(effect.targetFieldId)) {
      const f = await getField(effect.targetFieldId);
      if (f) targetFieldCache.set(effect.targetFieldId, f);
    }
  }
  const targetEntityCache = new Map<string, { name: string } | null>();
  for (const effect of adjustEffects) {
    if (effect.targetEntityId && !targetEntityCache.has(effect.targetEntityId)) {
      targetEntityCache.set(effect.targetEntityId, await getEntityById(effect.targetEntityId));
    }
  }

  interface AdjustOp {
    targetRecordId: string;
    targetEntityId: string;
    fieldKey: string;
    fieldLabel: string;
    scale: number;
    delta: Decimal;
    targetLabel: string;
    entityName: string;
  }

  await db.runTransaction(async (tx) => {
    const ops: AdjustOp[] = [];
    for (const effect of adjustEffects) {
      if (!effect.targetFieldId) continue;
      const targetField = targetFieldCache.get(effect.targetFieldId);
      if (!targetField) continue;
      const targetEntity = effect.targetEntityId ? targetEntityCache.get(effect.targetEntityId) : null;
      const sign = effect.effectType === "increment" ? 1 : -1;
      const selector = effect.selector;

      const collect = (sourceRow: Record<string, unknown>) => {
        const refValue = selector.followRefFieldKey ? (sourceRow[selector.followRefFieldKey] as { recordId?: string; label?: string } | undefined) : undefined;
        const targetRecordId = refValue?.recordId;
        const amount = selector.sourceFieldKey ? sourceRow[selector.sourceFieldKey] : undefined;
        if (!targetRecordId || amount === undefined || amount === null || amount === "") return;
        ops.push({
          targetRecordId,
          targetEntityId: effect.targetEntityId ?? "",
          fieldKey: targetField.key,
          fieldLabel: targetField.label,
          scale: targetField.numericScale ?? 2,
          delta: new Decimal(amount as Decimal.Value).times(sign),
          targetLabel: refValue?.label ?? targetRecordId.slice(0, 8),
          entityName: targetEntity?.name ?? "Target",
        });
      };

      if (selector.scope === "form") collect(coercedHeader);
      else coercedLines.forEach(collect);
    }

    // All reads first.
    const targetRefs = ops.map((op) => db.collection(COLLECTIONS.records).doc(op.targetRecordId));
    const targetDocs = await Promise.all(targetRefs.map((ref) => tx.get(ref)));

    // Then all writes.
    tx.set(headerRef, {
      id: headerRef.id,
      entityId: form.entityId,
      data: coercedHeader,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      createdBy: actor.userId,
      deletedAt: null,
    });

    tx.update(db.collection(COLLECTIONS.entities).doc(form.entityId), { recordCount: FieldValue.increment(1) });

    if (hasLines) {
      coercedLines.forEach((lineData, i) => {
        const dataWithRef = { ...lineData, [form.lineItemsRefFieldKey!]: { recordId: headerRef.id, label: headerLabel } };
        tx.set(lineRefs[i], {
          id: lineRefs[i].id,
          entityId: form.lineItemsEntityId,
          data: dataWithRef,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          createdBy: actor.userId,
          deletedAt: null,
        });
      });
      tx.update(db.collection(COLLECTIONS.entities).doc(form.lineItemsEntityId!), { recordCount: FieldValue.increment(coercedLines.length) });
    }

    // Merge multiple deltas to the same target field into one write —
    // Firestore transactions reject more than one write to the same
    // document, so if two lines both adjust the same target record/field
    // (e.g. two lines for the same product), they must land in one update.
    const merged = new Map<string, { ref: FirebaseFirestore.DocumentReference; before: Record<string, unknown>; fieldKey: string; fieldLabel: string; scale: number; total: Decimal; targetLabel: string; entityName: string }>();
    ops.forEach((op, i) => {
      const doc = targetDocs[i];
      if (!doc.exists) throw new AppError(`Referenced ${op.entityName} no longer exists.`);
      const mapKey = `${op.targetRecordId}__${op.fieldKey}`;
      const existing = merged.get(mapKey);
      if (existing) {
        existing.total = existing.total.plus(op.delta);
      } else {
        merged.set(mapKey, {
          ref: targetRefs[i],
          before: doc.data() as Record<string, unknown>,
          fieldKey: op.fieldKey,
          fieldLabel: op.fieldLabel,
          scale: op.scale,
          total: op.delta,
          targetLabel: op.targetLabel,
          entityName: op.entityName,
        });
      }
    });

    const afterByTarget = new Map<string, string>();
    for (const [mapKey, m] of merged) {
      const beforeData = m.before.data as Record<string, unknown>;
      const beforeValue = beforeData[m.fieldKey];
      const after = new Decimal((beforeValue as Decimal.Value) ?? 0).plus(m.total).toFixed(m.scale);
      const nextData = { ...beforeData, [m.fieldKey]: Number(after) };
      tx.update(m.ref, { data: nextData, updatedAt: Date.now() });
      afterByTarget.set(mapKey, after);
      effectSummary.push(`${m.entityName} ${m.targetLabel}: ${m.fieldLabel} ${beforeValue ?? 0} → ${after}`);
    }

    // One ledger row per line/op — granular history, not aggregated totals.
    // If two ops shared a target (merged above), they both report the same
    // final balance rather than an intermediate one; a known simplification.
    ops.forEach((op) => {
      const mapKey = `${op.targetRecordId}__${op.fieldKey}`;
      const balanceAfter = Number(afterByTarget.get(mapKey) ?? 0);
      const txnRef = db.collection(COLLECTIONS.transactions).doc();
      tx.set(txnRef, {
        id: txnRef.id,
        at: Date.now(),
        formId: form.id,
        formName: form.name,
        sourceRecordId: headerRef.id,
        sourceLabel: headerLabel,
        targetEntityId: op.targetEntityId ?? "",
        targetEntityName: op.entityName,
        targetRecordId: op.targetRecordId,
        targetRecordLabel: op.targetLabel,
        fieldKey: op.fieldKey,
        fieldLabel: op.fieldLabel,
        direction: op.delta.isNegative() ? "out" : "in",
        amount: op.delta.abs().toNumber(),
        balanceAfter,
        createdBy: actor.userId,
        createdAt: Date.now(),
      });
    });
  });

  return {
    recordId: headerRef.id,
    lineRecordIds: lineRefs.map((r) => r.id),
    effectSummary,
  };
}
