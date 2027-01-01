import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { can, type Action, type Grant, type Resource } from "@/lib/permissions";
import type { Role } from "@/generated/prisma/client";
import { MODULE_FOR_RESOURCE, parseModules } from "@/lib/plans";

export const SESSION_COOKIE = "lalvexa_session";
export const CHALLENGE_COOKIE = "lalvexa_2fa";
const SESSION_DAYS = 7;

export type SessionUser = {
  id: string;
  clinicId: string | null;
  clientId: string | null;
  email: string;
  fullName: string;
  role: Role;
  clinicName: string;
  clinicCity: string;
  totpEnabled: boolean;
  modules: string[];
  grants: Grant[];
  sessionId: string;
  sessionExpiresAt: string;
};

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function hashOpaqueToken(token: string) {
  return hashToken(token);
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, passwordHash: string) {
  return bcrypt.compare(password, passwordHash);
}

export async function createSession(userId: string, meta?: { ip?: string; userAgent?: string }) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt,
      ip: meta?.ip,
      userAgent: meta?.userAgent,
    },
  });
  return { token, expiresAt };
}

export async function destroySession(token: string | undefined) {
  if (!token) return;
  await prisma.session.updateMany({
    where: { tokenHash: hashToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: {
        include: {
          clinic: true,
          grants: true,
        },
      },
    },
  });

  if (
    !session ||
    session.revokedAt ||
    session.expiresAt < new Date() ||
    !session.user.active ||
    (session.user.clinic && !session.user.clinic.active)
  ) {
    return null;
  }

  if (Date.now() - session.lastSeenAt.getTime() > 5 * 60 * 1000) {
    await prisma.session.update({
      where: { id: session.id },
      data: { lastSeenAt: new Date() },
    }).catch(() => undefined);
  }

  return {
    id: session.user.id,
    clinicId: session.user.clinicId,
    clientId: session.user.clientId,
    email: session.user.email,
    fullName: session.user.fullName,
    role: session.user.role,
    clinicName: session.user.clinic?.name ?? "LalVexa VetPet",
    clinicCity: session.user.clinic?.city ?? "",
    totpEnabled: session.user.totpEnabled,
    modules: session.user.clinic ? parseModules(session.user.clinic.modules) : [],
    grants: session.user.grants.map((grant) => ({
      resource: grant.resource,
      action: grant.action,
      allowed: grant.allowed,
    })),
    sessionId: session.id,
    sessionExpiresAt: session.expiresAt.toISOString(),
  };
}

export function homePath(user: Pick<SessionUser, "role">) {
  if (user.role === "SUPER_ADMIN") return "/platforma";
  if (user.role === "PET_OWNER") return "/portali";
  if (user.role === "FINANCE") return "/faturat";
  if (user.role === "LAB_TECH") return "/laboratori";
  if (user.role === "PHARMACIST") return "/farmacia";
  return "/paneli";
}

export async function requireUser() {
  const user = await getSessionUser();
  if (!user) redirect("/");
  return user;
}

export async function requireClinicUser() {
  const user = await requireUser();
  if (user.role === "SUPER_ADMIN") redirect("/platforma");
  if (user.role === "PET_OWNER") redirect("/portali");
  if (!user.clinicId) redirect("/");
  return user as SessionUser & { clinicId: string };
}

export function userCan(user: SessionUser, resource: Resource, action: Action) {
  return can(user.role, resource, action, user.grants);
}

export async function requireAccess(resource: Resource, action: Action) {
  const user = await requireClinicUser();
  if (!userCan(user, resource, action)) return null;
  const needed = MODULE_FOR_RESOURCE[resource];
  if (needed && !user.modules.includes(needed)) return null;
  return user;
}

export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    expires: expiresAt,
  };
}

export function patientScope(user: SessionUser) {
  if (!user.clinicId) return { clinicId: "__none__" };
  if (user.role === "PET_OWNER") {
    return { clinicId: user.clinicId, clientId: user.clientId ?? "__none__" };
  }
  return { clinicId: user.clinicId };
}
