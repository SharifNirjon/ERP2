import { z } from "zod";
import type { FieldTypeDefinition } from "./types";
import { isEmptyValue } from "./shared";

const phoneValue = z.string().regex(/^[+0-9()\-.\s]{6,20}$/, "Must be a valid phone number");

export const phoneFieldType: FieldTypeDefinition = {
  key: "phone",
  label: "Phone",
  buildZod(field) {
    return field.required ? phoneValue : phoneValue.optional().or(z.literal(""));
  },
  coerce(value) {
    return isEmptyValue(value) ? null : String(value).trim();
  },
  defaultWidget: "input",
  gridCell(value) {
    return { display: isEmptyValue(value) ? "" : String(value), align: "left" };
  },
  filterOperators: ["eq", "contains", "isEmpty", "isNotEmpty"],
};
