import { z } from "zod";
import type { FieldTypeDefinition } from "./types";
import { isEmptyValue } from "./shared";

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Must be a date (YYYY-MM-DD)");

export const dateFieldType: FieldTypeDefinition = {
  key: "date",
  label: "Date",
  buildZod(field) {
    return field.required ? dateOnly : dateOnly.nullable().optional().or(z.literal(""));
  },
  coerce(value) {
    return isEmptyValue(value) ? null : String(value).slice(0, 10);
  },
  defaultWidget: "input-date",
  gridCell(value) {
    return { display: isEmptyValue(value) ? "" : String(value), align: "left" };
  },
  filterOperators: ["eq", "gt", "gte", "lt", "lte", "isEmpty", "isNotEmpty"],
};
