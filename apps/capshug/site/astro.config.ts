import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import { checkSiteProductionBuild } from "@quintal/integrations/build/check-site-production";

export default defineConfig({
  site: "https://capshug.fabiofiorita.com",
  output: "static",
  trailingSlash: "never",
  build: { format: "file" },
  devToolbar: { enabled: false },
  integrations: [react()],
  vite: {
    plugins: [
      tailwindcss(),
      checkSiteProductionBuild({
        integrationsVariable: "PUBLIC_CAPSHUG_INTEGRATIONS",
        localModules: [new URL("./src/integrations/analytics/local.ts", import.meta.url)],
      }),
    ],
  },
});
