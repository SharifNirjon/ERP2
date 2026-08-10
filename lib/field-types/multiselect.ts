import { z } from "zod";
import type { FieldTypeDefinition } from "./types";
import { optionList } from "./shared";

export const multiselectFieldType: FieldTypeDefinition = {
  key: "multiselect",
  label: "Multi-select",
  needsOptions: true,
  buildZod(field) {
    const options = optionList(field);
    const schema = z.array(z.string().refine((v) => options.includes(v), "Not a valid option"));
    return field.required ? schema.min(1, `${field.label} is required`) : schema.optional();
  },
  coerce(value) {
    return Array.isArray(value) ? value.map(String) : [];
  },
  defaultWidget: "multiselect",
  gridCell(value) {
    return { display: Array.isArray(value) ? value.join(", ") : "", align: "left" };
  },
  filterOperators: ["contains", "isEmpty", "isNotEmpty"],
};
