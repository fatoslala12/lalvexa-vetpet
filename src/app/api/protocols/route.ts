import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { canApproveClinical, canWriteClinical } from "@/lib/clinical";

const schema = z.object({
  name: z.string().min(3).max(80),
  species: z.enum(["DOG", "CAT", "BIRD", "RABBIT", "HORSE", "EXOTIC", "OTHER"]),
  doses: z.array(z.object({
    vaccineType: z.string().min(2).max(80),
    ageWeeks: z.number().int().min(0).max(800).optional(),
    intervalDays: z.number().int().min(0).max(2000).optional(),
  })).min(1).max(12),
  approve: z.boolean().optional(),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("clinical_records", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || !canWriteClinical(auth.user)) {
    return NextResponse.json({ error: "Nuk ke leje për skemat e vaksinimit." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Skema e vaksinimit është e paplotë." }, { status: 400 });
  if (parsed.data.approve && !canApproveClinical(auth.user)) {
    return NextResponse.json({ error: "Skemën e miraton veterineri." }, { status: 403 });
  }

  const protocol = await prisma.vaccineProtocol.create({
    data: {
      clinicId: auth.user.clinicId,
      name: parsed.data.name,
      species: parsed.data.species,
      approvedAt: parsed.data.approve ? new Date() : null,
      approvedById: parsed.data.approve ? auth.user.id : null,
      doses: {
        create: parsed.data.doses.map((dose, index) => ({
          vaccineType: dose.vaccineType,
          sequence: index + 1,
          ageWeeks: dose.ageWeeks,
          intervalDays: dose.intervalDays,
        })),
      },
    },
  });
  return NextResponse.json({ protocol });
}
