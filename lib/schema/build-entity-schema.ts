import { z } from "zod";
import { getFieldType, type FieldMeta } from "@/lib/field-types";

/**
 * Builds a Zod object schema for an entity's record `data` payload from its
 * field metadata. This is the single source of truth for validation and is
 * called identically from Server Actions/route handlers and client forms.
 */
export function buildEntitySchema(fields: FieldMeta[]) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of fields) {
    shape[field.key] = getFieldType(field.dataType).buildZod(field);
  }
  return z.object(shape);
}

export function coerceRecordData(fields: FieldMeta[], data: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const field of fields) {
    if (!(field.key in data)) continue;
    out[field.key] = getFieldType(field.dataType).coerce(data[field.key], field);
  }
  return out;
}
