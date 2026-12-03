import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";

// The Cloudflare bindings from wrangler.jsonc: the D1 database (env.DB) and
// secrets such as GOOGLE_CLIENT_ID. In `next dev` these come from a local copy
// that Wrangler keeps in the .wrangler folder.
export async function getEnv() {
  const { env } = await getCloudflareContext({ async: true });
  return env as CloudflareEnv & {
    GOOGLE_CLIENT_ID?: string;
    GOOGLE_CLIENT_SECRET?: string;
  };
}

export async function getDB(): Promise<D1Database> {
  return (await getEnv()).DB;
}

// A random id like "k3j9x0q2..." for new rows.
export function newId(): string {
  return crypto.randomUUID();
}
