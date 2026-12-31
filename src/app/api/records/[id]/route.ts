import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { getSessionUser, userCan } from "@/lib/auth";

const schema = z.object({
  title: z.string().min(2).max(120),
  body: z.string().min(2).max(4000),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Ndryshimi është i paplotë." }, { status: 400 });

  const existing = await prisma.medicalRecord.findFirst({
    where: { id, clinicId: auth.user.clinicId, deletedAt: null },
  });
  if (!existing) return NextResponse.json({ error: "Kartela nuk u gjet." }, { status: 404 });

  const version = existing.version + 1;
  const record = await prisma.medicalRecord.update({
    where: { id: existing.id },
    data: {
      title: parsed.data.title,
      body: parsed.data.body,
      version,
      versions: {
        create: {
          version,
          authorId: auth.user.id,
          snapshot: { title: parsed.data.title, body: parsed.data.body, kind: existing.kind },
        },
      },
    },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "UPDATE",
    resource: "clinical_records",
    resourceId: record.id,
    meta: { version },
  });
  return NextResponse.json({ record });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Duhet të hysh në sistem." }, { status: 401 });
  if (!user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  if (!userCan(user, "clinical_records", "ARCHIVE") && !userCan(user, "clinical_records", "UPDATE")) {
    await writeAudit({
      clinicId: user.clinicId,
      actorId: user.id,
      action: "DENY",
      resource: "clinical_records",
      meta: { permission: "ARCHIVE" },
    });
    return NextResponse.json({ error: "Nuk ke leje për ta arkivuar kartelën." }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await prisma.medicalRecord.findFirst({
    where: { id, clinicId: user.clinicId, deletedAt: null },
  });
  if (!existing) return NextResponse.json({ error: "Kartela nuk u gjet." }, { status: 404 });

  const record = await prisma.medicalRecord.update({
    where: { id: existing.id },
    data: { deletedAt: new Date(), deletedById: user.id },
  });
  await writeAudit({
    clinicId: user.clinicId,
    actorId: user.id,
    action: "ARCHIVE",
    resource: "clinical_records",
    resourceId: record.id,
  });
  return NextResponse.json({ ok: true, archived: true });
}
