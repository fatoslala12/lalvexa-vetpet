import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";

const schema = z.object({
  name: z.string().min(2).max(80),
  category: z.enum(["HEMATOLOGY", "BIOCHEMISTRY", "URINE", "MICROBIOLOGY", "CUSTOM"]),
  unit: z.string().min(1).max(20),
  species: z.enum(["DOG", "CAT", "BIRD", "RABBIT", "HORSE", "EXOTIC", "OTHER"]),
  low: z.number().optional(),
  high: z.number().optional(),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("lab", "CREATE");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId) return NextResponse.json({ error: "Klinika mungon." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Analiza e konfigurueshme është e paplotë." }, { status: 400 });
  const test = await prisma.labTest.create({
    data: {
      clinicId: auth.user.clinicId,
      name: parsed.data.name,
      category: parsed.data.category,
      unit: parsed.data.unit,
      ranges: { create: { species: parsed.data.species, low: parsed.data.low, high: parsed.data.high } },
    },
  });
  return NextResponse.json({ test });
}
