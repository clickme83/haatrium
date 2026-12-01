// src/lang/index.ts — i18n: t(key) mit modul-globaler aktueller Sprache. Sprach-Erkennung aus
// hass.language (de/en, Fallback en). EN-Keys sind die Source-Language (STACK.md); die
// de/en-Key-Parität bewachen i18n:check (scripts/check-translations.mjs) und tests/i18n.test.ts.
import de from "./de";
import en from "./en";

// Explicit two-key shape: property access stays exact under noUncheckedIndexedAccess
// (an index-signature Record<string, …> would make translations.en possibly undefined too).
const translations: { de: Record<string, string>; en: Record<string, string> } = { de, en };

let currentLanguage: "de" | "en" = "en";

export function setLanguage(lang: string): void {
  const base = lang.split("-")[0]?.toLowerCase() ?? "";
  currentLanguage = base === "de" ? "de" : "en";
}

export function t(key: string): string {
  const table = translations[currentLanguage] ?? translations.en;
  return table[key] ?? translations.en[key] ?? key;
}
