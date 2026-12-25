import { defineConfig } from "vitest/config";

const inCi = process.env.CI !== undefined;

export default defineConfig({
  test: {
    retry: 0,
    allowOnly: !inCi,
  },
});

/** WebKit doesn't start on every Linux computer, so only CI, whose image brings it, runs it. */
export const webBrowsers = [
  { browser: "chromium" as const },
  ...(inCi ? [{ browser: "webkit" as const }] : []),
];
