import { AppError } from "@/lib/errors";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/session";

/**
 * Wraps a Server Action body so unexpected errors (raw DrizzleQueryErrors,
 * TypeErrors, ...) never reach the client — Next.js forwards a thrown
 * Error's `.message` to the client verbatim for Server Actions, in both dev
 * and production, so anything not deliberately user-facing must be masked
 * here rather than left to leak SQL/internal detail.
 */
export async function runAction<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof AppError || err instanceof UnauthorizedError || err instanceof ForbiddenError) {
      throw err;
    }
    console.error(err);
    throw new AppError("Something went wrong. Please try again.");
  }
}
