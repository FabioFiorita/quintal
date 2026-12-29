import { defineConfig, mergeConfig } from "vite";
import { shared } from "./vite.shared.ts";

const page = "account.html";

export default mergeConfig(
  shared,
  defineConfig({
    publicDir: "account/public",
    build: { outDir: "account/dist", rolldownOptions: { input: page } },
    plugins: [
      {
        name: "serve-the-account-page-first",
        enforce: "post",
        generateBundle(_options, bundle) {
          const built = bundle[page];
          if (built) built.fileName = "index.html";
        },
      },
    ],
  }),
);
