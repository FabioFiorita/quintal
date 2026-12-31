import { execFile } from "node:child_process";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { settingsFile, type DesktopSettings } from "@quintal/desktop/settings";
import { build } from "vite";

const exec = promisify(execFile);
const root = resolve(import.meta.dirname, "../..");

export type LocalServer = `http://127.0.0.1:${number}`;
export type NamedServer = "development" | "production";
export type DesktopServer = NamedServer | LocalServer;

export interface DesktopApp {
  /** What Finder calls it. */
  readonly name: string;
  readonly scheme: string;
  readonly appId: string;
  /** The App ID as Apple has it, once it may open the server's web links. Its provisioning profile
   * is in the app's build folder. Without one, those links open the browser. */
  readonly webLinksAppId?: string;
  readonly server: string;
}

export interface DesktopProject {
  /** The app's folder, like apps/tastik/desktop. */
  readonly directory: string;
  /** The workspace name and what the release tags start with, as in tastik. */
  readonly product: string;
  readonly description: string;
  readonly category: { readonly mac: string; readonly linux: string };
  readonly version: string;
  /** The production app and the Dev app, which can be on one computer at the same time. */
  readonly apps: Readonly<Record<NamedServer, DesktopApp>>;
  /** Programs in src/ that the app starts beside its main process. */
  readonly programs?: readonly string[];
}

const environmentOf = (server: DesktopServer): NamedServer =>
  server === "development" ? "development" : "production";

/** A build for a server on this machine is the production app, which that server expects. */
export const appFor = ({ apps }: DesktopProject, server: DesktopServer) =>
  apps[environmentOf(server)];

/** What the downloads' file names start with: names on GitHub can't have a space. */
export const imageOf = ({ name }: DesktopApp) => name.replaceAll(" ", "-");

export const packagedAppImage = (project: DesktopProject) =>
  join(
    project.directory,
    `dist/packages/${imageOf(project.apps.development)}-${project.version}.AppImage`,
  );

function serverOrigin({ apps }: DesktopProject, server: DesktopServer) {
  if (server === "development" || server === "production") return apps[server].server;
  if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(server)) {
    throw new Error(
      `A desktop build talks to a named server or one on this machine, not ${server}.`,
    );
  }
  return server;
}

/** Bundles a product's programs with everything they import, so they run without node_modules. */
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

/** Builds the web app that the window shows, for a server or for this machine's own checks. */
function buildPages(
  { product }: Pick<DesktopProject, "product">,
  directory: string,
  server: DesktopServer,
) {
  const isNamed = server === "development" || server === "production";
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
  const { description, programs = [] } = project;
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
        `The desktop renderer in ${directory} starts with sample data. Package only a build that talks to the development or production server.`,
      );
    }
  }
}
