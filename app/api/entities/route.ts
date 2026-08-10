import { NextResponse, type NextRequest } from "next/server";
import { listEntities, createEntity } from "@/lib/services/entity-service";
import { apiError } from "@/lib/api/respond";

export async function GET() {
  try {
    const entities = await listEntities();
    return NextResponse.json({ entities });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const created = await createEntity(body);
    return NextResponse.json({ entity: created }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
