import { z } from "zod";
import Decimal from "decimal.js";
import type { FieldTypeDefinition } from "./types";
import { formatWithThousands, isEmptyValue } from "./shared";

const moneyLike = z
  .union([z.string(), z.number()])
  .refine((v) => {
    try {
      new Decimal(v);
      return true;
    } catch {
      return false;
    }
  }, "Must be a valid amount");

export const moneyFieldType: FieldTypeDefinition = {
  key: "money",
  label: "Money",
  buildZod(field) {
    return field.required ? moneyLike : moneyLike.nullable().optional();
  },
  coerce(value) {
    // Firestore has no arbitrary-precision decimal type (only float64), so
    // unlike the Postgres NUMERIC(18,2) version of this field, exact
    // precision isn't achievable here — stored as a plain number (rounded to
    // 2dp) so range queries/sort work natively. Fine without an arithmetic
    // engine; would need string storage + in-memory sort if that changes.
    return isEmptyValue(value) ? null : Number(new Decimal(value as Decimal.Value).toFixed(2));
  },
  defaultWidget: "input-money",
  gridCell(value) {
    return { display: formatWithThousands(value, 2), align: "right" };
  },
  filterOperators: ["eq", "gt", "gte", "lt", "lte", "isEmpty", "isNotEmpty"],
};
