import Link from "next/link";
import { listReports } from "@/lib/services/report-service";
import { listEntities } from "@/lib/services/entity-service";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowRight } from "lucide-react";

export default async function ReportsPage() {
  const [reports, entities] = await Promise.all([listReports(), listEntities()]);
  const entityName = (id: string | null) => entities.find((e) => e.id === id)?.name ?? "—";

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Reports</h1>
        <p className="text-sm text-muted-foreground">
          Reports are saved filters — browse transactions or any entity&apos;s records, then save the filter under a name.
        </p>
      </div>

      <Link href="/reports/transactions">
        <Card className="transition-colors hover:border-primary">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>All Transactions</CardTitle>
              <CardDescription>Every stock/balance change ever posted, filterable.</CardDescription>
            </div>
            <ArrowRight className="size-4 text-muted-foreground" />
          </CardHeader>
        </Card>
      </Link>

      <div>
        <h2 className="mb-2 text-sm font-medium text-muted-foreground">Saved reports</h2>
        {reports.length === 0 ? (
          <div className="rounded-lg border border-dashed p-12 text-center text-sm text-muted-foreground">
            No saved reports yet. Filter Transactions or any Entity&apos;s records, then &quot;Save as report&quot;.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {reports.map((r) => (
              <Link key={r.id} href={`/reports/${r.id}`}>
                <Card className="h-full transition-colors hover:border-primary">
                  <CardHeader>
                    <CardTitle>{r.name}</CardTitle>
                    <CardDescription>
                      {r.sourceType === "transactions" ? "Transactions" : entityName(r.sourceEntityId)}
                      {r.filters.length > 0 ? ` · ${r.filters.length} filter${r.filters.length === 1 ? "" : "s"}` : ""}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
