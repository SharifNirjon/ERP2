import { z } from "zod";
import type { FieldTypeDefinition } from "./types";
import { isEmptyValue } from "./shared";

const emailValue = z.string().email("Must be a valid email address");

export const emailFieldType: FieldTypeDefinition = {
  key: "email",
  label: "Email",
  buildZod(field) {
    return field.required ? emailValue : emailValue.optional().or(z.literal(""));
  },
  coerce(value) {
    return isEmptyValue(value) ? null : String(value).trim().toLowerCase();
  },
  defaultWidget: "input-email",
  gridCell(value) {
    return { display: isEmptyValue(value) ? "" : String(value), align: "left" };
  },
  filterOperators: ["eq", "contains", "isEmpty", "isNotEmpty"],
};
