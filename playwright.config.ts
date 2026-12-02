// playwright.config.ts — E2E gegen EINEN gemeinsamen (Docker-)HA: seriell, weil sich die Specs
// die Lovelace-Resource-Registry und das angelegte Dashboard der Instanz teilen (workers: 1,
// fullyParallel: false). Der echte Lauf findet in der CI statt (ci.yml, 01-03 Task 3 — frischer
// Docker-HA pro Lauf via ludeeus/setup-homeassistant); lokal ist kein Docker-HA verfügbar
// (RESEARCH Pitfall 4). HA_URL/HA_TOKEN kommen aus der Runner-Umgebung — das Token wird NIE
// ausgegeben und NIE committet (D-06). retries: 0 — ein Flaker muss ehrlich rot bleiben.
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000, // pro Test — Puffer für den Docker-HA-Kaltstart (über der 5s-Ladezeit-Messung)
  fullyParallel: false, // seriell gegen den einen gemeinsamen Docker-HA
  workers: 1,
  retries: 0,
  reporter: [
    ["list"],
    // HTML-Report als Debugging-Evidence: ci.yml lädt playwright-report/ + test-results/
    // bei fehlgeschlagenen Läufen als Artefakt hoch (open: "never" — kein Browser-Open
    // auf dem Runner).
    ["html", { open: "never" }],
  ],
  use: {
    baseURL: process.env.HA_URL ?? "http://localhost:8123",
  },
  projects: [
    {
      // chromium-only — der HA-Frontend-relevante Pfad; `npx playwright install chromium`
      // genügt (kein firefox/webkit-Download in der CI).
      name: "chromium",
      use: { browserName: "chromium" },
    },
  ],
});
