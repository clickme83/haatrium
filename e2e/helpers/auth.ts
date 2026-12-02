// e2e/helpers/auth.ts — LLAT-Auth per Authorization-Header: der dokumentierte Skript-Weg
// (contributors.home-assistant.io: „Every request needs an access token in the Authorization
// header … create a long-lived access token on your profile"). haContext erstellt einen
// Playwright-Browser-Kontext, der den Bearer-Header auf JEDEN Request mitträgt und als
// baseURL die HA-URL setzt — relative Navigationen (page.goto("/haatrium/0")) gehen direkt
// an die getestete Instanz.
//
// WICHTIG — Fehlerbild „Login-Seite": Fällt die Dashboard-Seite auf die Login-Seite
// zurück (Header-Auth etabliert keine Frontend-Session), bricht der Test sichtbar rot —
// das ist beabsichtigt. Dokumentierter Umbau-Pfad: Onboarding-/Token-Flow aus RESEARCH A6
// (die offiziellen /api/onboarding-Endpunkte sind dokumentiert und verifiziert). Es gibt
// KEIN automatisches Umgehen der Auth — der erste CI-Lauf validiert diesen Pfad (01-04).
// Das Token selbst erscheint nie in Logs, Assertions oder Fehlertexten (D-06: Tokens der
// Runner-Umgebung dürfen nie in Logs landen).
import type { Browser, BrowserContext } from "@playwright/test";

export async function haContext(
  browser: Browser,
  haUrl: string,
  token: string,
): Promise<BrowserContext> {
  return browser.newContext({
    baseURL: haUrl,
    extraHTTPHeaders: { Authorization: `Bearer ${token}` },
  });
}
