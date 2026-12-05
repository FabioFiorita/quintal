import { defineConfig } from "i18next-cli";

export default defineConfig({
  locales: ["en", "pt-BR"],
  extract: {
    input: [
      "../site/src/**/*.{ts,tsx}",
      "../web/src/**/*.{ts,tsx}",
      "../mobile/src/**/*.{ts,tsx}",
      "../server/src/**/*.ts",
      "../client/src/**/*.ts",
    ],
    output: "src/locales/{{language}}/{{namespace}}.ts",
    outputFormat: "ts",
    keySeparator: false,
  },
});
