import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { canWriteClinical, isClinicalStaff } from "@/lib/clinical";

const schema = z.object({
  name: z.string().min(2).max(40),
  roomId: z.string().optional(),
  capacity: z.number().int().min(1).max(20).default(1),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !isClinicalStaff(auth.user) || !canWriteClinical(auth.user)) {
    return NextResponse.json({ error: "Nuk ke leje për kafazet." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Kafazi është i paplotë." }, { status: 400 });
  if (parsed.data.roomId) {
    const room = await prisma.room.findFirst({ where: { id: parsed.data.roomId, clinicId: auth.user.clinicId } });
    if (!room) return NextResponse.json({ error: "Dhoma nuk u gjet." }, { status: 404 });
  }
  const cage = await prisma.cage.create({
    data: { clinicId: auth.user.clinicId, name: parsed.data.name, roomId: parsed.data.roomId, capacity: parsed.data.capacity },
  });
  return NextResponse.json({ cage });
}
