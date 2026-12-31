import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { runAssistant } from "@/lib/ai-assistant";

const schema = z.object({
  kind: z.enum(["SUMMARY", "NOTES", "TRANSCRIPT", "REPORT", "SEARCH"]),
  patientId: z.string().optional(),
  text: z.string().max(4000).optional(),
  authorized: z.boolean(),
  allowExternal: z.boolean().optional(),
});

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const user = await getSessionUser();
  if (!user?.clinicId || user.role === "PET_OWNER" || user.role === "SUPER_ADMIN") {
    return NextResponse.json({ error: "Asistenti është për stafin e klinikës." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Kërkesa e asistentit është e paplotë." }, { status: 400 });
  const result = await runAssistant({
    user: { ...user, clinicId: user.clinicId },
    kind: parsed.data.kind,
    patientId: parsed.data.patientId,
    text: parsed.data.text,
    authorized: parsed.data.authorized,
    allowExternal: Boolean(parsed.data.allowExternal),
  });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result.draft);
}
