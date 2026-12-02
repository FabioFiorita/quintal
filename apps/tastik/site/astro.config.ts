import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import { checkProductionBuild } from "./vite-check-production.ts";

export default defineConfig({
  site: "https://tastik.fabiofiorita.com",
  output: "static",
  trailingSlash: "never",
  build: { format: "file" },
  devToolbar: { enabled: false },
  integrations: [react()],
  vite: { plugins: [tailwindcss(), checkProductionBuild()] },
});
