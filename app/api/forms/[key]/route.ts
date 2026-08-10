import { NextResponse } from "next/server";
import { getFormByKey } from "@/lib/services/form-service";
import { submitForm } from "@/lib/effects/run-form-effects";
import { apiError } from "@/lib/api/respond";

type Ctx = { params: Promise<{ key: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { key } = await params;
    const form = await getFormByKey(key);
    if (!form) return NextResponse.json({ error: "Form not found." }, { status: 404 });
    return NextResponse.json({ form });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { key } = await params;
    const body = await req.json();
    const result = await submitForm(key, body);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
