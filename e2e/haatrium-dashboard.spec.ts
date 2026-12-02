// e2e/haatrium-dashboard.spec.ts — FUND-01-E2E: der echte UI-Beweis für den
// „Community dashboards"-Mechanismus (Add-Dashboard-Dialog durchklicken — nicht nur die
// Assertions-Alternative) plus die Ladezeit-Regression „Load < 5 s" normal und unter
// CDP-Netzwerk-Drossel (Legacy-Sim, P8) plus die Versionsanzeige-Behauptungen (D-11).
//
// Der Lauf findet in der CI statt (ci.yml — frischer Docker-HA pro Lauf via
// ludeeus/setup-homeassistant; prepare-e2e hat Bundle + Lovelace-Resource installiert).
// HA_URL/HA_TOKEN sind Runner-Env (D-06): das Token wird nie ausgegeben.
//
// Reihenfolge-Pflicht aus der offiziellen Doku (Pitfall 3): „The resource has to be loaded
// for the dialog to see it. After adding or updating it, reload the page and open the dialog
// again." — daher: Initial-Load → EIN page.reload() → erst dann den Dialog öffnen.
import { expect, test } from "@playwright/test";
import { haContext } from "./helpers/auth";
import { instrumentPage } from "./helpers/diagnostics";
import { getHaAtriumUrlPath } from "./helpers/ha-api";
import { throttleLegacy } from "./helpers/throttle";

/** Sichtbarkeits-Budget für Assertion-Checks (großzügig) — das 5s-Budget prüft `elapsed`. */
const VISIBILITY_TIMEOUT_MS = 10_000;

/** Sichtbare Version auf der Willkommens-Karte (D-11 — aus package.json via __VERSION__). */
const EXPECTED_CARD_VERSION = "HaAtrium v0.1.0-beta.1";

/** console.info-Meldung beim Modul-Load (D-11 — __VERSION__-Stempel aus build.mjs). */
const EXPECTED_CONSOLE_INFO = "HaAtrium 0.1.0-beta.1 geladen";

/** Ladezeit-Budget (P1 — MAX_WAIT_STRATEGY_LOAD = 5000 aus dem HA-Frontend-Quellcode). */
const LOAD_BUDGET_MS = 5000;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Umgebungsvariable ${name} ist nicht gesetzt — der E2E-Lauf braucht sie ` +
        `(CI: ludeeus/setup-homeassistant Outputs; lokal: Test-Instanz). Kein stiller Skip: ` +
        `ein fehlendes Env muss sichtbar rot laufen, sonst verschluckt die CI einen Verdrahtungsfehler.`,
    );
  }
  return value;
}

test("HaAtrium appears under Community dashboards and loads < 5 s", async ({ browser }) => {
  const haUrl = requireEnv("HA_URL");
  const token = requireEnv("HA_TOKEN");

  // (a) console.info-Erfassung: Listener VOR der Navigation anhängen (D-11)
  const context = await haContext(browser, haUrl, token);
  const page = await context.newPage();
  const consoleMessages: string[] = [];
  page.on("console", (message) => consoleMessages.push(message.text()));
  // Failures-Evidenz: Console-/Pageerror-/Request-Fehlschläge landen als Attachments im
  // Artefakt-Upload — der dritte Lauf scheiterte am nicht öffnenden Dialog ohne jede Spur.
  const diagnostics = instrumentPage(page);

  try {
    // (b) Initial-Load nach der Resource-Registrierung (prepare-e2e) und EINMAL Reload —
    // Pitfall 3: das Bundle muss geladen sein, bevor der Dialog den Eintrag sieht.
    await page.goto("/");
    await page.reload();

    // (c) Echte UI-Sequenz: Settings → Dashboards → Add Dashboard → „Community dashboards"
    //     → Eintrag „HaAtrium" → Create. Die direkte URL /config/lovelace/dashboards ist die
    //     Settings→Dashboards-Liste (robuster als Menü-Klicks); die Dialog-Interaktion selbst
    //     wird durchgeklickt — genau der Anlage-Weg, den ein Nutzer geht. Achtung: /config/dashboard
    //     (ohne /lovelace) ist die Config-ÜBERSICHT — der erste CI-Lauf (01-04) zeigte, dass der
    //     Add-Dashboard-Button nur auf /config/lovelace/dashboards existiert (HA-Frontend:
    //     src/panels/config/ha-panel-config.ts Route "dashboard" → ha-config-dashboard =
    //     Übersichtsseite; die Picker-Liste mit dem FAB-Button liegt in
    //     src/panels/config/lovelace/dashboards/ha-config-lovelace-dashboards.ts).
    await page.goto("/config/lovelace/dashboards");
    const addDashboardButton = page.getByRole("button", { name: /add dashboard/i });
    await expect(addDashboardButton).toBeVisible({ timeout: VISIBILITY_TIMEOUT_MS });
    await addDashboardButton.click();

    // Dialog: Abschnitt „Community dashboards" — der Eintrag kommt aus window.customStrategies
    // (Pitfall 3: erst nach dem Resource-Load sichtbar — der Reload oben hat das sichergestellt).
    await expect(page.getByText("Community dashboards")).toBeVisible({
      timeout: VISIBILITY_TIMEOUT_MS,
    });
    const haatriumEntry = page.getByText("HaAtrium", { exact: true }).first();
    await expect(haatriumEntry).toBeVisible();
    await haatriumEntry.click();

    // Anlage-Formular: Titel-Vorschlag stammt aus getCreateSuggestions — Create schließt ab
    const createButton = page.getByRole("button", { name: "Create" });
    await expect(createButton).toBeVisible({ timeout: VISIBILITY_TIMEOUT_MS });
    await createButton.click();

    // (d) Zum angelegten Dashboard navigieren — Startzeit VOR der Navigation (Frischer
    //     Container, Titel „HaAtrium"). Der url_path kommt aus der API (lovelace/dashboards/
    //     list): HA slugs „HaAtrium" zu „haatrium" und prefixt „dashboard-" (Detail-Dialog
    //     _fillUrlPath) — der erste echte Lauf bewies /dashboard-haatrium, nicht das im Plan
    //     angenommene /haatrium. Die Messung läuft bis zur SICHTBAREN Willkommens-Karte —
    //     genau der Moment, in dem der Nutzer das Dashboard sieht.
    const dashboardPath = await getHaAtriumUrlPath(haUrl, token);
    const start = Date.now();
    await page.goto(`/${dashboardPath}/0`);
    const welcome = page.locator("haatrium-welcome");
    await expect(welcome).toBeVisible({ timeout: VISIBILITY_TIMEOUT_MS });
    const elapsed = Date.now() - start;

    // (e) Assertions: Ladezeit < 5000 ms (P1), Karte sichtbar, Version auf der Karte (D-11)
    //     und die console.info-Meldung aus dem Modul-Load (D-11).
    expect(elapsed).toBeLessThan(LOAD_BUDGET_MS);
    await expect(welcome).toContainText(EXPECTED_CARD_VERSION);
    expect(consoleMessages.join("\n")).toContain(EXPECTED_CONSOLE_INFO);
  } catch (error) {
    diagnostics.attach("failure");
    throw error;
  }

  await context.close();
});

test("Legacy sim: loads < 5 s throttled", async ({ browser }) => {
  const haUrl = requireEnv("HA_URL");
  const token = requireEnv("HA_TOKEN");

  const context = await haContext(browser, haUrl, token);
  const page = await context.newPage();
  const diagnostics = instrumentPage(page);

  // Drosselprofil „Wandtablet-WLAN" aktivieren (P8) — dann dieselben Sichtbarkeits- und
  // Ladezeit-Assertions wie im Normalfall: die 5-Sekunden-Frist gilt auch für Legacy-WebViews.
  await throttleLegacy(page);

  try {
    const start = Date.now();
    // url_path aus der API (nicht hartkodiert — s. Kommentar in Test 1)
    const dashboardPath = await getHaAtriumUrlPath(haUrl, token);
    await page.goto(`/${dashboardPath}/0`);
    const welcome = page.locator("haatrium-welcome");
    await expect(welcome).toBeVisible({ timeout: VISIBILITY_TIMEOUT_MS });
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(LOAD_BUDGET_MS);
  } catch (error) {
    diagnostics.attach("failure");
    throw error;
  }

  await context.close();
});
