import { headers } from "next/headers";

/**
 * Absolute origin for links that leave the app (invitation emails). The site
 * URL wins when configured; otherwise the request host is used so previews and
 * local development generate working links. Never derived from user input.
 */
export async function requestOrigin() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/+$/, "");

  const headerStore = await headers();
  const host = headerStore.get("host");
  const protocol = headerStore.get("x-forwarded-proto") ?? "http";

  return host ? `${protocol}://${host}` : "http://localhost:3000";
}

/**
 * Absolute URL of the institution chooser on the apex domain. Used to break out
 * of an institution subdomain (e.g. when the slug is invalid) without looping.
 */
export async function apexChooserUrl() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  const headerStore = await headers();
  const host = configured
    ? new URL(configured).host
    : (headerStore.get("host") ?? "localhost:3000");
  const protocol = configured
    ? new URL(configured).protocol.replace(":", "")
    : (headerStore.get("x-forwarded-proto") ?? "http");
  const parts = host.split(".");
  const apexHost = parts.length >= 4 ? parts.slice(1).join(".") : host;
  return `${protocol}://${apexHost}/sign-up`;
}
