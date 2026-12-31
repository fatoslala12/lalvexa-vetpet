import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { assertSameOrigin } from "@/lib/csrf";
import { hashOpaqueToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { notifyOwner } from "@/lib/notify";

const schema = z.object({ clientId: z.string().min(1) });

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clients", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || auth.user.role === "PET_OWNER") {
    return NextResponse.json({ error: "Nuk ke leje për këtë veprim." }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pronari mungon." }, { status: 400 });

  const client = await prisma.client.findFirst({
    where: { id: parsed.data.clientId, clinicId: auth.user.clinicId },
  });
  if (!client) return NextResponse.json({ error: "Pronari nuk u gjet." }, { status: 404 });
  if (!client.email) return NextResponse.json({ error: "Pronari duhet të ketë email për ftesën." }, { status: 400 });

  const token = randomBytes(32).toString("hex");
  await prisma.ownerInvite.updateMany({
    where: { clinicId: client.clinicId, clientId: client.id, acceptedAt: null },
    data: { expiresAt: new Date() },
  });
  await prisma.ownerInvite.create({
    data: {
      clinicId: client.clinicId,
      clientId: client.id,
      email: client.email.toLowerCase(),
      tokenHash: hashOpaqueToken(token),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdById: auth.user.id,
    },
  });

  const link = `/ftesa/${token}`;
  await notifyOwner({
    clinicId: client.clinicId,
    email: client.email,
    phone: client.phone,
    title: "Ftesë për portalin",
    body: `Hap lidhjen e ftesës për të hyrë në portalin e ${client.fullName}.`,
    href: link,
  });
  await writeAudit({
    clinicId: client.clinicId,
    actorId: auth.user.id,
    action: "CREATE",
    resource: "clients",
    resourceId: client.id,
    meta: { invite: true },
  });

  return NextResponse.json({ ok: true, link });
}
