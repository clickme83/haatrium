// e2e/helpers/auth.ts — Frontend-Session per localStorage-Seed ("hassTokens"): der LLAT wird
// in den localStorage gelegt, aus dem das HA-Frontend seine Session liest.
//
// Warum kein Authorization-Header mehr? Der erste echte CI-Lauf (01-04, Run 46917173066)
// hat bewiesen, dass ein Bearer-Header KEINE Frontend-Session etabliert: Das HA-Frontend
// ist eine SPA — die Seite lädt statisch, die App verbindet sich danach mit EIGENEN
// Credentials (aus dem localStorage) über WebSocket. Ohne gespeicherte Tokens leitet
// getAuth() auf die Login-Seite um; der "Add dashboard"-Button existierte für den Test
// nie (alle drei E2E-Tests scheiterten mit "element(s) not found"). Genau dieser Failure-
// Mode war im Design vorhergesehen ("fällt die Dashboard-Seite auf die Login-Seite
// zurück, bricht der Test sichtbar rot") — hier ist der dokumentierte Umbau.
//
// Mechanismus (HA-Frontend-Quelle, verifiziert gegen home-assistant/frontend):
// - src/common/auth/token_storage.ts: die App liest ihre Tokens aus
//   localStorage["hassTokens"] (JSON, Typ AuthData aus home-assistant-js-websocket).
// - src/entrypoints/core.ts: getAuth({... loadTokens}) kehrt MIT gespeicherten Tokens
//   direkt zurück (kein Login-Umleit), wenn data.hassUrl === dem aktuellen hassUrl
//   (build-Define __HASS_URL__ = `${location.protocol}//${location.host}` — exakt der
//   Seiten-Origin) UND der access_token nicht abgelaufen ist (expires in der Zukunft,
//   sonst würde der Refresh-Grant laufen — ein LLAT ist nicht refreshbar).
// - Danach verbindet createConnection({auth}) mit access_token = LLAT über WebSocket
//   ({type:"auth", access_token}) — derselbe Auth-Weg, den prepare-e2e.mjs bereits
//   erfolgreich nutzt (der LLAT ist für die WS-Auth validiert).
//
// Der Seed läuft über context.addInitScript: VOR jedem Seiten-Script gesetzt, also
// bevor die App loadTokens() aufruft. Das Token erscheint nie in Logs, Assertions oder
// Fehlertexten (D-06) — es steht nur im (flüchtigen) Browser-Profil des Kontexts.
import type { Browser, BrowserContext } from "@playwright/test";

/** Wie lange der geseedete access_token gültig sein soll (ms, ab Seiten-Load).
 *  Reichlich bemessen: Der komplette E2E-Lauf dauert Minuten — LLAT-JWTs aus
 *  ludeeus/setup-homeassistant werden mit Stunden-Frist erstellt. */
const SEED_TOKEN_LIFETIME_MS = 2 * 60 * 60 * 1000; // 2 h

/** hassUrl normalisieren: Der Seiten-Origin hat nie einen trailing slash, und getAuth()
 *  vergleicht data.hassUrl === hassUrl EXAKT (string-gleich). */
function normalizeBaseUrl(haUrl: string): string {
  return haUrl.replace(/\/+$/, "");
}

export async function haContext(
  browser: Browser,
  haUrl: string,
  token: string,
): Promise<BrowserContext> {
  const baseUrl = normalizeBaseUrl(haUrl);
  const context = await browser.newContext({ baseURL: baseUrl });

  // Session-Seed: localStorage["hassTokens"] in der Form von AuthData
  // (home-assistant-js-websocket lib/auth.ts): hassUrl (muss exakt dem Origin
  // entsprechen), clientId null, access_token = LLAT, expires in der Zukunft
  // (kein Refresh-Versuch), refresh_token leer (nicht refreshbar — bewusst).
  await context.addInitScript(
    ({ url, accessToken, lifetimeMs }) => {
      window.localStorage.setItem(
        "hassTokens",
        JSON.stringify({
          hassUrl: url,
          clientId: null,
          expires: Date.now() + lifetimeMs,
          refresh_token: "",
          access_token: accessToken,
          expires_in: Math.floor(lifetimeMs / 1000),
        }),
      );
    },
    { url: baseUrl, accessToken: token, lifetimeMs: SEED_TOKEN_LIFETIME_MS },
  );

  return context;
}
