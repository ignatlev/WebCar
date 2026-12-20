import { NextResponse, type NextRequest } from "next/server";

const PROTECTED = ["/dashboard", "/vehicles", "/reservations", "/calendar", "/customers", "/deals", "/tracking", "/rentals", "/statistics", "/transactions", "/search", "/settings", "/help", "/portal"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/"));
  if (isProtected && !request.cookies.has("webcar_session")) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|uploads).*)"],
};
