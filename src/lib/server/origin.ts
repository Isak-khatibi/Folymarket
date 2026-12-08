import "server-only";
import { headers } from "next/headers";

// The site's own address (http://localhost:3000, or the live URL), for links in emails.
export async function siteOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
