import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

const PROTECTED_PREFIXES = [
  "/institution",
  "/platform",
  "/lecturer",
  "/student",
  "/no-access",
];

const AUTH_PAGES = ["/sign-in", "/forgot-password"];

function matches(pathname: string, prefixes: string[]) {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function institutionSubdomain(host: string): string | null {
  const hostname = host.split(":")[0].toLowerCase();
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith("freebuff.site") ||
    /^\d+\.\d+\.\d+\.\d+$/.test(hostname)
  ) {
    return null;
  }
  const parts = hostname.split(".");
  if (parts.length < 4) return null;
  const slug = parts[0];
  if (!slug || slug === "www" || slug === "app" || slug === "api") return null;
  return slug;
}

export async function proxy(request: NextRequest) {
  const { response, user } = await updateSession(request);
  const { pathname, search } = request.nextUrl;

  const slug = institutionSubdomain(request.headers.get("host") ?? "");
  if (slug && (pathname === "/" || pathname === "/sign-up" || pathname === "/sign-up/" || pathname === "/sign-up/lecturer" || pathname === "/sign-up/student")) {
    const url = request.nextUrl.clone();
    if (pathname === "/" || pathname === "/sign-up" || pathname === "/sign-up/") {
      url.pathname = `/sign-up/${slug}`;
      url.search = "";
    } else {
      url.searchParams.set("institution", slug);
    }
    const rewritten = NextResponse.rewrite(url);
    response.cookies.getAll().forEach((cookie) => rewritten.cookies.set(cookie));
    return rewritten;
  }

  if (!user && matches(pathname, PROTECTED_PREFIXES)) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.search = "";
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  if (user && matches(pathname, AUTH_PAGES)) {
    const url = request.nextUrl.clone();
    url.pathname = "/institution";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
