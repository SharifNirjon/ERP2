import { z } from "zod";
import Decimal from "decimal.js";
import type { FieldTypeDefinition } from "./types";
import { formatWithThousands, isEmptyValue, scaleOf } from "./shared";

const decimalLike = z
  .union([z.string(), z.number()])
  .refine((v) => {
    try {
      new Decimal(v);
      return true;
    } catch {
      return false;
    }
  }, "Must be a valid number");

export const decimalFieldType: FieldTypeDefinition = {
  key: "decimal",
  label: "Decimal",
  buildZod(field) {
    let schema = decimalLike;
    if (field.min) schema = schema.refine((v) => new Decimal(v).gte(field.min as string), `Must be >= ${field.min}`);
    if (field.max) schema = schema.refine((v) => new Decimal(v).lte(field.max as string), `Must be <= ${field.max}`);
    return field.required ? schema : schema.nullable().optional();
  },
  coerce(value, field) {
    // Stored as a plain number (float64), not a string — see money.ts for
    // why: Firestore has no arbitrary-precision decimal type, and numbers
    // are needed for native range queries/sort on this field.
    return isEmptyValue(value) ? null : Number(new Decimal(value as Decimal.Value).toFixed(scaleOf(field)));
  },
  defaultWidget: "input-number",
  gridCell(value, field) {
    return { display: formatWithThousands(value, scaleOf(field)), align: "right" };
  },
  filterOperators: ["eq", "gt", "gte", "lt", "lte", "isEmpty", "isNotEmpty"],
};
