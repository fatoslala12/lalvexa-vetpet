import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/csrf";
import { hitRateLimit } from "@/lib/redis";
import { hashOpaqueToken } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";

const schema = z.object({ email: z.string().email() });

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (await hitRateLimit(`forgot:${ip}`, 6, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Shumë tentativa. Provo sërish më vonë." }, { status: 429 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Shkruaj një email të vlefshëm." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
  let resetPath: string | undefined;
  if (user?.active) {
    const token = randomBytes(32).toString("hex");
    await prisma.passwordReset.create({
      data: {
        userId: user.id,
        tokenHash: hashOpaqueToken(token),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    await writeAudit({
      clinicId: user.clinicId,
      actorId: user.id,
      action: "PASSWORD_RESET_REQUESTED",
      resource: "sessions",
      ip,
    });
    if (process.env.DEMO_RESET_LINKS === "true") {
      resetPath = `/rivendos?token=${token}`;
    }
  }

  return NextResponse.json({
    ok: true,
    message: "Nëse llogaria ekziston, udhëzimet e rivendosjes janë gati.",
    resetPath,
  });
}
