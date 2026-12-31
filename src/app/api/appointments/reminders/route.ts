import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { assertSameOrigin } from "@/lib/csrf";
import { sweepReminders } from "@/lib/schedule";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("appointments", "VIEW");
  if ("response" in auth) return auth.response;
  if (!auth.user.clinicId || auth.user.role === "PET_OWNER") {
    return NextResponse.json({ error: "Nuk ke leje për këtë veprim." }, { status: 403 });
  }
  const sent = await sweepReminders(auth.user.clinicId);
  return NextResponse.json({ sent });
}
