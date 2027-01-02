import { defineConfig } from "vitest/config";

const inCi = process.env.CI !== undefined;

export default defineConfig({
  test: {
    retry: 0,
    allowOnly: !inCi,
  },
});
