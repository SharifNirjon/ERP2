import { NextResponse } from "next/server";
import { updateField, softDeleteField } from "@/lib/services/field-service";
import { apiError } from "@/lib/api/respond";

type Ctx = { params: Promise<{ key: string; fieldId: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { fieldId } = await params;
    const body = await req.json();
    const updated = await updateField(fieldId, body);
    return NextResponse.json({ field: updated });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { fieldId } = await params;
    await softDeleteField(fieldId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
