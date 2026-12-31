import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PUBLIC_PATHS = new Set([
  "/",
  "/harruat-fjalekalimin",
  "/rivendos",
  "/api/auth/login",
  "/api/auth/login/2fa",
  "/api/auth/forgot",
  "/api/auth/reset",
  "/api/health",
]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (
    PUBLIC_PATHS.has(pathname) ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.startsWith("/brand") ||
    pathname.startsWith("/kafsha/") ||
    pathname.startsWith("/salla/") ||
    pathname.startsWith("/rezervo/") ||
    pathname.startsWith("/ftesa/") ||
    pathname.startsWith("/api/public/") ||
    pathname.startsWith("/icons/") ||
    pathname === "/sw.js" ||
    pathname === "/offline.html" ||
    pathname === "/manifest.webmanifest"
  ) {
    return NextResponse.next();
  }

  const session = request.cookies.get("lalvexa_session")?.value;
  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Duhet të hysh në sistem." }, { status: 401 });
    }
    const login = new URL("/", request.url);
    return NextResponse.redirect(login);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|brand/).*)"],
};
