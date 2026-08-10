import { NextResponse, type NextRequest } from "next/server";
import { getEntityByKey } from "@/lib/services/entity-service";
import { listRecords, createRecord, type RecordFilter } from "@/lib/services/record-service";
import { apiError } from "@/lib/api/respond";
import type { FilterOperator } from "@/lib/field-types";

type Ctx = { params: Promise<{ key: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  try {
    const { key } = await params;
    const entity = await getEntityByKey(key);
    if (!entity) return NextResponse.json({ error: "Entity not found." }, { status: 404 });

    const url = req.nextUrl;
    const search = url.searchParams.get("search") ?? undefined;
    const page = Number(url.searchParams.get("page") ?? "1");
    const pageSize = Number(url.searchParams.get("pageSize") ?? "50");
    const filtersRaw = url.searchParams.get("filters");
    const filters: RecordFilter[] | undefined = filtersRaw
      ? (JSON.parse(filtersRaw) as { key: string; operator: FilterOperator; value?: string }[])
      : undefined;
    const sortKey = url.searchParams.get("sortKey") ?? undefined;
    const sortDir = url.searchParams.get("sortDir") === "desc" ? "desc" : url.searchParams.get("sortDir") === "asc" ? "asc" : undefined;

    const result = await listRecords(entity.id, { search, page, pageSize, filters, sortKey, sortDir });
    return NextResponse.json(result);
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    const { key } = await params;
    const entity = await getEntityByKey(key);
    if (!entity) return NextResponse.json({ error: "Entity not found." }, { status: 404 });
    const body = await req.json();
    const created = await createRecord(entity.id, body);
    return NextResponse.json({ record: created }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
