import { z } from "zod";
import type { FieldTypeDefinition } from "./types";
import { isEmptyValue } from "./shared";

// v1 stores a URL/path reference only; upload wiring is out of scope for this session.
const fileValue = z.string().url("Must be a valid file URL");

export const fileFieldType: FieldTypeDefinition = {
  key: "file",
  label: "File",
  buildZod(field) {
    return field.required ? fileValue : fileValue.optional().or(z.literal(""));
  },
  coerce(value) {
    return isEmptyValue(value) ? null : String(value);
  },
  defaultWidget: "input-file-url",
  gridCell(value) {
    if (isEmptyValue(value)) return { display: "", align: "left" };
    const str = String(value);
    return { display: str.split("/").pop() ?? str, align: "left" };
  },
  filterOperators: ["isEmpty", "isNotEmpty"],
};
