import { z } from "zod";
import type { FieldTypeDefinition } from "./types";
import { isEmptyValue } from "./shared";

export const textareaFieldType: FieldTypeDefinition = {
  key: "textarea",
  label: "Text Area",
  buildZod(field) {
    let schema = z.string();
    if (field.min) schema = schema.min(Number(field.min));
    if (field.max) schema = schema.max(Number(field.max));
    return field.required ? schema.min(1, `${field.label} is required`) : schema.optional().or(z.literal(""));
  },
  coerce(value) {
    return isEmptyValue(value) ? null : String(value);
  },
  defaultWidget: "textarea",
  gridCell(value) {
    const display = isEmptyValue(value) ? "" : String(value);
    return { display: display.length > 80 ? display.slice(0, 77) + "..." : display, align: "left" };
  },
  filterOperators: ["contains", "isEmpty", "isNotEmpty"],
};
