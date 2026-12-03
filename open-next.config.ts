// Settings for the OpenNext adapter, which turns the Next.js build into a
// Cloudflare Worker. Pages here are rendered per request, so no extra cache
// storage is set up yet.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({});
