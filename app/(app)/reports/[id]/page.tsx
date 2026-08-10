import Link from "next/link";
import { notFound } from "next/navigation";
import { getReportById } from "@/lib/services/report-service";
import { listTransactions, type TransactionFilter } from "@/lib/services/transaction-service";
import { getEntityById } from "@/lib/services/entity-service";
import { listFields } from "@/lib/services/field-service";
import { listRecords, type RecordFilter } from "@/lib/services/record-service";
import { getSession } from "@/lib/auth/session";
import { TransactionsView } from "@/components/reports/transactions-view";
import { RecordsGrid } from "@/components/records/records-grid";
import { DeleteReportButton } from "@/components/reports/delete-report-button";
import type { FilterOperator } from "@/lib/field-types";

export default async function SavedReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const report = await getReportById(id);
  if (!report) notFound();

  const filters = report.filters.map((f) => ({ key: f.key, operator: f.operator as FilterOperator, value: f.value }));

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div>
        <Link href="/reports" className="text-sm text-muted-foreground hover:underline">
          &larr; Reports
        </Link>
        <div className="mt-1 flex items-center justify-between">
          <h1 className="text-2xl font-semibold">{report.name}</h1>
          <DeleteReportButton reportId={report.id} name={report.name} />
        </div>
      </div>

      {report.sourceType === "transactions" ? (
        <TransactionResults search={report.search} filters={filters as TransactionFilter[]} />
      ) : (
        <EntityResults entityId={report.sourceEntityId!} search={report.search} filters={filters as RecordFilter[]} />
      )}
    </div>
  );
}

async function TransactionResults({ search, filters }: { search: string | null; filters: TransactionFilter[] }) {
  const result = await listTransactions({ page: 1, pageSize: 50, search: search ?? undefined, filters });
  return (
    <TransactionsView
      initialRows={result.rows}
      initialTotal={result.total}
      initialSearch={search ?? ""}
      initialFilters={filters}
    />
  );
}

async function EntityResults({ entityId, search, filters }: { entityId: string; search: string | null; filters: RecordFilter[] }) {
  const entity = await getEntityById(entityId);
  if (!entity) notFound();
  const [fields, result, session] = await Promise.all([
    listFields(entityId),
    listRecords(entityId, { page: 1, pageSize: 50, search: search ?? undefined, filters }),
    getSession(),
  ]);
  const canEdit = session?.role === "admin" || session?.role === "operator";

  return (
    <RecordsGrid
      entityKey={entity.key}
      entityId={entity.id}
      fields={fields}
      initialRows={result.rows}
      initialTotal={result.total}
      canEdit={canEdit}
      initialSearch={search ?? ""}
      initialFilters={filters}
    />
  );
}
