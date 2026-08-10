import type { z } from "zod";

export interface FieldMeta {
  id: string;
  key: string;
  label: string;
  dataType: string;
  required: boolean;
  isUnique: boolean;
  defaultValue: unknown;
  options: unknown;
  refEntityId: string | null;
  refDisplayFieldId: string | null;
  numericScale: number | null;
  min: string | null;
  max: string | null;
  regex: string | null;
}

export type FilterOperator =
  | "eq"
  | "neq"
  | "contains"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "isEmpty"
  | "isNotEmpty";

export interface GridCellInfo {
  display: string;
  align: "left" | "right" | "center";
}

export interface FieldTypeDefinition {
  key: string;
  label: string;
  /** Builds the Zod validator for one field value. Used identically on client and server. */
  buildZod(field: FieldMeta): z.ZodTypeAny;
  /** Coerces a validated value into its canonical storable (JSON-safe) form. */
  coerce(value: unknown, field: FieldMeta): unknown;
  defaultWidget: string;
  gridCell(value: unknown, field: FieldMeta): GridCellInfo;
  filterOperators: FilterOperator[];
  needsOptions?: boolean;
  needsReference?: boolean;
  /** True if the value is assigned by the server and never edited directly (autonumber, computed). */
  serverAssigned?: boolean;
}
