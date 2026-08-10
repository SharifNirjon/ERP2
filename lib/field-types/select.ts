import { z } from "zod";
import type { FieldTypeDefinition } from "./types";
import { isEmptyValue, optionList } from "./shared";

export const selectFieldType: FieldTypeDefinition = {
  key: "select",
  label: "Select",
  needsOptions: true,
  buildZod(field) {
    const options = optionList(field);
    const schema = z.string().refine((v) => options.includes(v), "Not a valid option");
    return field.required ? schema : schema.nullable().optional().or(z.literal(""));
  },
  coerce(value) {
    return isEmptyValue(value) ? null : String(value);
  },
  defaultWidget: "select",
  gridCell(value) {
    return { display: isEmptyValue(value) ? "" : String(value), align: "left" };
  },
  filterOperators: ["eq", "neq", "isEmpty", "isNotEmpty"],
};
