import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Duhet të hysh në sistem." }, { status: 401 });
  if (!user.clinicId) return NextResponse.json({ notifications: [] });

  const notifications = await prisma.notification.findMany({
    where: {
      clinicId: user.clinicId,
      OR: [{ userId: null }, { userId: user.id }],
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return NextResponse.json({ notifications });
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Duhet të hysh në sistem." }, { status: 401 });
  if (!user.clinicId) return NextResponse.json({ ok: true });

  await prisma.notification.updateMany({
    where: {
      clinicId: user.clinicId,
      readAt: null,
      OR: [{ userId: null }, { userId: user.id }],
    },
    data: { readAt: new Date() },
  });

  return NextResponse.json({ ok: true });
}
