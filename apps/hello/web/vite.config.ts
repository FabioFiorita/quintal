import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { checkProductionBuild } from "./vite-check-production.ts";

export default defineConfig({
  cacheDir: process.env.HELLO_WEB_CACHE_DIR,
  plugins: [
    tanstackRouter({ target: "react" }),
    react(),
    babel({
      include: /\/src\/.*\.[jt]sx?$/,
      presets: [reactCompilerPreset({ panicThreshold: "all_errors" })],
    }),
    tailwindcss(),
    checkProductionBuild(),
  ],
  server: {
    host: "127.0.0.1",
    proxy: {
      "/api": {
        target: process.env.HELLO_WORKER_URL ?? "http://127.0.0.1:8787",
        rewrite: (path) => path.replace(/^\/api(?=\/|$)/, ""),
      },
    },
  },
});
