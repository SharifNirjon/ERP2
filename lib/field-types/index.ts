import type { FieldTypeDefinition } from "./types";
import { textFieldType } from "./text";
import { textareaFieldType } from "./textarea";
import { integerFieldType } from "./integer";
import { decimalFieldType } from "./decimal";
import { moneyFieldType } from "./money";
import { dateFieldType } from "./date";
import { datetimeFieldType } from "./datetime";
import { booleanFieldType } from "./boolean";
import { selectFieldType } from "./select";
import { multiselectFieldType } from "./multiselect";
import { referenceFieldType } from "./reference";
import { computedFieldType } from "./computed";
import { autonumberFieldType } from "./autonumber";
import { emailFieldType } from "./email";
import { phoneFieldType } from "./phone";
import { fileFieldType } from "./file";

const registry: FieldTypeDefinition[] = [
  textFieldType,
  textareaFieldType,
  integerFieldType,
  decimalFieldType,
  moneyFieldType,
  dateFieldType,
  datetimeFieldType,
  booleanFieldType,
  selectFieldType,
  multiselectFieldType,
  referenceFieldType,
  computedFieldType,
  autonumberFieldType,
  emailFieldType,
  phoneFieldType,
  fileFieldType,
];

const byKey = new Map(registry.map((t) => [t.key, t]));

export function getFieldType(key: string): FieldTypeDefinition {
  const type = byKey.get(key);
  if (!type) throw new Error(`Unknown field data type: "${key}"`);
  return type;
}

export function listFieldTypes(): FieldTypeDefinition[] {
  return registry;
}

export type { FieldTypeDefinition, FieldMeta, GridCellInfo, FilterOperator } from "./types";
