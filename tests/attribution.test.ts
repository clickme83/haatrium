// tests/attribution.test.ts — QUAL-02: die Lit-BSD-3-Clause-Lizenzkommentare überleben den Build
// am Dateiende (legalComments: "eof"). Lokales Gegenstück zum CI-Grep
// (grep -c "BSD-3-Clause" dist/haatrium.js), das in 01-03 in ci.yml und release.yml verankert wird.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("attribution — Lit BSD-3-Clause survives the build (QUAL-02)", () => {
  it("carries at least one BSD-3-Clause license comment in the bundle", () => {
    const bundle = readFileSync("dist/haatrium.js", "utf8");
    const count = bundle.split("BSD-3-Clause").length - 1;
    expect(count).toBeGreaterThanOrEqual(1);
  });
});
