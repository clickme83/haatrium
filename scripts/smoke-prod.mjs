#!/usr/bin/env node
// scripts/smoke-prod.mjs — D-08: lokaler Beta-Smoke-Test gegen die ECHTE HA-Produktion.
// Läuft NIE in der CI — KEIN Workflow referenziert dieses Skript (der Produktions-Test ist
// ausschließlich lokal; nach jedem pre-release ausführen).
//
// Aufruf (URL + Token aus der lokalen Secrets-Datei — Zeilen 4 und 5; Extraktion per sed in
// Shell-Variablen, das Token erscheint nie in Ausgaben oder Logs):
//   HA_URL="$(sed -n '4p' "$SECRETS_FILE")" HA_TOKEN="$(sed -n '5p' "$SECRETS_FILE")" npm run smoke:prod
//
// Das Skript liest nur die Env-Variablen HA_URL und HA_TOKEN und gibt NIE ein Token aus —
// Fehlermeldungen enthalten keine Header-Werte (Pitfall 9).
//
// Dashboard-Findung: per HA-WebSocket lovelace/dashboards/list (der dokumentierte API-Vertrag,
// derselbe wie in scripts/prepare-e2e.mjs; ein REST-GET /api/lovelace/dashboards ist nicht für
// alle HA-Versionen verifizierbar — deshalb der WebSocket-Weg). Selektion: der Eintrag mit
// url_path „haatrium" bzw. Titel „HaAtrium". Der erste smoke:prod-Lauf nach dem Beta-Release
// (01-05 Task 2) validiert den Endpunkt gegen die laufende Produktion.
//
// Der WS-Client ist bewusst als Eigenkopie in diesem Skript enthalten (statt eines Imports aus
// prepare-e2e.mjs, dessen main() bei einem Import liefe): beide Skripte haben getrennte
// Lebenszyklen (CI vs. lokal-Produktion) — eine Änderung am einen darf das andere nicht brechen.
//
// Exit-Codes: 0 = OK; 1 = Usage-Fehler (fehlende Env); 2 = Laufzeitfehler oder fehlgeschlagene
// Assertion (Diagnose-Zeile + Exit != 0). --help druckt Usage und beendet mit 0.
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

/** Ladezeit-Budget (P1 — MAX_WAIT_STRATEGY_LOAD = 5000 aus dem HA-Frontend-Quellcode). */
const LOAD_BUDGET_MS = 5000;

/** Sichtbarkeits-Budget für das Warten auf die Karte (großzügig) — das 5s-Budget prüft elapsed. */
const VISIBILITY_TIMEOUT_MS = 10_000;

function usage() {
  console.log("Usage: HA_URL=<ha-url> HA_TOKEN=<long-lived-token> npm run smoke:prod");
  console.log("  HA_URL   — Basis-URL der HA-Produktion (Secrets-Datei Zeile 4)");
  console.log("  HA_TOKEN — Long-Lived Access Token (Secrets-Datei Zeile 5); nie ausgeben");
}

/** HA-WebSocket-Client (Node-22-globales WebSocket): Auth-Handshake + id-zugeordnete Befehle.
 *  http(s)://-URLs werden zu ws(s):// umgeschrieben (WebSocket-Schema-Pflicht). */
async function haWsOpen(url, token) {
  const wsUrl = `${url.replace(/\/+$/, "").replace(/^http/, "ws")}/api/websocket`;
  const ws = new WebSocket(wsUrl);

  await new Promise((resolve, reject) => {
    ws.addEventListener("open", () => resolve(), { once: true });
    ws.addEventListener("error", () => reject(new Error(`WebSocket-Verbindung zu ${url} fehlgeschlagen (Produktion erreichbar?)`)), { once: true });
  });

  // Auth-Handshake: auth_required → {type:"auth", access_token} → auth_ok
  await new Promise((resolve) => {
    const onMessage = (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.type === "auth_required") {
        ws.removeEventListener("message", onMessage);
        resolve();
      }
    };
    ws.addEventListener("message", onMessage);
  });
  const authOk = new Promise((resolve, reject) => {
    const onMessage = (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.type === "auth_ok") {
        ws.removeEventListener("message", onMessage);
        resolve();
      } else if (msg.type === "auth_invalid") {
        ws.removeEventListener("message", onMessage);
        reject(new Error("HA-WebSocket-Auth fehlgeschlagen (HA_TOKEN ungültig)"));
      }
    };
    ws.addEventListener("message", onMessage);
  });
  ws.send(JSON.stringify({ type: "auth", access_token: token }));
  await authOk;

  // Befehl-Kanal: id-zugeordnete Antworten
  let nextId = 1;
  const pending = new Map();
  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id === undefined) return;
    const entry = pending.get(msg.id);
    if (!entry) return;
    pending.delete(msg.id);
    if (msg.success) entry.resolve(msg.result);
    else entry.reject(new Error(`HA-WebSocket-Befehl fehlgeschlagen: ${JSON.stringify(msg)}`));
  });

  return {
    send: (type, extra = {}) => {
      const id = nextId++;
      const promise = new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
      ws.send(JSON.stringify({ id, type, ...extra }));
      return promise;
    },
    close: () => ws.close(),
  };
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    usage();
    process.exit(0);
  }
  const haUrl = process.env.HA_URL;
  const token = process.env.HA_TOKEN;
  if (!haUrl || !token) {
    usage();
    process.exit(1);
  }

  // Erwartete Version aus package.json (D-10: EINE Quelle für die Version; der Vergleichswert
  // steht im Skript-Kontrakt — smoke:prod läuft nach einem Release mit dem gerade releaseden Stand).
  const { version } = JSON.parse(readFileSync("package.json", "utf8"));

  // (a) HaAtrium-Dashboard per HA-API finden (lovelace/dashboards/list) und den URL-Pfad ableiten
  const ha = await haWsOpen(haUrl, token);
  const dashboards = (await ha.send("lovelace/dashboards/list")) ?? [];
  const haatriumDashboard = dashboards.find(
    (dashboard) => dashboard.url_path === "haatrium" || dashboard.title === "HaAtrium",
  );
  if (!haatriumDashboard) {
    ha.close();
    throw new Error(
      "Kein HaAtrium-Dashboard auf der Produktion gefunden — erst das Dashboard über " +
        "Community dashboards anlegen (siehe README) und smoke:prod erneut ausführen.",
    );
  }
  const dashboardPath = String(haatriumDashboard.url_path ?? "haatrium");
  ha.close();

  // (b) Playwright: frischer Kontext mit Bearer-Header, console.info mitschneiden,
  //     zum Dashboard navigieren und die Ladezeit nehmen (bis zur sichtbaren Karte)
  const browser = await chromium.launch();
  let elapsed = -1;
  let cardText = "";
  let consoleText = "";
  try {
    const context = await browser.newContext({
      baseURL: haUrl,
      extraHTTPHeaders: { Authorization: `Bearer ${token}` },
    });
    const page = await context.newPage();
    const consoleMessages = [];
    page.on("console", (message) => consoleMessages.push(message.text()));

    const start = Date.now();
    await page.goto(`/${dashboardPath}/0`);
    await page.locator("haatrium-welcome").waitFor({ state: "visible", timeout: VISIBILITY_TIMEOUT_MS });
    elapsed = Date.now() - start;

    cardText = await page.locator("haatrium-welcome").innerText();
    consoleText = consoleMessages.join("\n");
    await context.close();
  } finally {
    await browser.close();
  }

  // (c) Assertions: Karte sichtbar (durch das waitFor gegeben), elapsed < 5000,
  //     Kartentext mit der erwarteten Version, console.info mit derselben Version (D-11)
  const failures = [];
  if (elapsed >= LOAD_BUDGET_MS) {
    failures.push(`Ladezeit ${elapsed} ms >= ${LOAD_BUDGET_MS} ms`);
  }
  if (!cardText.includes(`HaAtrium v${version}`)) {
    failures.push(`Willkommens-Karte zeigt nicht „HaAtrium v${version}"`);
  }
  if (!consoleText.includes(`HaAtrium ${version} geladen`)) {
    failures.push(`console.info „HaAtrium ${version} geladen" nicht gefunden`);
  }

  // (d) Output-Vertrag: „smoke:prod OK — HaAtrium <version> geladen in <ms> ms (< 5000)"
  //     + Exit 0; jede Verletzung: Diagnose-Zeile(n) + Exit != 0
  if (failures.length > 0) {
    for (const failure of failures) {
      console.error(`smoke:prod FEHLER: ${failure}`);
    }
    console.error(`smoke:prod: fehlgeschlagen (HaAtrium ${version}, Ladezeit ${elapsed} ms, Budget < ${LOAD_BUDGET_MS} ms)`);
    process.exit(2);
  }
  console.log(`smoke:prod OK — HaAtrium ${version} geladen in ${elapsed} ms (< ${LOAD_BUDGET_MS})`);
  process.exit(0);
}

main().catch((error) => {
  console.error(`smoke:prod fehlgeschlagen: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(2);
});
