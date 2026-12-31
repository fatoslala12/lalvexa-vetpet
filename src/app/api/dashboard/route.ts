import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getSmartDashboard } from "@/lib/smart-dashboard";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Duhet të hysh në sistem." }, { status: 401 });
  if (!user.clinicId || user.role === "PET_OWNER" || user.role === "SUPER_ADMIN") {
    return NextResponse.json({ error: "Paneli nuk është i disponueshëm." }, { status: 403 });
  }
  const url = new URL(request.url);
  const daysParam = url.searchParams.get("days");
  const days = daysParam === "7" || daysParam === "90" ? Number(daysParam) : 30;
  const branchId = url.searchParams.get("branchId") || undefined;
  const data = await getSmartDashboard(user.clinicId, user.role, { userId: user.id, branchId, days });
  return NextResponse.json(data);
}
