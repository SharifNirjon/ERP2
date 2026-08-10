import { z } from "zod";
import type { FieldTypeDefinition } from "./types";
import { isEmptyValue } from "./shared";

export const computedFieldType: FieldTypeDefinition = {
  key: "computed",
  label: "Computed (read-only)",
  serverAssigned: true,
  buildZod() {
    return z.any().optional();
  },
  coerce(value) {
    return isEmptyValue(value) ? null : value;
  },
  defaultWidget: "readonly",
  gridCell(value) {
    return { display: isEmptyValue(value) ? "" : String(value), align: "left" };
  },
  filterOperators: ["isEmpty", "isNotEmpty"],
};
