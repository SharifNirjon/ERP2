import { NextResponse } from "next/server";
import { getFormByKey, publishForm, unpublishForm } from "@/lib/services/form-service";
import { apiError } from "@/lib/api/respond";

type Ctx = { params: Promise<{ key: string }> };

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { key } = await params;
    const form = await getFormByKey(key);
    if (!form) return NextResponse.json({ error: "Form not found." }, { status: 404 });
    const { action } = (await req.json().catch(() => ({ action: "publish" }))) as { action?: "publish" | "unpublish" };
    const updated = action === "unpublish" ? await unpublishForm(form.id) : await publishForm(form.id);
    return NextResponse.json({ form: updated });
  } catch (err) {
    return apiError(err);
  }
}
