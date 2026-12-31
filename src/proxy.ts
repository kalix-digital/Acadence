import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { isPlatformRole } from "@/lib/auth/capabilities";
import { ACTIVE_INSTITUTION_COOKIE } from "@/lib/auth/membership";
import { apexHost, tenantHost } from "@/lib/site-url";
import type { MembershipRole } from "@/types/database";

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

async function userInstitution(
  supabase: NonNullable<Awaited<ReturnType<typeof updateSession>>["supabase"]>,
  userId: string,
  preferredInstitutionId: string | null,
): Promise<{ slug: string | null; platform: boolean; role: MembershipRole | null }> {
  try {
    const { data } = await supabase
      .from("institution_memberships")
      .select("role, institution_id, institutions ( slug, status )")
      .eq("user_id", userId)
      .eq("status", "active");

    const rows = (data ?? []) as unknown as {
      role: MembershipRole;
      institution_id: string | null;
      institutions: { slug: string; status: string } | null;
    }[];

    const platform = rows.some(
      (row) => isPlatformRole(row.role) && !row.institution_id,
    );

    // Honor the active-institution cookie for multi-membership users.
    let member = preferredInstitutionId
      ? rows.find(
          (row) =>
            !isPlatformRole(row.role) &&
            row.institution_id === preferredInstitutionId &&
            row.institutions?.status === "active" &&
            row.institutions?.slug,
        )
      : undefined;

    if (!member) {
      member = rows.find(
        (row) =>
          !isPlatformRole(row.role) &&
          row.institutions?.status === "active" &&
          row.institutions?.slug,
      );
    }

    return {
      slug: member?.institutions?.slug ?? null,
      platform,
      role: member?.role ?? null,
    };
  } catch {
    return { slug: null, platform: false, role: null };
  }
}

function landingPath(role: MembershipRole | null): string {
  switch (role) {
    case "staff":
      return "/shared/calendar";
    case "lecturer":
      return "/lecturer";
    case "student":
      return "/student";
    default:
      return "/institution";
  }
}

export async function proxy(request: NextRequest) {
  const { response, user, supabase } = await updateSession(request);
  const { pathname, search } = request.nextUrl;
  const host = request.headers.get("host") ?? "";
  const protocol = request.headers.get("x-forwarded-proto") ?? "http";
  const subdomain = institutionSubdomain(host);

  const preferredInstitutionId =
    request.cookies.get(ACTIVE_INSTITUTION_COOKIE)?.value ?? null;

  let userSlug: string | null = null;
  let userPlatform = false;
  let userRole: MembershipRole | null = null;
  if (user && supabase) {
    const info = await userInstitution(supabase, user.id, preferredInstitutionId);
    userSlug = info.slug;
    userPlatform = info.platform;
    userRole = info.role;
  }

  // Subdomain handling.
  if (subdomain) {
    // Pages that must live on the apex domain only (not on a tenant subdomain).
    const DOMAIN_ONLY_PATHS = [
      "/register-institution",
      "/forgot-password",
      "/reset-password",
      "/get-started",
      "/sign-up/confirm-email",
      "/onboarding",
      "/no-access",
    ];
    const isDomainOnly = DOMAIN_ONLY_PATHS.some(
      (p) => pathname === p || pathname.startsWith(`${p}/`),
    );
    if (isDomainOnly) {
      const targetHost = apexHost(host);
      if (targetHost) {
        const url = new URL(`${protocol}://${targetHost}${pathname}${search}`);
        return NextResponse.redirect(url);
      }
    }

    // Platform users (super admin) do not belong to a tenant subdomain: send
    // them to the apex platform instead.
    if (user && userPlatform) {
      const targetHost = apexHost(host);
      if (targetHost) {
        const url = new URL(`${protocol}://${targetHost}${pathname === "/" ? "/platform" : pathname}${search}`);
        return NextResponse.redirect(url);
      }
    }

    // Authenticated non-platform user on the wrong subdomain -> their own.
    if (user && !userPlatform && userSlug && userSlug !== subdomain) {
      const targetHost = tenantHost(userSlug, host);
      if (targetHost) {
        const url = new URL(
          `${protocol}://${targetHost}${pathname}${search}`,
        );
        return NextResponse.redirect(url);
      }
    }

    // Authenticated user on root/sign-up on their subdomain -> dashboard.
    if (
      user &&
      (pathname === "/" || pathname === "/sign-up" || pathname === "/sign-up/")
    ) {
      const target = userPlatform ? "/platform" : landingPath(userRole);
      const url = request.nextUrl.clone();
      url.pathname = target;
      url.search = "";
      const redirected = NextResponse.redirect(url);
      response.cookies.getAll().forEach((c) => redirected.cookies.set(c));
      return redirected;
    }

    // Unauthenticated: rewrite root/sign-up to institution sign-up page.
    if (!user && (pathname === "/" || pathname === "/sign-up" || pathname === "/sign-up/")) {
      const url = request.nextUrl.clone();
      url.pathname = `/sign-up/${subdomain}`;
      url.search = "";
      const rewritten = NextResponse.rewrite(url);
      response.cookies.getAll().forEach((c) => rewritten.cookies.set(c));
      return rewritten;
    }

    // Sign-up forms on subdomain get institution param.
    if (
      pathname === "/sign-up/staff" ||
      pathname === "/sign-up/lecturer" ||
      pathname === "/sign-up/student"
    ) {
      const url = request.nextUrl.clone();
      url.searchParams.set("institution", subdomain);
      const rewritten = NextResponse.rewrite(url);
      response.cookies.getAll().forEach((c) => rewritten.cookies.set(c));
      return rewritten;
    }
  }

  // Apex (no subdomain) handling for authenticated non-platform users.
  if (!subdomain && user && !userPlatform && userSlug) {
    const isPublicAuth =
      pathname === "/sign-in" ||
      pathname === "/sign-up" ||
      pathname === "/sign-up/" ||
      pathname.startsWith("/sign-up/") ||
      pathname === "/forgot-password" ||
      pathname === "/reset-password" ||
      pathname === "/get-started" ||
      pathname.startsWith("/auth") ||
      pathname === "/register-institution";
    if (!isPublicAuth) {
      const targetHost = tenantHost(userSlug, host);
      if (targetHost) {
        const url = new URL(`${protocol}://${targetHost}${pathname}${search}`);
        return NextResponse.redirect(url);
      }
    }
  }

  // Protected routes on apex for unauthenticated.
  if (!user && matches(pathname, PROTECTED_PREFIXES)) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.search = "";
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  if (user && matches(pathname, AUTH_PAGES)) {
    const url = request.nextUrl.clone();
    url.pathname = userPlatform ? "/platform" : (userSlug ? landingPath(userRole) : "/onboarding");
    // If user has institution and on apex, redirect to subdomain instead.
    if (!subdomain && !userPlatform && userSlug) {
      const targetHost = tenantHost(userSlug, host);
      if (targetHost) {
        const url2 = new URL(`${protocol}://${targetHost}${url.pathname}`);
        return NextResponse.redirect(url2);
      }
    }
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
