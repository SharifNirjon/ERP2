import Link from "next/link";
import { listTransactions } from "@/lib/services/transaction-service";
import { TransactionsView } from "@/components/reports/transactions-view";

export default async function TransactionsPage() {
  const result = await listTransactions({ page: 1, pageSize: 50 });

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div>
        <Link href="/reports" className="text-sm text-muted-foreground hover:underline">
          &larr; Reports
        </Link>
        <h1 className="mt-1 text-2xl font-semibold">All Transactions</h1>
      </div>
      <TransactionsView initialRows={result.rows} initialTotal={result.total} />
    </div>
  );
}
