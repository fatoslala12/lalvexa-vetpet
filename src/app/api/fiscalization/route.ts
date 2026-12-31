import { NextResponse } from "next/server";
import { authorize } from "@/lib/access";
import { assertSameOrigin } from "@/lib/csrf";
import { fiscalizationBlockedReason } from "@/lib/fiscalization";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Kërkesa u refuzua." }, { status: 403 });
  const auth = await authorize("invoices", "APPROVE");
  if ("response" in auth) return auth.response;
  return NextResponse.json({ error: fiscalizationBlockedReason(), fiscalState: "NOT_FISCALIZED" }, { status: 409 });
}
