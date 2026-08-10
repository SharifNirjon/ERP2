import { NextResponse } from "next/server";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";

export function apiError(err: unknown): NextResponse {
  if (err instanceof UnauthorizedError) return NextResponse.json({ error: err.message }, { status: 401 });
  if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
  if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: 400 });

  // Anything else (a raw DrizzleQueryError, a TypeError, ...) is a bug, not a
  // validation failure — never forward its message to the client, since it
  // can contain SQL text, bind parameters, or file paths.
  console.error(err);
  return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}
