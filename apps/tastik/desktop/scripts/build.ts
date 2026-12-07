import { execFile } from "node:child_process";
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs, promisify } from "node:util";
import appVersion from "@tastik/contracts/app-version.json" with { type: "json" };
import { build } from "vite";

const exec = promisify(execFile);
export const desktopDirectory = resolve(import.meta.dirname, "..");
const root = resolve(desktopDirectory, "../../..");
export const packagedAppImage = join(
  desktopDirectory,
  `dist/packages/Tastik-${appVersion.version}.AppImage`,
);

export const servers = {
  development: "https://dev.tastik.fabiofiorita.com",
  production: "https://tastik.fabiofiorita.com",
} as const;

export type DesktopServer = keyof typeof servers | "local";

/**
 * Bundles the main process with its dependencies into one `main.mjs`, since the packaged app
 * has no `node_modules`. Electron and the generated `settings.mjs` stay outside it.
 */
async function bundleMain(directory: string) {
  await build({
    configFile: false,
    root: desktopDirectory,
    logLevel: "warn",
    build: {
      ssr: join(desktopDirectory, "src/main.mjs"),
      outDir: directory,
      emptyOutDir: false,
      minify: false,
      copyPublicDir: false,
      rolldownOptions: {
        external: ["electron", "./settings.mjs"],
        output: { format: "es", entryFileNames: "main.mjs" },
      },
    },
    ssr: { noExternal: true, target: "node" },
  });
}

/**
 * Builds the desktop app into `directory`. `releases` is the GitHub release list a release
 * build checks for updates; without it the app says updates are unavailable.
 */
export async function buildDesktop(
  directory: string,
  server: DesktopServer,
  { releases = null }: { releases?: string | null } = {},
) {
  const origin = server === "local" ? null : servers[server];
  await rm(directory, { recursive: true, force: true });
  await mkdir(directory, { recursive: true });
  await exec(
    "pnpm",
    ["--filter", "@tastik/web", "build", "--outDir", join(directory, "renderer"), "--emptyOutDir"],
    {
      cwd: root,
      env: {
        ...process.env,
        NODE_ENV: "production",
        TASTIK_WEB_BASE: "/",
        VITE_TASTIK_INTEGRATIONS: server === "production" ? "" : server,
        VITE_TASTIK_API: origin ?? "local",
      },
    },
  );
  await bundleMain(directory);
  await copyFile(join(desktopDirectory, "src/preload.cjs"), join(directory, "preload.cjs"));
  await writeFile(
    join(directory, "settings.mjs"),
    `export const server = ${JSON.stringify(origin)};\nexport const releases = ${JSON.stringify(releases)};\n`,
  );
  await writeFile(
    join(directory, "package.json"),
    JSON.stringify({
      name: "tastik",
      productName: "Tastik",
      version: appVersion.version,
      description: "Lists that tick, count, add up and move along.",
      author: "Fábio Fiorita",
      license: "PolyForm-Strict-1.0.0",
      type: "module",
      main: "main.mjs",
    }),
  );
}

const inMemoryClientHook = "__tastikLastEmail";

export async function refuseInMemoryClient(directory: string) {
  const assets = join(directory, "renderer", "assets");
  for (const file of await readdir(assets)) {
    if (!file.endsWith(".js")) continue;
    if ((await readFile(join(assets, file), "utf8")).includes(inMemoryClientHook)) {
      throw new Error(
        `The desktop renderer in ${directory} keeps lists in memory. Release builds sign in and keep lists on the server; package only a build made without --development.`,
      );
    }
  }
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { development: { type: "boolean" } } });
  await buildDesktop(
    join(desktopDirectory, "dist/app"),
    values.development ? "local" : "development",
  );
  console.log("Built Tastik desktop in dist/app.");
}
