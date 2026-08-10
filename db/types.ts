export const COLLECTIONS = {
  users: "users",
  entities: "entities",
  fields: "fields",
  records: "records",
  uniqueLookups: "unique_lookups",
  counters: "counters",
  forms: "forms",
  formEffects: "form_effects",
  transactions: "transactions",
  reports: "reports",
} as const;

export type Role = "admin" | "operator" | "viewer";

export interface UserDoc {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: Role;
  createdAt: number;
}

export interface EntityDoc {
  id: string;
  key: string;
  name: string;
  description: string | null;
  icon: string | null;
  isSystem: boolean;
  createdAt: number;
  /**
   * Denormalized count of active (non-deleted) records, maintained by
   * createRecord/softDeleteRecord. Avoids running one COUNT query per
   * entity on every Entities page load — Firestore has no GROUP BY, so
   * without this the page did N extra round-trips for N entities.
   * Missing/undefined on older docs — treat as 0.
   */
  recordCount?: number;
}

export interface FieldDoc {
  id: string;
  entityId: string;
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
  sortOrder: number;
  isSystem: boolean;
  deletedAt: number | null;
}

export interface RecordDoc {
  id: string;
  entityId: string;
  data: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
  createdBy: string | null;
  deletedAt: number | null;
}

export interface FormDoc {
  id: string;
  key: string;
  name: string;
  entityId: string;
  /** Optional repeating "line items" section, bound to a child entity that
   * references the primary entity back via `lineItemsRefFieldKey`. */
  lineItemsEntityId: string | null;
  lineItemsRefFieldKey: string | null;
  status: "draft" | "published";
  version: number;
  createdAt: number;
}

export interface EffectSelector {
  scope: "form" | "line";
  /** increment/decrement: which reference field on the line entity to follow to find the target record. */
  followRefFieldKey?: string;
  /** increment/decrement: which numeric field (line, or form for scope="form") supplies the amount. */
  sourceFieldKey?: string;
  /** validate: which field (line or form scope) to check. */
  fieldKey?: string;
  operator?: "gt" | "gte" | "lt" | "lte" | "eq";
  value?: number;
  message?: string;
}

export interface FormEffectDoc {
  id: string;
  formId: string;
  sortOrder: number;
  effectType: "increment" | "decrement" | "validate";
  targetEntityId: string | null;
  targetFieldId: string | null;
  selector: EffectSelector;
}

/**
 * One row per increment/decrement effect that actually fired. Written
 * automatically in the same transaction as the record writes — there's no
 * separate "post transaction" effect to configure, so every stock/balance
 * change is inherently auditable without extra setup.
 */
export interface TransactionDoc {
  id: string;
  at: number;
  formId: string;
  formName: string;
  sourceRecordId: string;
  sourceLabel: string;
  targetEntityId: string;
  targetEntityName: string;
  targetRecordId: string;
  targetRecordLabel: string;
  fieldKey: string;
  fieldLabel: string;
  direction: "in" | "out";
  amount: number;
  balanceAfter: number;
  createdBy: string | null;
  createdAt: number;
}

export interface ReportFilter {
  key: string;
  operator: string;
  value?: string;
}

/** A saved filter set — either against one entity's records, or against the transaction ledger. */
export interface ReportDoc {
  id: string;
  name: string;
  sourceType: "transactions" | "entity";
  /** Set only when sourceType is "entity". */
  sourceEntityId: string | null;
  search: string | null;
  filters: ReportFilter[];
  createdBy: string | null;
  createdAt: number;
}
