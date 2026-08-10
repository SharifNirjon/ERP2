import { NextResponse, type NextRequest } from "next/server";
import { listTransactions, type TransactionFilter } from "@/lib/services/transaction-service";
import { apiError } from "@/lib/api/respond";
import type { FilterOperator } from "@/lib/field-types";

export async function GET(req: NextRequest) {
  try {
    const url = req.nextUrl;
    const search = url.searchParams.get("search") ?? undefined;
    const page = Number(url.searchParams.get("page") ?? "1");
    const pageSize = Number(url.searchParams.get("pageSize") ?? "50");
    const filtersRaw = url.searchParams.get("filters");
    const filters: TransactionFilter[] | undefined = filtersRaw
      ? (JSON.parse(filtersRaw) as { key: string; operator: FilterOperator; value?: string }[])
      : undefined;

    const result = await listTransactions({ search, page, pageSize, filters });
    return NextResponse.json(result);
  } catch (err) {
    return apiError(err);
  }
}
