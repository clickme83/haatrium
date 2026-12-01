// tests/i18n.test.ts — de/en-Key-Parität als Unit-Test (Key-Mengen-Gleichheit); unterstützt das
// i18n:check-Gate (scripts/check-translations.mjs). EN-Keys sind die Source-Language — beide
// Sprachdateien müssen identische Keys führen (STACK.md).
import { describe, expect, it } from "vitest";
import de from "../src/lang/de";
import en from "../src/lang/en";

describe("i18n de/en parity", () => {
  it("de and en define identical key sets", () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
  });

  it("both languages carry the keys welcome.title and welcome.phase2", () => {
    expect(de).toHaveProperty("welcome.title");
    expect(de).toHaveProperty("welcome.phase2");
    expect(en).toHaveProperty("welcome.title");
    expect(en).toHaveProperty("welcome.phase2");
  });
});
