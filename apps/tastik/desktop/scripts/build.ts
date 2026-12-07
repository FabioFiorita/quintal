import { execFile } from "node:child_process";
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs, promisify } from "node:util";
import appVersion from "@tastik/contracts/app-version.json" with { type: "json" };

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

export type DesktopServer = keyof typeof servers | "local" | `http://127.0.0.1:${number}`;

function serverOrigin(server: DesktopServer) {
  if (server === "local") return null;
  if (server === "development" || server === "production") return servers[server];
  if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(server)) {
    throw new Error(
      `A desktop build talks to a named server or one on this machine, not ${server}.`,
    );
  }
  return server;
}

export async function buildDesktop(directory: string, server: DesktopServer) {
  const origin = serverOrigin(server);
  const integrations = server === "production" ? "" : server === "development" ? server : "local";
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
        VITE_TASTIK_INTEGRATIONS: integrations,
        VITE_TASTIK_API: origin ?? "local",
      },
    },
  );
  for (const file of [
    "main.mjs",
    "files.mjs",
    "links.mjs",
    "session.mjs",
    "sign-in.mjs",
    "title-bar.mjs",
    "preload.cjs",
  ]) {
    await copyFile(join(desktopDirectory, "src", file), join(directory, file));
  }
  await writeFile(
    join(directory, "server.mjs"),
    `export const server = ${JSON.stringify(origin)};\n`,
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
