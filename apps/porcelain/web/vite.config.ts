import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const daemon = process.env.PORCELAIN_URL ?? "http://127.0.0.1:4920";

export default defineConfig({
  plugins: [
    tanstackRouter({ target: "react" }),
    react(),
    babel({
      include: /\/src\/.*\.[jt]sx?$/,
      exclude: /\/src\/ui\/shadcn\//,
      presets: [reactCompilerPreset({ panicThreshold: "all_errors" })],
    }),
    tailwindcss(),
  ],
  resolve: { tsconfigPaths: true },
  server: { host: "127.0.0.1", port: 4930, proxy: { "/api": daemon, "/start": daemon } },
});
