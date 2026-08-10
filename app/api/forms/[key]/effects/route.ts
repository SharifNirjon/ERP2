import { NextResponse } from "next/server";
import { getFormByKey, listEffects, createEffect } from "@/lib/services/form-service";
import { apiError } from "@/lib/api/respond";

type Ctx = { params: Promise<{ key: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { key } = await params;
    const form = await getFormByKey(key);
    if (!form) return NextResponse.json({ error: "Form not found." }, { status: 404 });
    const effects = await listEffects(form.id);
    return NextResponse.json({ effects });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { key } = await params;
    const form = await getFormByKey(key);
    if (!form) return NextResponse.json({ error: "Form not found." }, { status: 404 });
    const body = await req.json();
    const created = await createEffect(form.id, body);
    return NextResponse.json({ effect: created }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
