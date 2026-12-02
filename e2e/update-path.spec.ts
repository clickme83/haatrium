// e2e/update-path.spec.ts — FUND-03-E2E-Proxy: Ressourcen-Ersatz ohne Cache-Clear.
// HACS ersetzt bei einem Update die Ressourcen-URL (mit Version-Parameter als
// Cache-Busting) — genau dieser Mechanismus wird hier simuliert: die Lovelace-Resource wird
// per HA-WebSocket auf die Stub-URL (/local/haatrium-old.js?v=1) umgestellt, ein frischer
// Browser-Kontext lädt das Dashboard und sieht die OLD-Version; dann wird die Resource auf
// /local/haatrium.js?v=2 zurückgestellt und ein erneuter frischer Kontext lädt das echte
// Bundle — OHNE jeden Cache-Clear. Der Wechsel der URL-Version-Parameter (v=1/v=2) ist der
// Cache-Busting-Mechanismus, den HACS bei echten Updates verwendet — die neue URL ist eine
// andere Ressource und umgeht den HTTP-Cache, ohne dass jemand den Cache leeren müsste.
//
// Abhängigkeit (beabsichtigt, serielle Ausführung — workers: 1): das HaAtrium-Dashboard
// /haatrium/0 wurde von e2e/haatrium-dashboard.spec.ts über den echten Dialog-Flow angelegt.
// Beide Specs teilen sich denselben frischen Docker-HA (D-06).
//
// Die WebSocket-Verbindung nutzt das Node-22-globale WebSocket (undici) — kein extra
// Paket. Das Token (HA_TOKEN) wird NIE in Logs, Assertions oder Fehlertexten ausgegeben.
import { expect, test } from "@playwright/test";
import { haContext } from "./helpers/auth";
import { instrumentPage } from "./helpers/diagnostics";

/** Sichtbarkeits-Budget für Assertion-Checks (großzügig) — der Test misst keine Zeit. */
const VISIBILITY_TIMEOUT_MS = 10_000;

/** OLD-Marker der Stub-Strategy (prepare-e2e generiert die markdown-Card mit diesem Text). */
const OLD_MARKER = "OLD-0.0.0-e2e";

/** Sichtbare Version auf der echten Willkommens-Karte (D-11 — __VERSION__-Stempel). */
const EXPECTED_CARD_VERSION = "HaAtrium v0.1.0-beta.1";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Umgebungsvariable ${name} ist nicht gesetzt — der E2E-Lauf braucht sie ` +
        `(CI: ludeeus/setup-homeassistant Outputs; lokal: Test-Instanz).`,
    );
  }
  return value;
}

/** Pfad einer URL ohne Query-Teil („/local/haatrium.js?v=2" → „/local/haatrium.js"). */
function urlPath(url: string): string {
  return url.split("?")[0] ?? "";
}

interface HaWsMessage {
  id?: number;
  type?: string;
  success?: boolean;
  result?: unknown;
}

/**
 * HA-WebSocket-Client (Node-22-globales WebSocket): verbindet gegen HA_URL/api/websocket,
 * macht den Auth-Handshake ({type:"auth", access_token} — der dokumentierte WS-Weg) und
 * bietet send(type, extra) mit id-zugeordneten Antworten. HTTP-URLs werden zu ws/wss
 * umgeschrieben (die WebSocket-Konstruktor-Spezifikation verlangt das ws/wss-Schema).
 */
async function haWsOpen(
  url: string,
  token: string,
): Promise<{
  send: (type: string, extra?: Record<string, unknown>) => Promise<unknown>;
  close: () => void;
}> {
  const wsUrl = `${url.replace(/\/+$/, "").replace(/^http/, "ws")}/api/websocket`;
  const ws = new WebSocket(wsUrl);

  await new Promise<void>((resolve, reject) => {
    ws.addEventListener("open", () => resolve(), { once: true });
    ws.addEventListener(
      "error",
      () => reject(new Error(`WebSocket-Verbindung zu ${url} fehlgeschlagen (Container läuft?)`)),
      { once: true },
    );
  });

  // Auth-Handshake: Server sendet auth_required → Client antwortet mit dem Token → auth_ok
  await new Promise<void>((resolve, reject) => {
    const onMessage = (event: MessageEvent): void => {
      const msg = JSON.parse(String(event.data)) as HaWsMessage;
      if (msg.type === "auth_required") {
        ws.removeEventListener("message", onMessage);
        resolve();
      }
    };
    ws.addEventListener("message", onMessage);
  });
  const authOk = new Promise<void>((resolve, reject) => {
    const onMessage = (event: MessageEvent): void => {
      const msg = JSON.parse(String(event.data)) as HaWsMessage;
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

  // Befehl-Kanal: jede Anfrage bekommt eine id; die Antwort wird über die id zugeordnet.
  let nextId = 1;
  const pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();
  ws.addEventListener("message", (event: MessageEvent) => {
    const msg = JSON.parse(String(event.data)) as HaWsMessage;
    if (msg.id === undefined) {
      return; // Events (z. B. auth-Meldungen) gehören keinem Befehl
    }
    const entry = pending.get(msg.id);
    if (!entry) {
      return;
    }
    pending.delete(msg.id);
    if (msg.success) {
      entry.resolve(msg.result);
    } else {
      entry.reject(new Error(`HA-WebSocket-Befehl (id=${msg.id}) fehlgeschlagen`));
    }
  });

  return {
    send: (type: string, extra: Record<string, unknown> = {}) => {
      const id = nextId++;
      const result = new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
      ws.send(JSON.stringify({ id, type, ...extra }));
      return result;
    },
    close: () => ws.close(),
  };
}

test("Update path: resource swap without cache clear", async ({ browser }) => {
  const haUrl = requireEnv("HA_URL");
  const token = requireEnv("HA_TOKEN");

  // (a) Per Node-WebSocket mit der HA-Instanz verbinden und authentifizieren
  const ha = await haWsOpen(haUrl, token);

  // (b) lovelace/resources/list → den /local/haatrium.js-Eintrag finden (prepare-e2e hat ihn
  //     registriert; resource_id wird für das Update gebraucht)
  const resources = (await ha.send("lovelace/resources/list")) as Array<Record<string, unknown>>;
  const haatriumEntry = resources.find((entry) => urlPath(String(entry.url ?? "")) === "/local/haatrium.js");
  expect(haatriumEntry, "Lovelace-Resource /local/haatrium.js muss registriert sein (prepare-e2e)").toBeTruthy();
  const resourceId = String(haatriumEntry?.id ?? haatriumEntry?.resource_id ?? "");
  expect(resourceId, "resource_id fehlt im lovelace/resources/list-Ergebnis").not.toBe("");

  // (c) Ressourcen-URL auf die Stub-URL umstellen — eigene URL (?v=1) → kein HTTP-Cache-
  //     Konflikt mit der echten Version, genau HACS' Ressourcen-Ersatz bei Updates.
  await ha.send("lovelace/resources/update", {
    resource_id: resourceId,
    url: "/local/haatrium-old.js?v=1",
    res_type: "module",
  });

  // (d) NEUEN Browser-Kontext öffnen (frischer HTTP-Cache — der Kontext-Cache ist isoliert)
  //     und das Dashboard laden: die Stub-Strategy rendert die markdown-Card mit dem
  //     OLD-Marker — sichtbarer Beweis, dass die alte Ressource geladen wurde.
  const oldContext = await haContext(browser, haUrl, token);
  const oldPage = await oldContext.newPage();
  const oldDiagnostics = instrumentPage(oldPage);
  try {
    await oldPage.goto("/haatrium/0");
    await expect(oldPage.getByText(OLD_MARKER)).toBeVisible({ timeout: VISIBILITY_TIMEOUT_MS });
  } catch (error) {
    oldDiagnostics.attach("failure-old");
    throw error;
  }
  await oldContext.close();

  // (e) Per WebSocket die Ressource zurückstellen — neue URL (?v=2): der Version-Parameter
  //     wechselt und umgeht damit den HTTP-Cache (HACS-Cache-Busting bei echten Updates).
  await ha.send("lovelace/resources/update", {
    resource_id: resourceId,
    url: "/local/haatrium.js?v=2",
    res_type: "module",
  });

  // (f) Erneut einen frischen Kontext öffnen und das Dashboard OHNE jeden Cache-Clear laden:
  //     das echte Bundle wird geladen — haatrium-welcome sichtbar und die echte Version.
  const newContext = await haContext(browser, haUrl, token);
  const newPage = await newContext.newPage();
  const newDiagnostics = instrumentPage(newPage);
  try {
    await newPage.goto("/haatrium/0");
    await expect(newPage.locator("haatrium-welcome")).toBeVisible({ timeout: VISIBILITY_TIMEOUT_MS });
    await expect(newPage.locator("haatrium-welcome")).toContainText(EXPECTED_CARD_VERSION);
  } catch (error) {
    newDiagnostics.attach("failure-new");
    throw error;
  }
  await newContext.close();

  ha.close();
});
