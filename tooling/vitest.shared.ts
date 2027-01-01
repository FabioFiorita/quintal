import { defineConfig } from "vitest/config";

const inCi = process.env.CI !== undefined;

export default defineConfig({
  test: {
    retry: 0,
    allowOnly: !inCi,
  },
});

export const webBrowsers = [
  { browser: "chromium" as const },
  ...(inCi ? [{ browser: "webkit" as const }] : []),
];
