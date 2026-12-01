// vitest.config.ts — DD-Next-Muster: environment "node", include tests/**.
// Strategy logic and bundle inspection run without DOM (custom strategies are pure functions
// from data to configuration — official HA testing guidance); Playwright E2E lives in e2e/
// with its own config (01-03).
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.{ts,mjs}"],
  },
});
