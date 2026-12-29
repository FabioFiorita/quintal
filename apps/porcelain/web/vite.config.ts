import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { defineConfig, mergeConfig } from "vite";
import { shared } from "./vite.shared.ts";

const daemon = process.env.PORCELAIN_URL ?? "http://127.0.0.1:4920";

export default mergeConfig(
  defineConfig({ plugins: [tanstackRouter({ target: "react" })] }),
  mergeConfig(
    shared,
    defineConfig({
      server: { host: "127.0.0.1", port: 4930, proxy: { "/api": daemon, "/start": daemon } },
    }),
  ),
);
