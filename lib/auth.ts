import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

const cookieName = "studynest_session";
const sessionDuration = 60 * 60 * 24 * 7;

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET must contain at least 32 characters.");
  return new TextEncoder().encode(secret);
}

export function authConfigurationError() {
  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) return "AUTH_SECRET must contain at least 32 characters.";
  return null;
}

export async function createSession(userId: string) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${sessionDuration}s`)
    .sign(getSecret());

  (await cookies()).set(cookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: sessionDuration
  });
}

export async function clearSession() {
  (await cookies()).set(cookieName, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export async function getCurrentUser() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  const configurationError = authConfigurationError();
  if (configurationError) throw new Error(configurationError);
  const secret = getSecret();

  let userId: string;
  try {
    const { payload } = await jwtVerify(token, secret);
    if (!payload.sub) return null;
    userId = payload.sub;
  } catch {
    return null;
  }

  return prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true } });
}
