import { defineConfig } from "i18next-cli";

export default defineConfig({
  locales: ["en", "pt-BR"],
  extract: {
    input: ["../site/src/**/*.{ts,tsx}", "../mobile/src/**/*.{ts,tsx}", "../server/src/**/*.ts"],
    output: "src/locales/{{language}}/{{namespace}}.ts",
    outputFormat: "ts",
    keySeparator: false,
  },
  plugins: [
    {
      name: "take-is-the-base-wording",
      onEnd: (keys) => {
        for (const [id, { key, contextBaseKey }] of keys) {
          if (contextBaseKey !== undefined && key === `${contextBaseKey}_take`) keys.delete(id);
        }
      },
    },
  ],
});
