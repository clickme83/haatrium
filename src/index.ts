// src/index.ts — Bundle-Kopf: synchron-first-Registrierung (P1/P8 — MAX_WAIT_STRATEGY_LOAD = 5000).
// API-Form: developers.home-assistant.io/docs/frontend/custom-ui/custom-strategy
// (customStrategies-Registrierung, Pflicht-Keys type + strategyType) · Versions-Stempel:
// HaCasa-Blaupause build.mjs:101 (define: { __VERSION__: … }).
//
// Die Reihenfolge ist der entscheidende Teil: die beiden Import-Definitionen laufen zuerst
// (ESM-Import-Semantik — synchron beim Modul-Load), danach der customStrategies-Push, danach
// erst der console.info-Text — die Byte-Reihenfolge ist per tests/bundle.test.ts verankert.
import "./strategies/dashboard-strategy"; // definiert ll-strategy-dashboard-haatrium
import "./components/welcome-card"; // definiert haatrium-welcome (LitElement)

declare const __VERSION__: string;

declare global {
  interface Window {
    customStrategies?: Array<{
      type: string; // Strategy-Name ohne "custom:" — Tag-Suffix ll-strategy-dashboard-<name>
      strategyType: string; // "dashboard" | "section"
      name?: string;
      description?: string;
      documentationURL?: string;
    }>;
  }
}

// „Community dashboards"-Eintrag (offizielles Format) — der Push steht VOR dem console.info-Text,
// damit keine Anweisung des Bundle-Kopfs nach der Registrierung und vor dem Marker steht (P1).
window.customStrategies = window.customStrategies || [];
window.customStrategies.push({
  type: "haatrium",
  strategyType: "dashboard",
  name: "HaAtrium",
  description: "Self-maintaining Homio-style dashboard for Home Assistant.",
  documentationURL: "https://github.com/clickme83/haatrium",
});

// D-11: Cache-Stände ohne Entwicklertools sichtbar machen — beim Laden loggen (nach der Registrierung).
console.info(`HaAtrium ${__VERSION__} geladen`);
