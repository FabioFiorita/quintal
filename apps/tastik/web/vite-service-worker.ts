import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { normalizePath, type Plugin } from "vite";
import { backgroundColors, webTokens } from "../../../tooling/lint/mobile-tokens.ts";

const styles = new URL("./src/styles.css", import.meta.url);
export const serviceWorkerFile = "sw.js";
export const manifestFile = "manifest.webmanifest";
const cachePrefix = "tastik-shell-";

export const icons = [
  { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
  { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
  { src: "icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
] as const;

export function presetBackgrounds(source = readFileSync(styles, "utf8")) {
  return backgroundColors(webTokens(source), "src/styles.css");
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
