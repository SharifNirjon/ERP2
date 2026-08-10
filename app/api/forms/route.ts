import { NextResponse, type NextRequest } from "next/server";
import { listForms, createForm } from "@/lib/services/form-service";
import { apiError } from "@/lib/api/respond";

export async function GET() {
  try {
    const forms = await listForms();
    return NextResponse.json({ forms });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const created = await createForm(body);
    return NextResponse.json({ form: created }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
