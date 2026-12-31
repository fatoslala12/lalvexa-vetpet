import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/csrf";
import { SESSION_COOKIE, destroySession, getSessionUser } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const user = await getSessionUser();
  const jar = await cookies();
  await destroySession(jar.get(SESSION_COOKIE)?.value);
  if (user) {
    await writeAudit({
      clinicId: user.clinicId,
      actorId: user.id,
      action: "LOGOUT",
      resource: "sessions",
    });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", expires: new Date(0) });
  return response;
}
