import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { writeAudit } from "@/lib/audit";
import { ensureClinicSpecies } from "@/lib/chart";
import { getSessionUser, userCan } from "@/lib/auth";

const schema = z.object({
  name: z.string().min(2).max(60),
  code: z.string().min(2).max(24).optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user?.clinicId) return NextResponse.json({ error: "Duhet të hysh në sistem." }, { status: 401 });
  if (!userCan(user, "patients", "VIEW") && !userCan(user, "clinic_settings", "VIEW")) {
    return NextResponse.json({ error: "Nuk ke leje." }, { status: 403 });
  }
  await ensureClinicSpecies(user.clinicId);
  const species = await prisma.clinicSpecies.findMany({
    where: { clinicId: user.clinicId, active: true },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ species });
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinic_settings", "UPDATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Lloji është i paplotë." }, { status: 400 });

  const code = (parsed.data.code ?? parsed.data.name)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 24);
  if (code.length < 2) return NextResponse.json({ error: "Kodi i llojit është i pavlefshëm." }, { status: 400 });

  const species = await prisma.clinicSpecies.upsert({
    where: { clinicId_code: { clinicId: auth.user.clinicId, code } },
    update: { name: parsed.data.name, active: true },
    create: { clinicId: auth.user.clinicId, code, name: parsed.data.name },
  });
  await writeAudit({
    clinicId: auth.user.clinicId,
    actorId: auth.user.id,
    action: "CREATE",
    resource: "clinic_settings",
    resourceId: species.id,
    meta: { species: species.code },
  });
  return NextResponse.json({ species });
}
