import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { assertSameOrigin } from "@/lib/csrf";
import { prisma } from "@/lib/prisma";
import { notifyOwner } from "@/lib/notify";

const schema = z.object({ body: z.string().min(2).max(1000) });

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await authorize("clients", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || auth.user.role === "PET_OWNER") {
    return NextResponse.json({ error: "Nuk ke leje." }, { status: 403 });
  }
  const { id } = await context.params;
  const client = await prisma.client.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!client) return NextResponse.json({ error: "Pronari nuk u gjet." }, { status: 404 });
  const messages = await prisma.ownerMessage.findMany({
    where: { clinicId: auth.user.clinicId, clientId: client.id },
    orderBy: { createdAt: "asc" },
    take: 100,
  });
  return NextResponse.json({ messages });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clients", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || auth.user.role === "PET_OWNER") {
    return NextResponse.json({ error: "Nuk ke leje." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Mesazhi është bosh." }, { status: 400 });
  const { id } = await context.params;
  const client = await prisma.client.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!client) return NextResponse.json({ error: "Pronari nuk u gjet." }, { status: 404 });

  const message = await prisma.ownerMessage.create({
    data: {
      clinicId: auth.user.clinicId,
      clientId: client.id,
      authorId: auth.user.id,
      fromOwner: false,
      body: parsed.data.body.trim(),
    },
  });
  const owner = await prisma.user.findFirst({
    where: { clinicId: auth.user.clinicId, clientId: client.id, role: "PET_OWNER" },
  });
  await notifyOwner({
    clinicId: auth.user.clinicId,
    userId: owner?.id,
    email: client.email,
    phone: client.phone,
    title: "Mesazh nga klinika",
    body: parsed.data.body.trim().slice(0, 140),
    href: "/portali/mesazhet",
  });
  return NextResponse.json({ message });
}
