import { NextResponse } from "next/server";
import { getRecord, updateRecord, softDeleteRecord } from "@/lib/services/record-service";
import { apiError } from "@/lib/api/respond";

type Ctx = { params: Promise<{ key: string; recordId: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { recordId } = await params;
    const record = await getRecord(recordId);
    if (!record) return NextResponse.json({ error: "Record not found." }, { status: 404 });
    return NextResponse.json({ record });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { recordId } = await params;
    const body = await req.json();
    const updated = await updateRecord(recordId, body);
    return NextResponse.json({ record: updated });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { recordId } = await params;
    await softDeleteRecord(recordId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
