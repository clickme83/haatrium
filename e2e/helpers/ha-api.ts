// e2e/helpers/ha-api.ts — dünne HA-WebSocket-Hilfen für die E2E-Tests: haWsOpen (Auth-Handshake
// + id-zugeordnete Befehle) ursprünglich aus update-path.spec.ts, hierher extrahiert für die
// Wiederverwendung; getHaAtriumUrlPath liest den tatsächlichen URL-Pfad des angelegten
// HaAtrium-Dashboards aus lovelace/dashboards/list.
//
// Warum getHaAtriumUrlPath: Der Detail-Dialog leitet den url_path vom Titel ab — HA slugs
// „HaAtrium" zu „haatrium" (ohne Bindestrich) und PREFIXT dann „dashboard-" (dialog-lovelace-
// dashboard-detail.ts _fillUrlPath: baseSlug = `dashboard-${slugifyTitle}`), weil der Slug
// selbst keinen Bindestrich enthält. Das Dashboard lebt also unter /dashboard-haatrium/0 —
// der Plan nahm /haatrium/0 an (Plan-Annahme widerlegt durch den ersten echten Lauf). Statt
// die HA-Namenskonvention hart zu kodieren, liest der Test den Pfad aus der API — robust
// gegen Konventionsänderungen und beweist zugleich serverseitig, dass Create gegriffen hat.
export interface HaWsMessage {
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
export async function haWsOpen(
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
  await new Promise<void>((resolve) => {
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

  // Befehls-Kanal: jede Anfrage bekommt eine id; die Antwort wird über die id zugeordnet.
  let nextId = 1;
  const pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();
  ws.addEventListener("message", (event) => {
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

interface DashboardListEntry {
  title?: string;
  url_path?: string;
}

/** Den url_path des angelegten HaAtrium-Dashboards aus lovelace/dashboards/list lesen.
 *  Wirft sichtbar, wenn das Dashboard fehlt (Create nicht gegriffen) — kein stiller Fallback. */
export async function getHaAtriumUrlPath(haUrl: string, token: string): Promise<string> {
  const ha = await haWsOpen(haUrl, token);
  const dashboards = ((await ha.send("lovelace/dashboards/list")) ?? []) as DashboardListEntry[];
  ha.close();
  const entry = dashboards.find((dashboard) => dashboard.title === "HaAtrium");
  if (!entry?.url_path) {
    throw new Error(
      `Dashboard „HaAtrium" fehlt in lovelace/dashboards/list — der Create-Schritt des Dialogs griff nicht. ` +
        `Vorhandene Dashboards: ${dashboards.map((dashboard) => dashboard.title).join(", ") || "(leer)"}`,
    );
  }
  return entry.url_path;
}
