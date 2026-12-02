// e2e/helpers/diagnostics.ts — Failures-Evidenz für E2E-Tests: Console-Meldungen
// (inkl. Fehler), nicht abgefangene Page-Exceptions und fehlgeschlagene Netzwerk-Requests
// werden gesammelt und per test.info().attach als Test-Attachments abgelegt — sie landen
// mit test-results/ im CI-Artefakt-Upload (ci.yml, "Upload Playwright artifacts").
//
// Hintergrund: Der dritte 01-04-Lauf scheiterte am nicht erscheinenden „Add dashboard"-
// Dialog OHNE jede Fehler-Evidenz — der A11y-Snapshot zeigte nur das Fehlen des Dialogs.
// Console-/Pageerror-/Request-Fehlschläge sind die einzigen Signale, die erklären WARUM
// ein Dialog nicht öffnet (fehlgeschlagener Chunk-Import, JS-Fehler im Dialog-Loading,
// abgewiesener Ressourcen-Fetch). Ohne sie ist die Fehlersuche blind.
import type { Page } from "@playwright/test";
import { test } from "@playwright/test";

export interface PageDiagnostics {
  /** Alle gesammelten Evidenzen als Test-Attachments ablegen. */
  attach: (label: string) => void;
}

/** Seite instrumentieren: Console, Page-Errors und fehlgeschlagene Requests sammeln.
 *  Muss direkt nach dem newPage() aufgerufen werden, damit Meldungen vor dem ersten
 *  assert erfasst werden. */
export function instrumentPage(page: Page): PageDiagnostics {
  const consoleMessages: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];

  page.on("console", (message) => {
    consoleMessages.push(`[${message.type()}] ${message.text()}`);
  });
  page.on("pageerror", (error) => {
    pageErrors.push(String(error));
  });
  page.on("requestfailed", (request) => {
    failedRequests.push(
      `${request.method()} ${request.url()} — ${request.failure()?.errorText ?? "unknown"}`,
    );
  });

  return {
    attach: (label: string) => {
      const info = test.info();
      info.attach(`${label}-console`, {
        body: consoleMessages.join("\n") || "(keine Console-Meldungen)",
        contentType: "text/plain",
      });
      info.attach(`${label}-pageerrors`, {
        body: pageErrors.join("\n") || "(keine Page-Errors)",
        contentType: "text/plain",
      });
      info.attach(`${label}-requestfailed`, {
        body: failedRequests.join("\n") || "(keine fehlgeschlagenen Requests)",
        contentType: "text/plain",
      });
    },
  };
}
