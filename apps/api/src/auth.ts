import { SignJWT, jwtVerify } from "jose";
import { randomUUID } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { prisma } from "@twiggy/db";
import { AppError } from "@twiggy/shared";

const SESSION_COOKIE = "tg_session";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET?.trim() || "dev-only-change-in-production-twiggy-genie-secret-key-2026";
  return new TextEncoder().encode(secret);
}

export async function signAccessToken(params: {
  userId: string;
  isEvalUser?: boolean;
  expiresIn?: string;
}): Promise<string> {
  return new SignJWT({
    sub: params.userId,
    isEval: Boolean(params.isEvalUser),
    jti: randomUUID(),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(params.expiresIn ?? process.env.JWT_EXPIRES_IN ?? "7d")
    .sign(getJwtSecret());
}

export async function verifyAccessToken(token: string): Promise<{ userId: string; isEval: boolean }> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.sub || typeof payload.sub !== "string") {
      throw new AppError("UNAUTHORIZED", "Invalid token subject.", 401);
    }
    return { userId: payload.sub, isEval: Boolean(payload.isEval) };
  } catch {
    throw new AppError("UNAUTHORIZED", "Invalid or expired authentication token.", 401);
  }
}

export function extractTokenFromRequest(request: FastifyRequest): string | null {
  const auth = request.headers.authorization;
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    const token = auth.slice(7).trim();
    if (token) return token;
  }
  const cookieToken = request.cookies?.[SESSION_COOKIE];
  if (cookieToken) return cookieToken;
  return null;
}

export async function requireAuth(request: FastifyRequest): Promise<{
  userId: string;
  token: string;
  isEval: boolean;
}> {
  const token = extractTokenFromRequest(request);
  if (!token) {
    throw new AppError("UNAUTHORIZED", "Authentication required.", 401);
  }
  const verified = await verifyAccessToken(token);
  const user = await prisma.user.findUnique({
    where: { id: verified.userId },
    select: { id: true, isEvalUser: true },
  });
  if (!user) {
    throw new AppError("UNAUTHORIZED", "Authenticated user no longer exists.", 401);
  }
  return { userId: user.id, token, isEval: user.isEvalUser };
}

export async function optionalAuth(request: FastifyRequest): Promise<{ userId: string } | null> {
  const token = extractTokenFromRequest(request);
  if (!token) return null;
  try {
    const verified = await verifyAccessToken(token);
    return { userId: verified.userId };
  } catch {
    return null;
  }
}

export function setSessionCookie(reply: FastifyReply, token: string) {
  const isProd = process.env.NODE_ENV === "production";
  reply.setCookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: isProd ? "none" : "lax",
    secure: isProd,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearSessionCookie(reply: FastifyReply) {
  reply.clearCookie(SESSION_COOKIE, { path: "/" });
}
