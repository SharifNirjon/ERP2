import { NextResponse, type NextRequest } from "next/server";
import { listReports, createReport } from "@/lib/services/report-service";
import { apiError } from "@/lib/api/respond";

export async function GET() {
  try {
    const reports = await listReports();
    return NextResponse.json({ reports });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const created = await createReport(body);
    return NextResponse.json({ report: created }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
