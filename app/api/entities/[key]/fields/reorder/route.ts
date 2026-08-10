import { NextResponse } from "next/server";
import { getEntityByKey } from "@/lib/services/entity-service";
import { reorderFields } from "@/lib/services/field-service";
import { apiError } from "@/lib/api/respond";

type Ctx = { params: Promise<{ key: string }> };

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { key } = await params;
    const entity = await getEntityByKey(key);
    if (!entity) return NextResponse.json({ error: "Entity not found." }, { status: 404 });
    const { orderedFieldIds } = (await req.json()) as { orderedFieldIds: string[] };
    await reorderFields(entity.id, orderedFieldIds);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
