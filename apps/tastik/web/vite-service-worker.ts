import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { normalizePath, type Plugin } from "vite";
import { webTokens } from "../../../tooling/lint/mobile-tokens.ts";

const styles = new URL("./src/styles.css", import.meta.url);
export const serviceWorkerFile = "sw.js";
export const manifestFile = "manifest.webmanifest";
const cachePrefix = "tastik-shell-";

export const icons = [
  { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
  { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
  { src: "icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
] as const;

export function hexColor(color: string): string {
  const match = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)$/.exec(color);
  if (!match) throw new Error(`Write the preset colour as oklch(L C H), found ${color}.`);
  const [lightness, chroma, hue] = match.slice(1).map(Number) as [number, number, number];
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const channels = linear.map((value) => {
    const encoded = value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, encoded)) * 255)
      .toString(16)
      .padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

export function presetBackgrounds(source = readFileSync(styles, "utf8")) {
  const tokens = webTokens(source);
  const background = (theme: "light" | "dark") => {
    const value = tokens[theme].get("--background")?.value;
    if (!value) throw new Error(`The preset in src/styles.css has no ${theme} --background.`);
    return hexColor(value);
  };
  return { light: background("light"), dark: background("dark") };
}

export function webManifest(base: string, backgrounds: { light: string }) {
  return {
    id: base,
    name: "Tastik",
    short_name: "Tastik",
    start_url: base,
    scope: base,
    display: "standalone",
    theme_color: backgrounds.light,
    background_color: backgrounds.light,
    icons,
  };
}

interface ExtendableEvent {
  waitUntil(promise: Promise<unknown>): void;
}

interface FetchEvent extends ExtendableEvent {
  readonly request: Request;
  respondWith(response: Promise<Response>): void;
}

export interface WorkerScope {
  readonly registration: { readonly scope: string };
  readonly caches: CacheStorage;
  readonly clients: { claim(): Promise<void> };
  skipWaiting(): Promise<void>;
  fetch(request: Request): Promise<Response>;
  addEventListener(type: "install" | "activate", listener: (event: ExtendableEvent) => void): void;
  addEventListener(type: "fetch", listener: (event: FetchEvent) => void): void;
}

export function serviceWorker(
  scope: WorkerScope,
  files: readonly string[],
  cacheName: string,
  prefix: string,
) {
  const base = new URL(scope.registration.scope);
  const shell = base.href;
  const precached = new Set([shell, ...files.map((file) => new URL(file, base).href)]);

  scope.addEventListener("install", (event) => {
    event.waitUntil(
      scope.caches
        .open(cacheName)
        .then((cache) => cache.addAll([...precached]))
        .then(() => scope.skipWaiting()),
    );
  });

  scope.addEventListener("activate", (event) => {
    event.waitUntil(
      scope.caches
        .keys()
        .then((names) =>
          Promise.all(
            names
              .filter((name) => name.startsWith(prefix) && name !== cacheName)
              .map((name) => scope.caches.delete(name)),
          ),
        )
        .then(() => scope.clients.claim()),
    );
  });

  scope.addEventListener("fetch", (event) => {
    const { request } = event;
    const url = new URL(request.url);
    const inShell =
      request.method === "GET" &&
      url.origin === base.origin &&
      url.pathname.startsWith(base.pathname) &&
      !url.pathname.startsWith("/api/");
    if (!inShell) return;
    if (request.mode === "navigate") {
      event.respondWith(
        scope
          .fetch(request)
          .catch(() => scope.caches.match(shell).then((cached) => cached ?? Response.error())),
      );
      return;
    }
    if (!precached.has(url.href)) return;
    event.respondWith(scope.caches.match(request).then((cached) => cached ?? scope.fetch(request)));
  });
}

export function serviceWorkerSource(files: readonly string[], version: string) {
  return `(${serviceWorker.toString()})(self, ${JSON.stringify(files)}, ${JSON.stringify(cachePrefix + version)}, ${JSON.stringify(cachePrefix)});\n`;
}

function publicFiles(directory: string): string[] {
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => normalizePath(relative(directory, join(entry.parentPath, entry.name))));
}

interface BuiltFile {
  type: "chunk" | "asset";
  code?: string;
  source?: string | Uint8Array;
}

export function shellFiles(
  bundle: Record<string, BuiltFile>,
  publicDirectory: string | undefined,
): { files: string[]; version: string } {
  const contents = new Map<string, string | Uint8Array>();
  for (const [file, output] of Object.entries(bundle)) {
    if (file === "index.html" || file === serviceWorkerFile || file.endsWith(".map")) continue;
    contents.set(file, output.code ?? output.source ?? "");
  }
  for (const file of publicDirectory ? publicFiles(publicDirectory) : []) {
    contents.set(file, readFileSync(join(publicDirectory ?? "", file)));
  }
  const files = [...contents.keys()].toSorted();
  const hash = createHash("sha256");
  for (const file of files) hash.update(file).update(contents.get(file) ?? "");
  const html = bundle["index.html"];
  hash.update(html?.source ?? html?.code ?? "");
  return { files, version: hash.digest("hex").slice(0, 16) };
}

export function installableApp(): Plugin {
  let base = "/";
  let publicDirectory: string | undefined;
  const backgrounds = presetBackgrounds();
  return {
    name: "tastik-installable-app",
    apply: "build",
    enforce: "post",
    configResolved(config) {
      base = config.base;
      publicDirectory = config.publicDir || undefined;
    },
    transformIndexHtml() {
      return [
        {
          tag: "link",
          attrs: { rel: "manifest", href: `${base}${manifestFile}` },
          injectTo: "head",
        },
        {
          tag: "meta",
          attrs: {
            name: "theme-color",
            media: "(prefers-color-scheme: light)",
            content: backgrounds.light,
          },
          injectTo: "head",
        },
        {
          tag: "meta",
          attrs: {
            name: "theme-color",
            media: "(prefers-color-scheme: dark)",
            content: backgrounds.dark,
          },
          injectTo: "head",
        },
      ];
    },
    generateBundle(_options, bundle) {
      const manifest = `${JSON.stringify(webManifest(base, backgrounds), null, 2)}\n`;
      this.emitFile({ type: "asset", fileName: manifestFile, source: manifest });
      const { files, version } = shellFiles(
        {
          ...(bundle as Record<string, BuiltFile>),
          [manifestFile]: { type: "asset", source: manifest },
        },
        publicDirectory,
      );
      this.emitFile({
        type: "asset",
        fileName: serviceWorkerFile,
        source: serviceWorkerSource(files, version),
      });
    },
  };
}
