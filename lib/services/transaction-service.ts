import "server-only";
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

/**
 * The `at` field is a millisecond timestamp, but the UI's date filter takes
 * a plain "YYYY-MM-DD" value (a native HTML date input) — so a range filter
 * on it needs to compare against day boundaries, not parse the date string
 * as a number. `lte` in particular means "through the end of that day", not
 * its midnight instant, or a same-day transaction would be excluded.
 */
function dateBoundary(dateStr: string, edge: "start" | "end"): number {
  const start = new Date(`${dateStr}T00:00:00`).getTime();
  return edge === "start" ? start : start + 24 * 60 * 60 * 1000 - 1;
}

function matchesFilter(row: TransactionDoc, filter: TransactionFilter): boolean {
  const value = (row as unknown as Record<string, unknown>)[filter.key];
  const isDateField = filter.key === "at";
  switch (filter.operator) {
    case "eq":
      return String(value ?? "") === filter.value;
    case "neq":
      return String(value ?? "") !== filter.value;
    case "contains":
      return String(value ?? "").toLowerCase().includes((filter.value ?? "").toLowerCase());
    case "gt":
      return Number(value) > (isDateField && filter.value ? dateBoundary(filter.value, "end") : Number(filter.value));
    case "gte":
      return Number(value) >= (isDateField && filter.value ? dateBoundary(filter.value, "start") : Number(filter.value));
    case "lt":
      return Number(value) < (isDateField && filter.value ? dateBoundary(filter.value, "start") : Number(filter.value));
    case "lte":
      return Number(value) <= (isDateField && filter.value ? dateBoundary(filter.value, "end") : Number(filter.value));
    case "isEmpty":
      return value === null || value === undefined || value === "";
    case "isNotEmpty":
      return !(value === null || value === undefined || value === "");
    default:
      return true;
  }
}

/**
 * Same reasoning as listRecords: any Firestore-side filter combined with
 * the `at desc` ordering needs a composite index, and report filters are
 * user-defined at runtime so there's no fixed set to pre-declare. Fetches
 * the whole ledger unfiltered (a single collection scan, no where/orderBy)
 * and does every filter, search, and sort in memory. Fine for a small
 * business's transaction volume; would need a real query layer at scale.
 */
export async function listTransactions(options: ListTransactionsOptions = {}): Promise<ListTransactionsResult> {
  await requireSession();
  const page = options.page ?? 1;
  const pageSize = options.pageSize ?? 50;

  const snap = await db.collection(COLLECTIONS.transactions).get();
  let rows = snap.docs.map((d) => d.data() as TransactionDoc);

  for (const filter of options.filters ?? []) {
    rows = rows.filter((r) => matchesFilter(r, filter));
  }

  if (options.search) {
    const needle = options.search.toLowerCase();
    rows = rows.filter((r) => JSON.stringify(r).toLowerCase().includes(needle));
  }

  rows = rows.slice().sort((a, b) => b.at - a.at);

  const total = rows.length;
  const paged = rows.slice((page - 1) * pageSize, page * pageSize);

  return { rows: paged, total, page, pageSize };
}
