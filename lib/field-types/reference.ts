import { z } from "zod";
import type { FieldTypeDefinition } from "./types";
import { isEmptyValue } from "./shared";

// Firestore document IDs are not UUIDs (they're Firestore's own push-ID
// format), so this only requires a non-empty string — unlike the Postgres
// version of this field type, which can validate real UUIDs.
const referenceValue = z.object({
  recordId: z.string().min(1),
  label: z.string(),
});

export const referenceFieldType: FieldTypeDefinition = {
  key: "reference",
  label: "Reference",
  needsReference: true,
  buildZod(field) {
    return field.required ? referenceValue : referenceValue.nullable().optional();
  },
  coerce(value) {
    if (isEmptyValue(value)) return null;
    const v = value as { recordId?: string; label?: string };
    if (!v.recordId) return null;
    return { recordId: v.recordId, label: v.label ?? "" };
  },
  defaultWidget: "reference-combobox",
  gridCell(value) {
    const v = value as { label?: string } | null;
    return { display: v?.label ?? "", align: "left" };
  },
  filterOperators: ["eq", "isEmpty", "isNotEmpty"],
};
