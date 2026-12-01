#!/usr/bin/env node
// scripts/check-translations.mjs — `npm run i18n:check`: de/en-Key-Parität als eigenständiges
// CI-Gate (DD-Next-Muster: scripts/check-translations.mjs). Liest src/lang/de.ts und src/lang/en.ts
// als Text, extrahiert die Top-Level-Keys der flachen Key/Value-Objekte per Regex
// (/^\s*"([^"]+)":/) und vergleicht die Key-Mengen.
//
// Output-Vertrag (nicht-vakant — N und M sind sichtbar, de=0 oder en=0 wäre ein erkennbarer
// Defekt und scheitert):
//   "i18n check: de=N keys, en=M keys, parity=OK"                      → Exit 0
//   "i18n check: missing in de: [...], missing in en: [...]"           → Exit 1
//   "i18n check: de=N keys, en=M keys — empty language file (vacuous parity)" → Exit 1
import { readFileSync } from "node:fs";

function extractKeys(filePath) {
  const keys = new Set();
  for (const line of readFileSync(filePath, "utf8").split("\n")) {
    const match = /^\s*"([^"]+)":/.exec(line);
    if (match) {
      keys.add(match[1]);
    }
  }
  return keys;
}

const de = extractKeys("src/lang/de.ts");
const en = extractKeys("src/lang/en.ts");

if (de.size === 0 || en.size === 0) {
  console.log(
    `i18n check: de=${de.size} keys, en=${en.size} keys — empty language file (vacuous parity)`,
  );
  process.exit(1);
}

const missingInDe = [...en].filter((key) => !de.has(key)).sort();
const missingInEn = [...de].filter((key) => !en.has(key)).sort();

if (missingInDe.length > 0 || missingInEn.length > 0) {
  console.log(
    `i18n check: missing in de: [${missingInDe.join(", ")}], missing in en: [${missingInEn.join(", ")}]`,
  );
  process.exit(1);
}

console.log(`i18n check: de=${de.size} keys, en=${en.size} keys, parity=OK`);
