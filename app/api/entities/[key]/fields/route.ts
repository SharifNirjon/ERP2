import { NextResponse } from "next/server";
import { getEntityByKey } from "@/lib/services/entity-service";
import { listFields, createField } from "@/lib/services/field-service";
import { apiError } from "@/lib/api/respond";

type Ctx = { params: Promise<{ key: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { key } = await params;
    const entity = await getEntityByKey(key);
    if (!entity) return NextResponse.json({ error: "Entity not found." }, { status: 404 });
    const fields = await listFields(entity.id);
    return NextResponse.json({ fields });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { key } = await params;
    const entity = await getEntityByKey(key);
    if (!entity) return NextResponse.json({ error: "Entity not found." }, { status: 404 });
    const body = await req.json();
    const created = await createField(entity.id, body);
    return NextResponse.json({ field: created }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
