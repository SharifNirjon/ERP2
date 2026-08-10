import { z } from "zod";
import type { FieldTypeDefinition } from "./types";

const looseBoolean = z
  .union([z.boolean(), z.string(), z.number()])
  .transform((v) => (typeof v === "string" ? v !== "false" && v !== "0" && v !== "" : Boolean(v)));

export const booleanFieldType: FieldTypeDefinition = {
  key: "boolean",
  label: "Boolean",
  buildZod() {
    return looseBoolean;
  },
  coerce(value) {
    if (typeof value === "string") return value !== "false" && value !== "0" && value !== "";
    return Boolean(value);
  },
  defaultWidget: "checkbox",
  gridCell(value) {
    return { display: value ? "Yes" : "No", align: "center" };
  },
  filterOperators: ["eq"],
};
