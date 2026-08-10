import { NextResponse } from "next/server";
import { submitForm, type SubmitFormInput } from "@/lib/effects/run-form-effects";
import { apiError } from "@/lib/api/respond";

type Ctx = { params: Promise<{ key: string }> };

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { key } = await params;
    const body = (await req.json()) as SubmitFormInput;
    const result = await submitForm(key, body);
    return NextResponse.json(result);
  } catch (err) {
    return apiError(err);
  }
}
