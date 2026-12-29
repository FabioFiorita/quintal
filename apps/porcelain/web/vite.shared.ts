import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export const shared = defineConfig({
  plugins: [
    react(),
    babel({
      include: /\/src\/.*\.[jt]sx?$/,
      exclude: /\/src\/ui\/shadcn\//,
      presets: [reactCompilerPreset({ panicThreshold: "all_errors" })],
    }),
    tailwindcss(),
  ],
  resolve: { tsconfigPaths: true },
});
