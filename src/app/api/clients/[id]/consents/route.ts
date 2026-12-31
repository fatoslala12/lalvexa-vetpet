import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  kind: z.string().min(2).max(80),
  granted: z.boolean(),
  notes: z.string().max(240).optional(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clients", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });

  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pëlqimi është i paplotë." }, { status: 400 });

  const client = await prisma.client.findFirst({ where: { id, clinicId: auth.user.clinicId } });
  if (!client) return NextResponse.json({ error: "Pronari nuk u gjet." }, { status: 404 });

  const consent = await prisma.consent.create({
    data: {
      clinicId: auth.user.clinicId,
      clientId: client.id,
      kind: parsed.data.kind,
      granted: parsed.data.granted,
      notes: parsed.data.notes,
    },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "CREATE",
    resource: "clients",
    resourceId: client.id,
    meta: { consent: consent.kind, granted: consent.granted },
  });
  return NextResponse.json({ consent });
}
