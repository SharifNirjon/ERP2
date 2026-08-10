import { z } from "zod";
import type { FieldTypeDefinition } from "./types";
import { isEmptyValue } from "./shared";

export const textFieldType: FieldTypeDefinition = {
  key: "text",
  label: "Text",
  buildZod(field) {
    let schema = z.string();
    if (field.min) schema = schema.min(Number(field.min));
    if (field.max) schema = schema.max(Number(field.max));
    if (field.regex) schema = schema.regex(new RegExp(field.regex));
    return field.required ? schema.min(1, `${field.label} is required`) : schema.optional().or(z.literal(""));
  },
  coerce(value) {
    return isEmptyValue(value) ? null : String(value);
  },
  defaultWidget: "input",
  gridCell(value) {
    return { display: isEmptyValue(value) ? "" : String(value), align: "left" };
  },
  filterOperators: ["eq", "contains", "isEmpty", "isNotEmpty"],
};
