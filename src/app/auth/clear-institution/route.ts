import { NextResponse, type NextRequest } from "next/server";
import { ACTIVE_INSTITUTION_COOKIE } from "@/lib/auth/membership";
import { cookieDomain } from "@/lib/site-url";

function safeNext(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/sign-in";
  }
  return value;
}

/**
 * Clears the active-institution cookie on both the host and the shared root
 * domain, then sends the user on. A response can carry only one cookie per
 * name, so clearing a legacy host-only cookie and a root-domain cookie needs
 * two Set-Cookie headers.
 */
export async function GET(request: NextRequest) {
  const { origin } = request.nextUrl;
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  const response = NextResponse.redirect(new URL(next, origin));

  response.cookies.delete(ACTIVE_INSTITUTION_COOKIE);

  const domain = cookieDomain(request.headers.get("host") ?? "");
  if (domain) {
    response.headers.append(
      "set-cookie",
      `${ACTIVE_INSTITUTION_COOKIE}=; Path=/; Domain=${domain}; Max-Age=0; HttpOnly; SameSite=Lax`,
    );
  }

  return response;
}
