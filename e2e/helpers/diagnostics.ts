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
import { writeFileSync } from "node:fs";

export interface PageDiagnostics {
  /** Alle gesammelten Evidenzen als Datei-Attachments ablegen (test-results/<test>/...). */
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
      // Datei-basierte Attachments: landen als Dateien in test-results/<test>/ und werden
      // mit dem CI-Artefakt-Upload hochgeladen (body-basierte Attachments bleiben in der
      // komprimierten Report-JSON unleserlich — Dateien sind direkt grep-bar).
      const writeAttachment = (name: string, content: string) => {
        const path = info.outputPath(`${label}-${name}.txt`);
        writeFileSync(path, content);
        info.attach(name, { path, contentType: "text/plain" });
      };
      writeAttachment("console", consoleMessages.join("\n") || "(keine Console-Meldungen)");
      writeAttachment("pageerrors", pageErrors.join("\n") || "(keine Page-Errors)");
      writeAttachment("requestfailed", failedRequests.join("\n") || "(keine fehlgeschlagenen Requests)");
    },
  };
}
