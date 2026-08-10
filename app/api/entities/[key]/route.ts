import { NextResponse } from "next/server";
import { getEntityByKey, updateEntity } from "@/lib/services/entity-service";
import { apiError } from "@/lib/api/respond";

type Ctx = { params: Promise<{ key: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { key } = await params;
    const entity = await getEntityByKey(key);
    if (!entity) return NextResponse.json({ error: "Entity not found." }, { status: 404 });
    return NextResponse.json({ entity });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { key } = await params;
    const entity = await getEntityByKey(key);
    if (!entity) return NextResponse.json({ error: "Entity not found." }, { status: 404 });
    const body = await req.json();
    const updated = await updateEntity(entity.id, body);
    return NextResponse.json({ entity: updated });
  } catch (err) {
    return apiError(err);
  }
}
