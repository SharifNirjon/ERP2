/**
 * Thrown for expected, user-facing business-logic failures (validation,
 * "not found", constraint violations translated to readable text, etc).
 * Server Actions forward thrown Error messages to the client verbatim, and
 * so does apiError() for REST routes — so anything NOT an AppError (a raw
 * DrizzleQueryError, a TypeError, ...) must never be constructed with
 * DB/internal detail in its message, and callers should treat non-AppErrors
 * as unsafe to show to the user.
 */
export class AppError extends Error {}

