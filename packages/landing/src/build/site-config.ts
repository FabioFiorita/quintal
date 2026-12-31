import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import { checkSiteProductionBuild } from "@quintal/integrations/build/check-site-production";

export function siteConfig(product: string) {
  return defineConfig({
    site: `https://${product}.fabiofiorita.com`,
    output: "static",
    trailingSlash: "never",
    build: { format: "file" },
    devToolbar: { enabled: false },
    integrations: [react()],
    vite: {
      plugins: [
        tailwindcss(),
        checkSiteProductionBuild({
          integrationsVariable: `PUBLIC_${product.toUpperCase()}_INTEGRATIONS`,
          localModules: [import.meta.resolve("@quintal/landing/web/sample-releases")],
        }),
      ],
    },
  });
}
