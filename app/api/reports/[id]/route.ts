import { NextResponse } from "next/server";
import { getReportById, deleteReport } from "@/lib/services/report-service";
import { apiError } from "@/lib/api/respond";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const report = await getReportById(id);
    if (!report) return NextResponse.json({ error: "Report not found." }, { status: 404 });
    return NextResponse.json({ report });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    await deleteReport(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
