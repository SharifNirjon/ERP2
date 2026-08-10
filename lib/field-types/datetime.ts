import { z } from "zod";
import type { FieldTypeDefinition } from "./types";
import { isEmptyValue } from "./shared";

const isoDatetime = z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Must be a valid datetime");

export const datetimeFieldType: FieldTypeDefinition = {
  key: "datetime",
  label: "Date & Time",
  buildZod(field) {
    return field.required ? isoDatetime : isoDatetime.nullable().optional().or(z.literal(""));
  },
  coerce(value) {
    return isEmptyValue(value) ? null : new Date(value as string).toISOString();
  },
  defaultWidget: "input-datetime",
  gridCell(value) {
    if (isEmptyValue(value)) return { display: "", align: "left" };
    return { display: new Date(value as string).toLocaleString(), align: "left" };
  },
  filterOperators: ["eq", "gt", "gte", "lt", "lte", "isEmpty", "isNotEmpty"],
};
