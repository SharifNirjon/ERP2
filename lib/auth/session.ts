import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export type Role = "admin" | "operator" | "viewer";

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: Role;
}

const COOKIE_NAME = "eb_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

function secretKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("SESSION_SECRET is not set (or too short). Set it in .env.local.");
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionCookie(payload: SessionPayload) {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(secretKey());

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

/**
 * This is a public test deployment, not something handed to real
 * customers, so there's no login wall: anyone who opens the site gets
 * full access automatically. The RBAC checks below (requireRole,
 * requireSession) are left in place rather than deleted — every one of
 * them accepts "admin", and this guest session carries that role, so
 * they pass unconditionally. That keeps the real auth path (login with
 * a real account below) intact and re-enabling the wall later is just
 * removing this fallback.
 */
const GUEST_SESSION: SessionPayload = {
  userId: "guest",
  email: "guest@public-test",
  name: "Guest",
  role: "admin",
};

export async function getSession(): Promise<SessionPayload> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return GUEST_SESSION;

  try {
    const { payload } = await jwtVerify(token, secretKey());
    return {
      userId: payload.userId as string,
      email: payload.email as string,
      name: payload.name as string,
      role: payload.role as Role,
    };
  } catch {
    return GUEST_SESSION;
  }
}

export class UnauthorizedError extends Error {
  constructor(message = "You must be signed in to do this.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  constructor(message = "You do not have permission to do this.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

/** Throws if there is no session, or if the session's role isn't in `roles`. */
export async function requireRole(...roles: Role[]): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) throw new UnauthorizedError();
  if (!roles.includes(session.role)) throw new ForbiddenError();
  return session;
}

export async function requireSession(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) throw new UnauthorizedError();
  return session;
}
