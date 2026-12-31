import babel from "@rolldown/plugin-babel";
import { serveSandboxes } from "@quintal/api/sandbox/vite";
import { checkWebProductionBuild } from "@quintal/integrations/build/check-web-production";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { tastikBuild } from "./vite-check-production.ts";
import { installableApp } from "./vite-service-worker.ts";

export default defineConfig({
  base: process.env.TASTIK_WEB_BASE ?? "/app/",
  cacheDir: process.env.TASTIK_WEB_CACHE_DIR,
  optimizeDeps: { include: ["@ui-sdk/react/toast"] },
  plugins: [
    tanstackRouter({ target: "react" }),
    react(),
    babel({
      include: /\/src\/.*\.[jt]sx?$/,
      exclude: /\/src\/ui\/shadcn\//,
      presets: [reactCompilerPreset({ panicThreshold: "all_errors" })],
    }),
    tailwindcss(),
    checkWebProductionBuild(tastikBuild),
    installableApp(),
    serveSandboxes(import.meta.resolve("@tastik/client/development")),
  ],
  resolve: { tsconfigPaths: true },
  server: { host: "127.0.0.1", port: 5220 },
  preview: { host: "127.0.0.1", port: 5221 },
});
