import { defineConfig, recommendedAcceptedAttributes } from "i18next-cli";

export default defineConfig({
  locales: ["en", "pt-BR"],
  extract: {
    input: "../web/src/**/*.{ts,tsx}",
    ignore: "**/*.spec.{ts,tsx}",
    output: "src/locales/{{language}}/{{namespace}}.ts",
    outputFormat: "ts",
    defaultNS: "finances",
    keySeparator: false,
    useTranslationNames: ["useFinancesTranslation"],
  },
  lint: {
    acceptedTags: "all",
    acceptedAttributes: recommendedAcceptedAttributes,
  },
});
