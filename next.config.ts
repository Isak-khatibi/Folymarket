import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  // cacheComponents and partialPrefetching are left off for now: the
  // Cloudflare adapter (OpenNext) can't run pages with them on yet.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

// Lets `next dev` use the Cloudflare bindings from wrangler.jsonc (the local
// D1 database and the secrets in .dev.vars).
initOpenNextCloudflareForDev();
