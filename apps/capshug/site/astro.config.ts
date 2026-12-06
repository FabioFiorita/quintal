import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import { checkProductionBuild } from "./vite-check-production.ts";

export default defineConfig({
  site: "https://capshug.fabiofiorita.com",
  output: "static",
  trailingSlash: "never",
  build: { format: "file" },
  devToolbar: { enabled: false },
  vite: { plugins: [tailwindcss(), checkProductionBuild()] },
});
