// src/element-registration.ts — Element-Registration-Wächter (P1d, FUND-01).
// Home Assistant ersetzt beim Start die window.customElements-Registry — Registrierungen,
// die vor dem Tausch liefen, landen in der veralteten Registry (DDN-1.14.1-Fehlerart:
// „Registrierung in die veraltete Registry"). Der Wächter verfolgt die eigenen Elemente und
// definiert sie nach dem Start-Signal in die dann aktuelle Registry neu; der
// customStrategies-Push wird über reRegister idempotent wiederholt (HA kann das Array beim
// Start ebenfalls ersetzt haben).
//
// Verhalten (01-03-PLAN.md Task 1):
//  (a) Start-Signal abwarten: customElements.whenDefined("home-assistant") (Promise) mit
//      Polling-Fallback (~500 ms setTimeout-Schleife), falls whenDefined in der Legacy-WebView
//      kein normales Promise-Verhalten zeigt.
//  (b) Signal feuert: ALLE übergebenen Elemente mit customElements.define(tag, ctor) in die
//      dann aktuelle Registry neu definieren und reRegister() aufrufen.
//  (c) Das Polling stoppt nach erfolgreicher Re-Registrierung (Intervall clearen).
//  (d) Defensiv: schlägt die Re-Definition fehl (z. B. bereits definiert), den Fehler
//      schlucken und trotzdem reRegister() ausführen — der Wächter darf die Bundle-Ausführung
//      niemals abbrechen.

/** Polling-Intervall des Start-Signal-Fallbacks (~500 ms, Legacy-WebViews — P8). */
const POLL_INTERVAL_MS = 500;

export function startElementRegistrationGuard(
  elements: Array<{ tag: string; ctor: CustomElementConstructor }>,
  reRegister: () => void,
): void {
  let settled = false;
  let pollTimer: ReturnType<typeof setTimeout> | undefined;

  // (b)+(d): Neu-Definition aller übergebenen Elemente in die aktuelle Registry. Ein Tag,
  // der bereits mit unserem Konstruktor definiert ist, wird übersprungen (idempotent);
  // Fehler beim define werden geschluckt. Gibt true zurück, wenn jedes Element in der
  // aktuellen Registry registriert ist.
  const ensureRegistered = (): boolean => {
    let registered = true;
    for (const element of elements) {
      try {
        if (customElements.get(element.tag) === element.ctor) {
          continue; // bereits in der aktuellen Registry definiert — nichts zu tun
        }
        customElements.define(element.tag, element.ctor);
      } catch {
        // (d) schlucken — z. B. bereits definiert oder die Registry lehnt ab. Das Element
        // ist nicht bestätigt registriert → das Polling bleibt aktiv und versucht es erneut.
        registered = false;
      }
    }
    return registered;
  };

  const fire = (): void => {
    if (settled) {
      return;
    }
    const registered = ensureRegistered();
    // (d) reRegister läuft auch bei fehlgeschlagener Definition — der Aufruf ist idempotent
    // (rePushCustomStrategies prüft vorhandene type-"haatrium"-Einträge, bevor pushed wird).
    reRegister();
    if (registered) {
      // (c) Polling stoppen — Signal empfangen und alle Elemente registriert.
      settled = true;
      if (pollTimer !== undefined) {
        clearTimeout(pollTimer);
        pollTimer = undefined;
      }
    }
  };

  // (a) Primäres Signal: „home-assistant" ist definiert (= HA hochgefahren). HA definiert
  // sein Haupt-Element beim Start; danach wird die Registry nicht mehr getauscht.
  try {
    const whenHomeAssistant = customElements.whenDefined("home-assistant");
    void Promise.resolve(whenHomeAssistant).then(
      () => fire(),
      () => {
        // whenDefined verwarf — Signalproblem der Legacy-WebView; der Polling-Fallback
        // bleibt aktiv.
      },
    );
  } catch {
    // whenDefined fehlt oder wirft in der Legacy-WebView — der Polling-Fallback bleibt
    // aktiv und übernimmt das Signal.
  }

  // (a) Polling-Fallback (~500 ms): deckt Legacy-WebViews ab, in denen das
  // whenDefined-Promise nie settled. fire() ist idempotent (bereits definierte Tags werden
  // übersprungen), deshalb kann das Polling gefahrlos parallel zum Primärsignal laufen.
  const poll = (): void => {
    if (settled) {
      return;
    }
    fire();
    if (!settled) {
      pollTimer = setTimeout(poll, POLL_INTERVAL_MS);
    }
  };
  pollTimer = setTimeout(poll, POLL_INTERVAL_MS);
}
