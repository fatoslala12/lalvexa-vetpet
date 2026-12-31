import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getSmartDashboard } from "@/lib/smart-dashboard";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Duhet të hysh në sistem." }, { status: 401 });
  if (!user.clinicId || user.role === "PET_OWNER" || user.role === "SUPER_ADMIN") {
    return NextResponse.json({ error: "Paneli nuk është i disponueshëm." }, { status: 403 });
  }
  const data = await getSmartDashboard(user.clinicId, user.role);
  return NextResponse.json(data);
}
