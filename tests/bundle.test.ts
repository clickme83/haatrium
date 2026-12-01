// tests/bundle.test.ts — Bundle-Inspektion des gebauten dist/haatrium.js: verankert die
// synchron-first-Anordnung (P1) als dauerhaften Regressionsschutz. Der Test vergleicht
// INDEX-POSITIONEN, kein reines Vorhandensein — eine gebrochene Reihenfolge scheitert
// reproduzierbar. Lässt sich ohne dist/haatrium.js nicht laden (kein Skip — die Abhängigkeit
// von `npm run build` ist beabsichtigt und dokumentiert).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const bundle = readFileSync("dist/haatrium.js", "utf8");

const STRATEGY_DEFINE = 'customElements.define("ll-strategy-dashboard-haatrium"';
const CONSOLE_MARKER = "geladen";

describe("dist/haatrium.js — synchron-first registration (P1)", () => {
  it("(a) defines ll-strategy-dashboard-haatrium via customElements.define", () => {
    expect(bundle).toContain(STRATEGY_DEFINE);
  });

  it("(b) strategy definition runs before the console.info marker", () => {
    const strategyIndex = bundle.indexOf(STRATEGY_DEFINE);
    const markerIndex = bundle.indexOf(CONSOLE_MARKER);
    expect(strategyIndex).toBeGreaterThanOrEqual(0);
    expect(markerIndex).toBeGreaterThanOrEqual(0);
    // imports run before the console.info of the bundle head — P1-Anordnung
    expect(strategyIndex).toBeLessThan(markerIndex);
  });

  it("(c) customStrategies push sits after the strategy definition and before console.info", () => {
    const strategyIndex = bundle.indexOf(STRATEGY_DEFINE);
    const customStrategiesIndex = bundle.indexOf("customStrategies");
    const markerIndex = bundle.indexOf(CONSOLE_MARKER);
    expect(strategyIndex).toBeGreaterThanOrEqual(0);
    expect(customStrategiesIndex).toBeGreaterThanOrEqual(0);
    expect(markerIndex).toBeGreaterThanOrEqual(0);
    expect(customStrategiesIndex).toBeGreaterThan(strategyIndex);
    expect(customStrategiesIndex).toBeLessThan(markerIndex);
  });

  it("(d) carries the version stamp from package.json (define __VERSION__)", () => {
    expect(bundle).toContain("0.1.0-beta.1");
  });

  it("(e) carries the mandatory strategyType key of the customStrategies push", () => {
    expect(bundle).toContain("strategyType");
  });
});
