"use client";

import { useCallback, useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { listTransactionsAction } from "@/app/actions/transactions";
import { FilterBar, type SimpleFilter, type FilterableField } from "@/components/shared/filter-bar";
import { SaveReportDialog } from "@/components/shared/save-report-dialog";
import type { TransactionDoc } from "@/db/types";

const FILTERABLE_FIELDS: FilterableField[] = [
  { key: "targetEntityName", label: "Entity", filterOperators: ["eq", "contains"] },
  { key: "targetRecordLabel", label: "Record", filterOperators: ["eq", "contains"] },
  { key: "fieldLabel", label: "Field", filterOperators: ["eq"] },
  { key: "direction", label: "Direction", filterOperators: ["eq"] },
  { key: "amount", label: "Amount", filterOperators: ["eq", "gt", "gte", "lt", "lte"] },
  { key: "formName", label: "Form", filterOperators: ["eq", "contains"] },
  { key: "at", label: "Date", filterOperators: ["gte", "lte"], inputType: "date" },
];

function formatDate(ms: number) {
  return new Date(ms).toLocaleString();
}

export function TransactionsView({
  initialRows,
  initialTotal,
  initialSearch = "",
  initialFilters = [],
}: {
  initialRows: TransactionDoc[];
  initialTotal: number;
  initialSearch?: string;
  initialFilters?: SimpleFilter[];
}) {
  const [rows, setRows] = useState(initialRows);
  const [total, setTotal] = useState(initialTotal);
  const [search, setSearch] = useState(initialSearch);
  const [filters, setFilters] = useState<SimpleFilter[]>(initialFilters);
  const [page, setPage] = useState(1);
  const pageSize = 50;
  const [loading, startTransition] = useTransition();

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  const refetch = useCallback((nextPage: number, nextSearch: string, nextFilters: SimpleFilter[]) => {
    startTransition(async () => {
      const result = await listTransactionsAction({ page: nextPage, pageSize, search: nextSearch || undefined, filters: nextFilters });
      setRows(result.rows);
      setTotal(result.total);
      setPage(nextPage);
    });
  }, []);

  function handleFiltersChange(next: SimpleFilter[]) {
    setFilters(next);
    refetch(1, search, next);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Input
          placeholder="Search..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && refetch(1, search, filters)}
          className="max-w-xs"
        />
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => refetch(1, search, filters)} disabled={loading}>
            Search
          </Button>
          <SaveReportDialog sourceType="transactions" search={search} filters={filters} />
        </div>
      </div>

      <FilterBar fields={FILTERABLE_FIELDS} filters={filters} onChange={handleFiltersChange} />

      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Form</TableHead>
              <TableHead>Entity</TableHead>
              <TableHead>Record</TableHead>
              <TableHead>Field</TableHead>
              <TableHead>Direction</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="text-right">Balance after</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground">
                  No transactions.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{formatDate(r.at)}</TableCell>
                  <TableCell>{r.formName}</TableCell>
                  <TableCell>{r.targetEntityName}</TableCell>
                  <TableCell>{r.targetRecordLabel}</TableCell>
                  <TableCell>{r.fieldLabel}</TableCell>
                  <TableCell>
                    <Badge variant={r.direction === "in" ? "default" : "secondary"}>{r.direction}</Badge>
                  </TableCell>
                  <TableCell className="text-right">{r.amount}</TableCell>
                  <TableCell className="text-right">{r.balanceAfter}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{total} total</span>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => refetch(page - 1, search, filters)}>
            Previous
          </Button>
          <span>
            Page {page} of {pageCount}
          </span>
          <Button variant="outline" size="sm" disabled={page >= pageCount || loading} onClick={() => refetch(page + 1, search, filters)}>
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
