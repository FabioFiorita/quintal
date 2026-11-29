import { defineConfig, recommendedAcceptedAttributes } from "i18next-cli";

export default defineConfig({
  locales: ["en", "pt-BR"],
  extract: {
    input: ["../../*/{web,mobile}/**/*.{tsx,jsx}"],
    output: "src/locales/{{language}}/{{namespace}}.ts",
    outputFormat: "ts",
    keySeparator: false,
  },
  lint: {
    acceptedTags: "all",
    acceptedAttributes: [...recommendedAcceptedAttributes, "busyLabel"],
  },
});
