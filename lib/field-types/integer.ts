import { z } from "zod";
import type { FieldTypeDefinition } from "./types";
import { isEmptyValue } from "./shared";

export const integerFieldType: FieldTypeDefinition = {
  key: "integer",
  label: "Integer",
  buildZod(field) {
    let schema = z.coerce.number().int();
    if (field.min) schema = schema.min(Number(field.min));
    if (field.max) schema = schema.max(Number(field.max));
    return field.required ? schema : schema.nullable().optional();
  },
  coerce(value) {
    return isEmptyValue(value) ? null : Math.trunc(Number(value));
  },
  defaultWidget: "input-number",
  gridCell(value) {
    return { display: isEmptyValue(value) ? "" : String(value), align: "right" };
  },
  filterOperators: ["eq", "neq", "gt", "gte", "lt", "lte", "isEmpty", "isNotEmpty"],
};
