import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin } from "@/lib/csrf";
import { requireOwnerApi } from "@/lib/portal";
import { prisma } from "@/lib/prisma";
import { notifyClinicStaff } from "@/lib/notify";

const schema = z.object({ body: z.string().min(2).max(1000) });

export async function GET() {
  const auth = await requireOwnerApi();
  if ("response" in auth) return auth.response;
  const messages = await prisma.ownerMessage.findMany({
    where: { clinicId: auth.user.clinicId, clientId: auth.user.clientId },
    orderBy: { createdAt: "asc" },
    take: 100,
  });
  await prisma.ownerMessage.updateMany({
    where: { clinicId: auth.user.clinicId, clientId: auth.user.clientId, fromOwner: false, readAt: null },
    data: { readAt: new Date() },
  });
  return NextResponse.json({ messages });
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await requireOwnerApi();
  if ("response" in auth) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Mesazhi është bosh." }, { status: 400 });

  const message = await prisma.ownerMessage.create({
    data: {
      clinicId: auth.user.clinicId,
      clientId: auth.user.clientId,
      authorId: auth.user.id,
      fromOwner: true,
      body: parsed.data.body.trim(),
    },
  });
  await notifyClinicStaff(auth.user.clinicId, "Mesazh nga pronari", parsed.data.body.trim().slice(0, 140), "/klientet");
  return NextResponse.json({ message });
}
