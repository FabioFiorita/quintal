import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: [
    "./src/features/**/tables.ts",
    "./src/integrations/**/tables.ts",
    "../../../packages/auth/src/server/tables.ts",
    "../../../packages/ai/src/server/tables.ts",
    "../../../packages/subscriptions/src/server/tables.ts",
  ],
  out: "./migrations",
});
