// tests/element-registration.test.ts — Wächter-Unit-Tests (FUND-01, P1d): Re-Definition nach
// HA-Registry-Tausch, idempotenter customStrategies-Re-Push, Polling-Fallback mit Stopp und
// verschluckte define-Fehler. Gemockte Globals (vi.stubGlobal für window/customElements) im
// node-Environment — kein echtes DOM. Die Tests (b1)/(b2) importieren den echten Bundle-Kopf
// (src/index.ts) und verifizieren das reale rePushCustomStrategies-Verhalten.
import { afterEach, describe, expect, it, vi } from "vitest";
import { startElementRegistrationGuard } from "../src/element-registration";

interface CustomStrategyEntry {
  type: string;
  strategyType: string;
  name?: string;
  description?: string;
  documentationURL?: string;
}

interface WindowLike {
  customStrategies?: CustomStrategyEntry[];
}

function createMockRegistry(options: { defineThrows?: boolean } = {}) {
  const defined = new Map<string, unknown>();
  const whenDefinedWaiters = new Map<string, Array<() => void>>();
  const defineCalls: Array<{ tag: string; ctor: unknown }> = [];

  const registry = {
    /** Aufzeichnung aller define-Aufrufe (tag + ctor) für Assertions. */
    defineCalls,
    define(tag: string, ctor: unknown): void {
      defineCalls.push({ tag, ctor });
      if (options.defineThrows) {
        throw new Error("mock registry rejected the definition");
      }
      defined.set(tag, ctor);
    },
    get(tag: string): unknown {
      return defined.get(tag);
    },
    whenDefined(tag: string): Promise<void> {
      return new Promise<void>((resolve) => {
        if (defined.has(tag)) {
          resolve();
          return;
        }
        const waiters = whenDefinedWaiters.get(tag) ?? [];
        waiters.push(resolve);
        whenDefinedWaiters.set(tag, waiters);
      });
    },
    /** Löst das whenDefined-Promise für tag (simuliert „Element wurde definiert"). */
    resolveWhenDefined(tag: string): void {
      defined.set(tag, `mock-${tag}-element`);
      const waiters = whenDefinedWaiters.get(tag) ?? [];
      for (const resolve of waiters) {
        resolve();
      }
      whenDefinedWaiters.set(tag, []);
    },
  };
  return registry;
}

function makeCtor(name: string): CustomElementConstructor {
  // Test-Elemente brauchen keine HTMLElement-Struktur — der Wächter vergleicht nur
  // Referenzgleichheit (get(tag) === ctor) und reicht die Konstruktoren an define() durch.
  const ctor = class {};
  Object.defineProperty(ctor, "name", { value: name });
  return ctor as unknown as CustomElementConstructor;
}

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("element-registration guard (P1d — FUND-01)", () => {
  it("re-defines after registry swap: whenDefined resolves → define called for both tags with the passed ctors, reRegister executed", async () => {
    const registry = createMockRegistry();
    vi.stubGlobal("customElements", registry);
    vi.useFakeTimers();
    const ctorStrategy = makeCtor("StrategyElement");
    const ctorWelcome = makeCtor("WelcomeElement");
    let reRegisterCalls = 0;

    startElementRegistrationGuard(
      [
        { tag: "ll-strategy-dashboard-haatrium", ctor: ctorStrategy },
        { tag: "haatrium-welcome", ctor: ctorWelcome },
      ],
      () => {
        reRegisterCalls += 1;
      },
    );

    // Das Start-Signal feuert („home-assistant" definiert) → fire() läuft über das Promise
    registry.resolveWhenDefined("home-assistant");
    await vi.advanceTimersByTimeAsync(10);

    // (b) beide Tags wurden (erneut) mit den übergebenen Konstruktoren definiert …
    expect(registry.defineCalls).toEqual([
      { tag: "ll-strategy-dashboard-haatrium", ctor: ctorStrategy },
      { tag: "haatrium-welcome", ctor: ctorWelcome },
    ]);
    // … und reRegister wurde ausgeführt
    expect(reRegisterCalls).toBe(1);

    // (c) nach der erfolgreichen Re-Registrierung bleibt es dabei — keine weiteren Aufrufe
    await vi.advanceTimersByTimeAsync(5000);
    expect(reRegisterCalls).toBe(1);
    expect(registry.defineCalls).toHaveLength(2);
  });

  it("polling fallback and stop: whenDefined never resolves → polling via fake timers → re-definition + reRegister run once, interval ended", async () => {
    const registry = createMockRegistry(); // whenDefined("home-assistant") bleibt ewig pending
    vi.stubGlobal("customElements", registry);
    vi.useFakeTimers();
    const ctorStrategy = makeCtor("PollingStrategy");
    const ctorWelcome = makeCtor("PollingWelcome");
    let reRegisterCalls = 0;

    startElementRegistrationGuard(
      [
        { tag: "ll-strategy-dashboard-haatrium", ctor: ctorStrategy },
        { tag: "haatrium-welcome", ctor: ctorWelcome },
      ],
      () => {
        reRegisterCalls += 1;
      },
    );

    // Ein Poll-Intervall (~500 ms) vergeht → das Polling übernimmt das Signal
    await vi.advanceTimersByTimeAsync(500);

    // Re-Definition + reRegister liefen genau einmal …
    expect(reRegisterCalls).toBe(1);
    expect(registry.defineCalls).toEqual([
      { tag: "ll-strategy-dashboard-haatrium", ctor: ctorStrategy },
      { tag: "haatrium-welcome", ctor: ctorWelcome },
    ]);

    // … und das Intervall ist beendet: weitere verstrichene Zeit löst nichts mehr aus
    await vi.advanceTimersByTimeAsync(10000);
    expect(reRegisterCalls).toBe(1);
    expect(registry.defineCalls).toHaveLength(2);
  });

  it("define failure is swallowed: registry rejects the definition → reRegister still runs, the guard does not throw", async () => {
    const registry = createMockRegistry({ defineThrows: true });
    vi.stubGlobal("customElements", registry);
    vi.useFakeTimers();
    const ctor = makeCtor("RejectedElement");
    let reRegisterCalls = 0;

    expect(() =>
      startElementRegistrationGuard([{ tag: "ll-strategy-dashboard-haatrium", ctor }], () => {
        reRegisterCalls += 1;
      }),
    ).not.toThrow();

    // Start-Signal feuert — define wirft, reRegister läuft trotzdem, der Wächter wirft nicht
    registry.resolveWhenDefined("home-assistant");
    await vi.advanceTimersByTimeAsync(10);
    expect(reRegisterCalls).toBeGreaterThanOrEqual(1);

    // Auch das Polling-Fallback bleibt fehlerfrei (jeder weitere Versuch wird geschluckt)
    await vi.advanceTimersByTimeAsync(1500);
    expect(reRegisterCalls).toBeGreaterThanOrEqual(1);
  });
});

describe("rePushCustomStrategies via the real bundle head (src/index.ts)", () => {
  it("idempotent re-push: existing type-haatrium entries are recognized — no double push", async () => {
    vi.useFakeTimers();
    const windowStub: WindowLike = {};
    vi.stubGlobal("window", windowStub);
    const registry = createMockRegistry();
    vi.stubGlobal("customElements", registry);
    vi.stubGlobal("HTMLElement", class StubHTMLElement {});
    vi.stubGlobal("__VERSION__", "0.1.0-beta.1");
    vi.spyOn(console, "info").mockImplementation(() => {});

    vi.resetModules();
    await import("../src/index"); // echter Bundle-Kopf: synchron-first + Push + Wächter-Start

    const haatriumEntries = () =>
      (windowStub.customStrategies ?? []).filter((entry) => entry.type === "haatrium");

    // Bundle-Kopf: initialer Push → genau ein haatrium-Eintrag
    expect(haatriumEntries()).toHaveLength(1);

    // HA startet („home-assistant" definiert) → der Wächter feuert und ruft
    // reRegister (rePushCustomStrategies) auf
    registry.resolveWhenDefined("home-assistant");
    await vi.advanceTimersByTimeAsync(1000);

    // Der idempotente Re-Push erkennt den bereits vorhandenen haatrium-Eintrag
    // → KEIN doppelter Push
    expect(haatriumEntries()).toHaveLength(1);
    expect(windowStub.customStrategies).toHaveLength(1);
  });

  it("re-push after array swap: HA replaced window.customStrategies → the guard's reRegister pushes the missing haatrium entry (P1d)", async () => {
    vi.useFakeTimers();
    const windowStub: WindowLike = {};
    vi.stubGlobal("window", windowStub);
    const registry = createMockRegistry();
    vi.stubGlobal("customElements", registry);
    vi.stubGlobal("HTMLElement", class StubHTMLElement {});
    vi.stubGlobal("__VERSION__", "0.1.0-beta.1");
    vi.spyOn(console, "info").mockImplementation(() => {});

    vi.resetModules();
    await import("../src/index");

    expect(
      (windowStub.customStrategies ?? []).filter((entry) => entry.type === "haatrium"),
    ).toHaveLength(1);

    // HA ersetzt das customStrategies-Array beim Start → unser Eintrag fehlt im neuen Array
    windowStub.customStrategies = [];

    // Start-Signal feuert → reRegister (rePushCustomStrategies) wiederholt den Push
    // idempotent in das AKTUELLE Array
    registry.resolveWhenDefined("home-assistant");
    await vi.advanceTimersByTimeAsync(1000);

    const entries = (windowStub.customStrategies ?? []).filter(
      (entry) => entry.type === "haatrium",
    );
    expect(entries).toHaveLength(1);
    expect(entries[0]?.strategyType).toBe("dashboard");
    expect(entries[0]?.name).toBe("HaAtrium");
  });
});
