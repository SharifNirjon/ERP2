"use server";

import { listTransactions, type ListTransactionsOptions } from "@/lib/services/transaction-service";
import { runAction } from "@/lib/api/run-action";

export async function listTransactionsAction(options: ListTransactionsOptions) {
  return runAction(() => listTransactions(options));
}
