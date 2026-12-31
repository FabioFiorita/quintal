import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { checkWebProductionBuild } from "@quintal/integrations/build/check-web-production";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const server = process.env.PORCELAIN_URL ?? "http://localhost:8787";
const proxied = { target: server, headers: { origin: server } };

export default defineConfig({
  base: "/app/",
  plugins: [
    tanstackRouter({ target: "react" }),
    react({
      include: /\/src\/.*\.[jt]sx?$/,
      exclude: [/\/node_modules\//, /\/src\/ui\/shadcn\//],
      compiler: { panicThreshold: "all_errors" },
    }),
    tailwindcss(),
    checkWebProductionBuild({ product: "Porcelain" }),
  ],
  resolve: { tsconfigPaths: true },
  server: { host: "127.0.0.1", port: 4930, proxy: { "/api": proxied, "/start": proxied } },
});
