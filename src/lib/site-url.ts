
/** Canonical production site. Tenant subdomains live under the root domain. */
export const PRODUCTION_SITE_ORIGIN = "https://www.kds.name.ng";
export const PRODUCTION_ROOT_DOMAIN = "kds.name.ng";

function bareHost(host: string) {
  return host.split(":")[0].toLowerCase();
}

function portSuffix(host: string) {
  const index = host.indexOf(":");
  return index === -1 ? "" : host.slice(index);
}

/** Preview and local hosts cannot serve tenant subdomains. */
function isPreviewHost(hostname: string) {
  return (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith("freebuff.site") ||
    hostname.endsWith("agent37.app") ||
    /^\d+\.\d+\.\d+\.\d+$/.test(hostname)
  );
}

function isProductionHost(hostname: string) {
  return (
    hostname === PRODUCTION_ROOT_DOMAIN ||
    hostname === `www.${PRODUCTION_ROOT_DOMAIN}` ||
    hostname.endsWith(`.${PRODUCTION_ROOT_DOMAIN}`)
  );
}

/**
 * Root host that tenant subdomains are built under, or null when the current
 * host cannot serve tenant subdomains. Both www.kds.name.ng and kds.name.ng
 * build tenant hosts on <slug>.kds.name.ng.
 */
export function tenantRootHost(host: string): string | null {
  const hostname = bareHost(host);
  if (!hostname || isPreviewHost(hostname)) return null;
  if (isProductionHost(hostname)) return PRODUCTION_ROOT_DOMAIN;
  if (/^[a-z0-9-]+\.vercel\.app$/.test(hostname)) return hostname;
  const parts = hostname.split(".");
  if (parts[0] === "www" && parts.length >= 3) return parts.slice(1).join(".");
  if (parts.length >= 4) return parts.slice(1).join(".");
  return hostname;
}

/**
 * Domain attribute for cookies shared across tenant subdomains, or undefined
 * when the host cannot share cookies (preview, local, IPs, vercel.app).
 */
export function cookieDomain(host: string): string | undefined {
  const hostname = bareHost(host);
  if (!hostname || isPreviewHost(hostname)) return undefined;
  if (hostname === "vercel.app" || hostname.endsWith(".vercel.app")) {
    return undefined;
  }
  const root = tenantRootHost(host);
  if (!root) return undefined;
  return `.${root}`;
}

/** Hostname (with port, when present) for an institution subdomain. */
export function tenantHost(slug: string, host: string): string | null {
  const root = tenantRootHost(host);
  if (!root) return null;
  return `${slug}.${root}${portSuffix(host)}`;
}

/** Hostname (with port) of the tenant-free apex for the current host. */
export function apexHost(host: string): string {
  const hostname = bareHost(host);
  if (isProductionHost(hostname)) {
    return `www.${PRODUCTION_ROOT_DOMAIN}${portSuffix(host)}`;
  }
  const parts = hostname.split(".");
  if (parts.length >= 4 && parts[0] !== "www") {
    return `${parts.slice(1).join(".")}${portSuffix(host)}`;
  }
  return host;
}

/** Absolute origin for the current request, using production defaults. */
export function originFromHost(host: string | null, protocol: string | null) {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/+$/, "");
  if (!host) return "http://localhost:3000";
  if (isProductionHost(bareHost(host))) return PRODUCTION_SITE_ORIGIN;
  return `${protocol ?? "http"}://${host}`;
}

/**
 * Absolute origin for links that leave the app (invitation emails). The site
 * URL wins when configured; otherwise the request host is used so previews and
 * local development generate working links. Never derived from user input.
 */
export async function requestOrigin() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/+$/, "");

  const { headers } = await import("next/headers");
  const headerStore = await headers();
  return originFromHost(
    headerStore.get("host"),
    headerStore.get("x-forwarded-proto"),
  );
}

/**
 * Absolute URL of the public home page on the apex domain. Used to leave an
 * institution subdomain, where "/" is rewritten to that institution's sign-up.
 */
export async function apexHomeUrl() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  const { headers } = await import("next/headers");
  const headerStore = await headers();
  const host = configured
    ? new URL(configured).host
    : (headerStore.get("host") ?? "localhost:3000");
  const protocol = configured
    ? new URL(configured).protocol.replace(":", "")
    : (headerStore.get("x-forwarded-proto") ?? "http");
  return `${protocol}://${apexHost(host)}/`;
}

/**
 * Absolute URL of the institution chooser on the apex domain. Used to break out
 * of an institution subdomain (e.g. when the slug is invalid) without looping.
 */
export async function apexChooserUrl() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  const { headers } = await import("next/headers");
  const headerStore = await headers();
  const host = configured
    ? new URL(configured).host
    : (headerStore.get("host") ?? "localhost:3000");
  const protocol = configured
    ? new URL(configured).protocol.replace(":", "")
    : (headerStore.get("x-forwarded-proto") ?? "http");
  return `${protocol}://${apexHost(host)}/sign-up`;
}
