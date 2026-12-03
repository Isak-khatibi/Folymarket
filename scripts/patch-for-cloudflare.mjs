// Workarounds so Next.js 16.5 runs on Cloudflare Workers with the OpenNext
// adapter (@opennextjs/cloudflare 1.20.19). Both fix a mismatch between the two
// packages, not anything in our own code. Without them every page is a 500.
//
// It runs automatically before `npm run preview` and `npm run deploy`, and is
// safe to run more than once. Delete this file (and its use in package.json)
// once a newer OpenNext release handles Next.js 16.5 by itself: run
// `npm run preview` without it and see if the pages load.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

function patch(file, label, apply) {
  const source = readFileSync(file, "utf8");
  const result = apply(source);
  if (result === null) {
    console.log(`patch-for-cloudflare: ${label}: already done or not needed`);
  } else {
    writeFileSync(file, result);
    console.log(`patch-for-cloudflare: ${label}: patched`);
  }
}

// 1. Next.js 16.5 added getMiddlewareConfig(), which loads a file with a
//    dynamic require(). Workers can't do dynamic requires, so treat the failed
//    require like a missing file (what Next already does when there is none).
patch(require.resolve("next/dist/server/next-server.js"), "next-server getMiddlewareConfig", (src) => {
  const marker = "/* folymarket: cloudflare dynamic require */";
  const needle = /(getMiddlewareConfig\(\) \{[\s\S]*?\} catch \(err\) \{)/;
  if (src.includes(marker) || !needle.test(src)) return null;
  return src.replace(
    needle,
    `$1\n            ${marker} if (String(err && err.message).includes('Dynamic require of')) return;`,
  );
});

// 2. OpenNext adds a helper named requireChunk() to Turbopack's runtime, but
//    Next.js 16.5's runtime now has its own requireChunk(). The two collide and
//    chunk loading returns the wrong value ("a3.then is not a function").
//    Give OpenNext's helper a name of its own.
const turbopackPatch = require.resolve("@opennextjs/cloudflare/package.json")
  .replace(/package\.json$/, "dist/cli/build/patches/plugins/turbopack.js");
patch(turbopackPatch, "OpenNext turbopack requireChunk name", (src) => {
  if (src.includes("__opennextRequireChunk")) return null;
  const out = src
    .replace("  requireChunk(chunkPath)\n`;", "  __opennextRequireChunk(chunkPath)\n`;")
    .replace("  function requireChunk(chunkPath) {", "  function __opennextRequireChunk(chunkPath) {");
  return out.match(/__opennextRequireChunk/g)?.length === 2 ? out : null;
});
