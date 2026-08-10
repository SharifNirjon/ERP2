"use client";

import { useCallback, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  type ColumnDef,
} from "@tanstack/react-table";
import { Trash2, Download, Upload } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { listRecordsAction, deleteRecordAction, createRecordAction } from "@/app/actions/records";
import { InlineCell } from "@/components/records/inline-cell";
import { CreateRecordDialog } from "@/components/records/create-record-dialog";
import { getFieldType } from "@/lib/field-types";
import { parseCSV, toCSV } from "@/lib/csv";
import type { FieldDoc, RecordDoc } from "@/db/types";
import { FilterBar, type SimpleFilter } from "@/components/shared/filter-bar";
import { SaveReportDialog } from "@/components/shared/save-report-dialog";

export function RecordsGrid({
  entityKey,
  entityId,
  fields,
  initialRows,
  initialTotal,
  canEdit,
  initialSearch = "",
  initialFilters = [],
}: {
  entityKey: string;
  entityId: string;
  fields: FieldDoc[];
  initialRows: RecordDoc[];
  initialTotal: number;
  canEdit: boolean;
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
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  const refetch = useCallback(
    (nextPage: number, nextSearch: string, nextFilters: SimpleFilter[]) => {
      startTransition(async () => {
        const result = await listRecordsAction(entityId, { page: nextPage, pageSize, search: nextSearch || undefined, filters: nextFilters });
        setRows(result.rows);
        setTotal(result.total);
        setPage(nextPage);
      });
    },
    [entityId]
  );

  function handleFiltersChange(next: SimpleFilter[]) {
    setFilters(next);
    refetch(1, search, next);
  }

  const filterableFields = fields.map((f) => ({ key: f.key, label: f.label, filterOperators: getFieldType(f.dataType).filterOperators }));

  function updateRow(recordId: string, data: Record<string, unknown>) {
    setRows((prev) => prev.map((r) => (r.id === recordId ? { ...r, data } : r)));
  }

  async function handleDelete(recordId: string) {
    if (!window.confirm("Remove this record? It will be hidden but retained.")) return;
    try {
      await deleteRecordAction(entityKey, recordId);
      setRows((prev) => prev.filter((r) => r.id !== recordId));
      setTotal((t) => t - 1);
      toast.success("Record removed.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove record.");
    }
  }

  async function handleExport() {
    const result = await listRecordsAction(entityId, { page: 1, pageSize: 100000, search: search || undefined, filters });
    const header = fields.map((f) => f.label);
    const csvRows = [header, ...result.rows.map((r) => fields.map((f) => {
      const value = (r.data as Record<string, unknown>)[f.key];
      const cell = getFieldType(f.dataType).gridCell(value, {
        id: f.id, key: f.key, label: f.label, dataType: f.dataType, required: f.required, isUnique: f.isUnique,
        defaultValue: f.defaultValue, options: f.options, refEntityId: f.refEntityId, refDisplayFieldId: f.refDisplayFieldId,
        numericScale: f.numericScale, min: f.min, max: f.max, regex: f.regex,
      });
      return cell.display;
    }))];
    const blob = new Blob([toCSV(csvRows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${entityKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportFile(file: File) {
    const text = await file.text();
    const parsed = parseCSV(text);
    if (parsed.length < 2) {
      toast.error("CSV must have a header row and at least one data row.");
      return;
    }
    const [header, ...dataRows] = parsed;
    const editableFields = fields.filter((f) => f.dataType !== "autonumber" && f.dataType !== "computed");
    const colIndex = header.map((h) => editableFields.find((f) => f.label.toLowerCase() === h.trim().toLowerCase())?.key ?? null);

    let ok = 0;
    let failed = 0;
    for (const row of dataRows) {
      const values: Record<string, unknown> = {};
      colIndex.forEach((key, i) => {
        if (key && row[i] !== undefined && row[i] !== "") values[key] = row[i];
      });
      try {
        await createRecordAction(entityKey, entityId, values);
        ok++;
      } catch {
        failed++;
      }
    }
    toast[failed > 0 ? "warning" : "success"](`Imported ${ok} record${ok === 1 ? "" : "s"}${failed > 0 ? `, ${failed} failed` : ""}.`);
    refetch(1, search, filters);
    router.refresh();
  }

  const columns = useMemo<ColumnDef<RecordDoc>[]>(() => {
    const fieldCols: ColumnDef<RecordDoc>[] = fields.map((field) => ({
      id: field.key,
      header: field.label,
      cell: ({ row }) => (
        <InlineCell entityKey={entityKey} record={row.original} field={field} canEdit={canEdit} onSaved={(data) => updateRow(row.original.id, data)} />
      ),
    }));
    if (canEdit) {
      fieldCols.push({
        id: "__actions",
        header: "",
        cell: ({ row }) => (
          <Button variant="ghost" size="icon" onClick={() => handleDelete(row.original.id)} aria-label="Delete record">
            <Trash2 className="size-4" />
          </Button>
        ),
      });
    }
    return fieldCols;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fields, canEdit, entityKey]);

  const table = useReactTable({ data: rows, columns, getCoreRowModel: getCoreRowModel() });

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
          <Button variant="outline" onClick={handleExport}>
            <Download className="mr-1 size-4" /> Export
          </Button>
          <SaveReportDialog sourceType="entity" sourceEntityId={entityId} search={search} filters={filters} />
          {canEdit && (
            <>
              <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                <Upload className="mr-1 size-4" /> Import
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleImportFile(file);
                  e.target.value = "";
                }}
              />
              <CreateRecordDialog entityKey={entityKey} entityId={entityId} fields={fields} />
            </>
          )}
        </div>
      </div>

      <FilterBar fields={filterableFields} filters={filters} onChange={handleFiltersChange} />

      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((h) => (
                  <TableHead key={h.id}>{flexRender(h.column.columnDef.header, h.getContext())}</TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length} className="text-center text-muted-foreground">
                  No records.
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                  ))}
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
