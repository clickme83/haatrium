// Bundles src/index.ts into one self-contained file (HACS serves a single file), version-stamped
// from package.json via esbuild's define — one source of truth for the version (D-10).
// Adapted from the HaCasa build script (MIT, Damian Eickhoff) — see NOTICE.md.
//
// No custom plugins in Phase 1: the icons/langs/mdi/font plugins are Phase 2/4/7 tools, and the
// version.json cache-busting stamp is deploy:dev gear (Occam: deliberately left out — documented
// in the Phase 1 plan summary).
//
// `node build.mjs` is the release build: dist/haatrium.js (git-ignored — the release asset is the
//   source of truth for distribution, never a dist/ commit).
// `node build.mjs --local` (npm run dev) and `--watch` build into dev/build/ (git-ignored) for
//   working on the code without touching the release path.
// `node build.mjs --dev` builds the dev variant into dist-dev/haatrium-dev.js (version gets a
//   "-dev" suffix).
import * as esbuild from "esbuild";
import { mkdirSync, readFileSync } from "node:fs";

const watch = process.argv.includes("--watch");
const dev = process.argv.includes("--dev");
const local = watch || process.argv.includes("--local");
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const version = pkg.version + (dev ? "-dev" : "");
const outdir = dev ? "dist-dev" : local ? "dev/build" : "dist";
const name = dev ? "haatrium-dev" : "haatrium";
mkdirSync(outdir, { recursive: true });

const ctx = await esbuild.context({
  entryPoints: ["src/index.ts"],
  define: { __VERSION__: JSON.stringify(version) },
  bundle: true,
  format: "esm",
  target: "es2020",                 // conservative for wall-tablet legacy WebViews (P8)
  minify: !watch,
  sourcemap: watch ? "inline" : false,
  outfile: `${outdir}/${name}.js`,
  legalComments: "eof",             // QUAL-02: Lit BSD-3-Clause comments survive at the end of the file
  banner: { js: `/*! HaAtrium ${version} · MIT · https://github.com/clickme83/haatrium */` },
});

if (watch) {
  await ctx.watch();
} else {
  // Build errors make rebuild() reject → the unhandled rejection fails `npm run build` with a
  // non-zero exit (verified empirically) — no extra try/catch needed (blueprint pattern).
  await ctx.rebuild();
  await ctx.dispose();
  console.log(`[haatrium] built ${version} → ${outdir}/${name}.js`);
}
