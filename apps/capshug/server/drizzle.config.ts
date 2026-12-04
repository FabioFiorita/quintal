import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: ["../../../packages/auth/src/server/tables.ts"],
  out: "./migrations",
});
