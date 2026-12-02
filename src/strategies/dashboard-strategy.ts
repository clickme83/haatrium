// src/strategies/dashboard-strategy.ts — Walking-Skeleton-Strategy (D-09): eine panel-View mit
// der Willkommens-Karte als einziger Card. API-Form:
// developers.home-assistant.io/docs/frontend/custom-ui/custom-strategy
// (Custom Dashboard Strategy: static generate + getCreateSuggestions + registryDependencies).
// KEIN View-Strategy-Paar und KEIN window.customCards in Phase 1 — die offizielle Doku
// bestätigt: „View strategies can't be picked in the editor yet, so there is no need to
// register them"; customCards ist FUND-04 (Phase 8).
declare const __VERSION__: string;

export class HaAtriumDashboardStrategy extends HTMLElement {
  // Phase 1: die Willkommens-View braucht keine Registries → leer = nie unnötig regenerieren
  // (P6: keine unnötigen Regenerationen). Phase 2 ersetzt das durch
  // ["entities", "devices", "areas", "floors"] (AUTO-01/AUTO-03).
  static registryDependencies = [] as const;

  static async generate(config: { title?: string }, _hass: unknown) {
    return {
      title: config.title ?? "HaAtrium",
      views: [
        {
          title: "HaAtrium",
          panel: true, // Vollfläche — die Willkommens-Karte als einzige Card
          cards: [{ type: "custom:haatrium-welcome", version: __VERSION__ }],
        },
      ],
    };
  }

  static getCreateSuggestions(_hass: unknown) {
    return { title: "HaAtrium", icon: "mdi:view-dashboard" };
  }
}

customElements.define("ll-strategy-dashboard-haatrium", HaAtriumDashboardStrategy);
