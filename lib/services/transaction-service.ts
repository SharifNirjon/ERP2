import "server-only";
import type { Query, DocumentData } from "firebase-admin/firestore";
import { db } from "@/db/firestore";
import { COLLECTIONS, type TransactionDoc } from "@/db/types";
import { requireSession } from "@/lib/auth/session";
import type { FilterOperator } from "@/lib/field-types";

export interface TransactionFilter {
  key: string;
  operator: FilterOperator;
  value?: string;
}

export interface ListTransactionsOptions {
  search?: string;
  filters?: TransactionFilter[];
  page?: number;
  pageSize?: number;
}

export interface ListTransactionsResult {
  rows: TransactionDoc[];
  total: number;
  page: number;
  pageSize: number;
}

const FIRESTORE_OPS: Partial<Record<FilterOperator, FirebaseFirestore.WhereFilterOp>> = {
  eq: "==",
  neq: "!=",
  gt: ">",
  gte: ">=",
  lt: "<",
  lte: "<=",
};
const RANGE_OPS: FilterOperator[] = ["gt", "gte", "lt", "lte"];
const NUMERIC_KEYS = ["amount", "balanceAfter", "at"];

function matchesFilter(row: TransactionDoc, filter: TransactionFilter): boolean {
  const value = (row as unknown as Record<string, unknown>)[filter.key];
  switch (filter.operator) {
    case "neq":
      return String(value ?? "") !== filter.value;
    case "contains":
      return String(value ?? "").toLowerCase().includes((filter.value ?? "").toLowerCase());
    case "gt":
      return Number(value) > Number(filter.value);
    case "gte":
      return Number(value) >= Number(filter.value);
    case "lt":
      return Number(value) < Number(filter.value);
    case "lte":
      return Number(value) <= Number(filter.value);
    case "isEmpty":
      return value === null || value === undefined || value === "";
    case "isNotEmpty":
      return !(value === null || value === undefined || value === "");
    default:
      return true;
  }
}

/** Same one-range-filter-per-query + in-memory-fallback pattern as listRecords — see README for why. */
export async function listTransactions(options: ListTransactionsOptions = {}): Promise<ListTransactionsResult> {
  await requireSession();
  const page = options.page ?? 1;
  const pageSize = options.pageSize ?? 50;

  let query: Query<DocumentData> = db.collection(COLLECTIONS.transactions);

  let rangeFilterUsed = false;
  const leftoverFilters: TransactionFilter[] = [];
  for (const filter of options.filters ?? []) {
    const isRange = RANGE_OPS.includes(filter.operator);
    if (isRange && rangeFilterUsed) {
      leftoverFilters.push(filter);
      continue;
    }
    const op = FIRESTORE_OPS[filter.operator];
    if (!op) {
      leftoverFilters.push(filter);
      continue;
    }
    const value = NUMERIC_KEYS.includes(filter.key) && !Number.isNaN(Number(filter.value)) ? Number(filter.value) : filter.value;
    query = query.where(filter.key, op, value);
    if (isRange) rangeFilterUsed = true;
  }

  query = query.orderBy("at", "desc");

  const snap = await query.get();
  let rows = snap.docs.map((d) => d.data() as TransactionDoc);

  for (const filter of leftoverFilters) {
    rows = rows.filter((r) => matchesFilter(r, filter));
  }

  if (options.search) {
    const needle = options.search.toLowerCase();
    rows = rows.filter((r) => JSON.stringify(r).toLowerCase().includes(needle));
  }

  const total = rows.length;
  const paged = rows.slice((page - 1) * pageSize, page * pageSize);

  return { rows: paged, total, page, pageSize };
}
