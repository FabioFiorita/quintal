import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  cacheDir: process.env.FINANCES_WEB_CACHE_DIR,
  envDir: process.env.FINANCES_WEB_CACHE_DIR ? false : undefined,
  plugins: [
    react(),
    babel({
      include: /\/src\/.*\.[jt]sx?$/,
      presets: [reactCompilerPreset({ panicThreshold: "all_errors" })],
    }),
  ],
  server: {
    host: "127.0.0.1",
    proxy: {
      "/api": process.env.FINANCES_API_ORIGIN ?? "http://127.0.0.1:8787",
    },
  },
});
