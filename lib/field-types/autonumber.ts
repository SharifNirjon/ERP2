import { z } from "zod";
import type { FieldTypeDefinition } from "./types";
import { isEmptyValue } from "./shared";

export const autonumberFieldType: FieldTypeDefinition = {
  key: "autonumber",
  label: "Auto Number (read-only)",
  serverAssigned: true,
  buildZod() {
    return z.coerce.number().int().optional();
  },
  coerce(value) {
    return isEmptyValue(value) ? null : Math.trunc(Number(value));
  },
  defaultWidget: "readonly",
  gridCell(value) {
    return { display: isEmptyValue(value) ? "" : String(value), align: "right" };
  },
  filterOperators: ["eq", "gt", "gte", "lt", "lte"],
};
