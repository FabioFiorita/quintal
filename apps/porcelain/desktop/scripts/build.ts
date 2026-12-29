import { execFile } from "node:child_process";
import { copyFile, mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import appVersion from "@porcelain/contracts/app-version.json" with { type: "json" };
import { build } from "vite";

export const desktopDirectory = resolve(import.meta.dirname, "..");
export const packagedAppImage = join(
  desktopDirectory,
  `dist/packages/Porcelain-2-${appVersion.version}.AppImage`,
);

function buildPages(script: "build" | "build:account", directory: string) {
  return promisify(execFile)(
    "pnpm",
    ["--filter", "@porcelain/web", script, "--outDir", directory, "--emptyOutDir"],
    { cwd: resolve(desktopDirectory, "../../.."), env: { ...process.env, NODE_ENV: "production" } },
  );
}

export const buildAccountPages = (directory: string) => buildPages("build:account", directory);

function bundle(directory: string) {
  return build({
    configFile: false,
    root: desktopDirectory,
    logLevel: "warn",
    build: {
      ssr: true,
      outDir: directory,
      emptyOutDir: false,
      minify: false,
      copyPublicDir: false,
      rolldownOptions: {
        input: ["src/main.mjs", "src/daemon.mjs"].map((file) => join(desktopDirectory, file)),
        external: ["electron"],
        output: { format: "es", entryFileNames: "[name].mjs", chunkFileNames: "[name].mjs" },
      },
    },
    ssr: { noExternal: true, target: "node" },
  });
}

export async function buildDesktop(directory: string, version = appVersion.version) {
  await rm(directory, { recursive: true, force: true });
  await mkdir(directory, { recursive: true });
  await Promise.all([
    buildPages("build", join(directory, "renderer")),
    bundle(directory),
    copyFile(join(desktopDirectory, "src/preload.cjs"), join(directory, "preload.cjs")),
    writeFile(
      join(directory, "package.json"),
      JSON.stringify({
        name: "porcelain-v2",
        productName: "Porcelain 2",
        version,
        description: "Review what your agents changed, claim by claim.",
        author: "Fábio Fiorita",
        license: "PolyForm-Strict-1.0.0",
        type: "module",
        main: "main.mjs",
      }),
    ),
  ]);
}

if (import.meta.main) {
  await buildDesktop(join(desktopDirectory, "dist/app"));
  console.log("Built Porcelain desktop in dist/app.");
}
