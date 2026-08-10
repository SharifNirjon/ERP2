import { NextResponse } from "next/server";
import { deleteEffect } from "@/lib/services/form-service";
import { apiError } from "@/lib/api/respond";

type Ctx = { params: Promise<{ key: string; effectId: string }> };

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { effectId } = await params;
    await deleteEffect(effectId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
