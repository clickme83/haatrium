// e2e/helpers/throttle.ts — CDP-Netzwerk-Drosselung als Legacy-Sim (P8): Wandtablet-WebViews
// laden über gedrosseltes WLAN — die 5-Sekunden-Frist muss auch dort halten. Das Profil ist
// MODERAT (Wandtablet-WLAN realistisch), damit die 5-Sekunden-Grenze nicht willkürlich
// gesprengt wird. Alle Werte sind zentral in LEGACY_THROTTLE_PROFILE konfigurierbar und im
// Plan-Summary dokumentiert.
import type { Page } from "@playwright/test";

/**
 * Drossel-Profil „Wandtablet-WLAN (moderat)":
 * ~100 ms Latenz, ~1,6 Mbit/s Download, ~0,8 Mbit/s Upload — ein realistisches
 * Heim-WLAN-Tablet im selben Haus wie der HA-Server, kein Kunsthaft-Extrem.
 * Durchsatz in Bytes/s (Bits ÷ 8), wie CDP Network.emulateNetworkConditions erwartet.
 */
export const LEGACY_THROTTLE_PROFILE = {
  latencyMs: 100,
  downloadBytesPerSecond: (1.6 * 1024 * 1024) / 8, // ~1,6 Mbit/s
  uploadBytesPerSecond: (0.8 * 1024 * 1024) / 8, // ~0,8 Mbit/s
} as const;

/**
 * Aktiviert die CDP-Netzwerk-Emulation für die Seite (Legacy-Sim).
 * Wirkt auf alle nachfolgenden Navigations- und Sub-Requests dieser Seite.
 */
export async function throttleLegacy(page: Page): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: LEGACY_THROTTLE_PROFILE.latencyMs,
    downloadThroughput: LEGACY_THROTTLE_PROFILE.downloadBytesPerSecond,
    uploadThroughput: LEGACY_THROTTLE_PROFILE.uploadBytesPerSecond,
  });
}
