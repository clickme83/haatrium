// src/index.ts — Bundle-Kopf: synchron-first-Registrierung (P1/P8 — MAX_WAIT_STRATEGY_LOAD = 5000).
// API-Form: developers.home-assistant.io/docs/frontend/custom-ui/custom-strategy
// (customStrategies-Registrierung, Pflicht-Keys type + strategyType) · Versions-Stempel:
// HaCasa-Blaupause build.mjs:101 (define: { __VERSION__: … }).
//
// Die Reihenfolge ist der entscheidende Teil: die beiden Import-Definitionen laufen zuerst
// (ESM-Import-Semantik — synchron beim Modul-Load; die Wert-Imports evaluieren dieselben
// Module wie zuvor die Side-Effect-Imports), danach der customStrategies-Push, danach erst
// der console.info-Text, zuletzt der Wächter-Aufruf — die Byte-Reihenfolge ist per
// tests/bundle.test.ts verankert.
import { HaAtriumDashboardStrategy } from "./strategies/dashboard-strategy"; // definiert ll-strategy-dashboard-haatrium
import { HaAtriumWelcome } from "./components/welcome-card"; // definiert haatrium-welcome (LitElement)
import { startElementRegistrationGuard } from "./element-registration";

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

// „Community dashboards"-Eintrag (offizielles Format) — als Objekt-Konstante, damit der
// Bundle-Kopf-Push und der idempotente Re-Push (rePushCustomStrategies) dieselbe Quelle
// nutzen (ein Eintrag, eine Quelle — analog D-10). Der Push steht VOR dem console.info-Text,
// damit keine Anweisung des Bundle-Kopfs nach der Registrierung und vor dem Marker steht (P1).
const haatriumStrategyEntry = {
  type: "haatrium",
  strategyType: "dashboard",
  name: "HaAtrium",
  description: "Self-maintaining Homio-style dashboard for Home Assistant.",
  documentationURL: "https://github.com/clickme83/haatrium",
};

window.customStrategies = window.customStrategies || [];
window.customStrategies.push(haatriumStrategyEntry);

// D-11: Cache-Stände ohne Entwicklertools sichtbar machen — beim Laden loggen (nach der Registrierung).
console.info(`HaAtrium ${__VERSION__} geladen`);

// Element-Registration-Wächter (P1d) — LETZTE Anweisung des Bundle-Kopfs, NACH dem
// customStrategies-Push: der Wächter überwacht und re-definiert, er registriert nicht selbst
// — die synchron-first-Anordnung bleibt unangetastet. HA ersetzt beim Start die
// customElements-Registry (Registrierungen davor landen in der veralteten Registry,
// DDN-1.14.1-Fehlerart) und kann das customStrategies-Array ersetzen; der Wächter
// re-definiert beide Elemente nach dem Start-Signal (home-assistant defined, mit
// Polling-Fallback) und wiederholt den customStrategies-Push idempotent.
function rePushCustomStrategies(): void {
  window.customStrategies = window.customStrategies ?? [];
  // Idempotent: nur pushen, wenn noch kein type-"haatrium"-Eintrag im AKTUELLEN Array
  // existiert (HA kann das Array beim Start ersetzt haben — dann fehlt der Eintrag).
  if (!window.customStrategies.some((entry) => entry.type === "haatrium")) {
    window.customStrategies.push(haatriumStrategyEntry);
  }
}
startElementRegistrationGuard(
  [
    { tag: "ll-strategy-dashboard-haatrium", ctor: HaAtriumDashboardStrategy },
    { tag: "haatrium-welcome", ctor: HaAtriumWelcome },
  ],
  rePushCustomStrategies,
);
