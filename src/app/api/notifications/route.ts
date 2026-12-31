import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Duhet të hysh në sistem." }, { status: 401 });
  if (!user.clinicId) return NextResponse.json({ notifications: [] });

  const url = new URL(request.url);
  const read = url.searchParams.get("read");
  const priority = url.searchParams.get("priority");
  const category = url.searchParams.get("category");

  const notifications = await prisma.notification.findMany({
    where: {
      clinicId: user.clinicId,
      OR: [{ userId: null }, { userId: user.id }],
      ...(read === "unread" ? { readAt: null } : {}),
      ...(read === "read" ? { readAt: { not: null } } : {}),
      ...(priority ? { priority: priority as "LOW" | "NORMAL" | "HIGH" | "URGENT" } : {}),
      ...(category ? { category } : {}),
    },
    orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    take: url.searchParams.get("all") === "1" ? 100 : 20,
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

  const body = await request.json().catch(() => ({})) as { id?: string };
  await prisma.notification.updateMany({
    where: {
      clinicId: user.clinicId,
      readAt: null,
      ...(body.id ? { id: body.id } : {}),
      OR: [{ userId: null }, { userId: user.id }],
    },
    data: { readAt: new Date() },
  });

  return NextResponse.json({ ok: true });
}
