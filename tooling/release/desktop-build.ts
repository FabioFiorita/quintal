import { execFile } from "node:child_process";
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { settingsFile, type DesktopSettings } from "@quintal/desktop/settings";
import { build } from "vite";

const exec = promisify(execFile);
const root = resolve(import.meta.dirname, "../..");

export type LocalServer = `http://127.0.0.1:${number}`;
export type NamedServer = "preview" | "production";
export type DesktopServer = NamedServer | LocalServer;

export interface DesktopApp {
  readonly name: string;
  readonly scheme: string;
  readonly appId: string;
  readonly webLinksAppId?: string;
  readonly server: string;
}

export interface DesktopProject {
  readonly directory: string;
  readonly product: string;
  readonly description: string;
  readonly category: { readonly mac: string; readonly linux: string };
  readonly version: string;
  readonly apps: Readonly<Record<NamedServer, DesktopApp>>;
  readonly programs?: readonly string[];
  readonly folders?: Readonly<Record<string, string>>;
}

const environmentOf = (server: DesktopServer): NamedServer =>
  server === "preview" ? "preview" : "production";

export const appFor = ({ apps }: DesktopProject, server: DesktopServer) =>
  apps[environmentOf(server)];

export const imageOf = ({ name }: DesktopApp) => name.replaceAll(" ", "-");

export const packagedAppImage = (project: DesktopProject) =>
  join(
    project.directory,
    `dist/packages/${imageOf(project.apps.preview)}-${project.version}.AppImage`,
  );

function serverOrigin({ apps }: DesktopProject, server: DesktopServer) {
  if (server === "preview" || server === "production") return apps[server].server;
  if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(server)) {
    throw new Error(
      `A desktop build talks to a named server or one on this machine, not ${server}.`,
    );
  }
  return server;
}

export function bundle(
  project: Pick<DesktopProject, "directory">,
  directory: string,
  {
    files,
    format,
    environment,
  }: { files: readonly string[]; format: "es" | "cjs"; environment: NamedServer },
) {
  const extension = format === "es" ? "mjs" : "cjs";
  return build({
    configFile: false,
    root: project.directory,
    logLevel: "warn",
    define: { "process.env.APP_ENVIRONMENT": JSON.stringify(environment) },
    build: {
      ssr: true,
      outDir: directory,
      emptyOutDir: false,
      minify: false,
      copyPublicDir: false,
      rolldownOptions: {
        input: files.map((file) => join(project.directory, "src", `${file}.ts`)),
        external: ["electron"],
        output: {
          format,
          entryFileNames: `[name].${extension}`,
          chunkFileNames: `[name].${extension}`,
        },
      },
    },
    ssr: { noExternal: true, target: "node" },
  });
}

function buildPages(
  { product }: Pick<DesktopProject, "product">,
  directory: string,
  server: DesktopServer,
) {
  const isNamed = server === "preview" || server === "production";
  const prefix = `VITE_${product.toUpperCase()}`;
  return exec(
    "pnpm",
    ["--filter", `@${product}/web`, "build", "--base", "/", "--outDir", directory, "--emptyOutDir"],
    {
      cwd: root,
      env: {
        ...process.env,
        NODE_ENV: "production",
        [`${prefix}_INTEGRATIONS`]: isNamed ? (server === "production" ? "" : server) : "local",
        [`${prefix}_SAMPLES`]: isNamed ? "" : "yes",
      },
    },
  );
}

export const writeSettings = (directory: string, settings: DesktopSettings) =>
  writeFile(join(directory, settingsFile), JSON.stringify(settings));

export async function buildDesktop(
  project: DesktopProject,
  directory: string,
  server: DesktopServer,
  {
    updates = null,
    version = project.version,
  }: { updates?: DesktopSettings["updates"]; version?: string } = {},
) {
  const { description, programs = [], folders = {} } = project;
  const { name, scheme } = appFor(project, server);
  const environment = environmentOf(server);
  const settings = { name, scheme, server: serverOrigin(project, server), updates };
  await rm(directory, { recursive: true, force: true });
  await mkdir(directory, { recursive: true });
  await Promise.all([
    buildPages(project, join(directory, "renderer"), server),
    bundle(project, directory, { files: ["main", ...programs], format: "es", environment }),
    bundle(project, directory, { files: ["preload"], format: "cjs", environment }),
    writeSettings(directory, settings),
    ...Object.entries(folders).map(([name, from]) =>
      cp(join(project.directory, from), join(directory, name), { recursive: true }),
    ),
    writeFile(
      join(directory, "package.json"),
      JSON.stringify({
        name: scheme,
        productName: name,
        version,
        description,
        author: "Fábio Fiorita",
        license: "PolyForm-Strict-1.0.0",
        type: "module",
        main: "main.mjs",
      }),
    ),
  ]);
}

const sampleDataMarks = ["development.sandbox", "/start/"];

export async function refuseSampleData(directory: string) {
  const assets = join(directory, "renderer", "assets");
  for (const file of await readdir(assets)) {
    if (!file.endsWith(".js")) continue;
    const text = await readFile(join(assets, file), "utf8");
    if (sampleDataMarks.some((mark) => text.includes(mark))) {
      throw new Error(
        `The desktop renderer in ${directory} starts with sample data. Package only a build that talks to Preview's or production's server.`,
      );
    }
  }
}
