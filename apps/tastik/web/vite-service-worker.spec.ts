import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import {
  hexColor,
  presetBackgrounds,
  serviceWorkerSource,
  shellFiles,
  webManifest,
} from "./vite-service-worker.ts";

type Listener = (event: unknown) => void;

function startWorker(scope: string, { online = true, cacheNames = ["tastik-shell-v1"] } = {}) {
  const listeners = new Map<string, Listener>();
  const cached = new Map<string, string>();
  const names = new Set(cacheNames);
  let claimed = false;
  const self = {
    registration: { scope },
    caches: {
      open: () =>
        Promise.resolve({
          addAll: (urls: string[]) => {
            for (const url of urls) cached.set(url, `cached ${new URL(url).pathname}`);
            return Promise.resolve();
          },
        }),
      match: (request: string | { url: string }) => {
        const body = cached.get(typeof request === "string" ? request : request.url);
        return Promise.resolve(body === undefined ? undefined : new Response(body));
      },
      keys: () => Promise.resolve([...names]),
      delete: (name: string) => Promise.resolve(names.delete(name)),
    },
    clients: {
      claim: () => {
        claimed = true;
        return Promise.resolve();
      },
    },
    skipWaiting: () => Promise.resolve(),
    fetch: () =>
      online ? Promise.resolve(new Response("network")) : Promise.reject(new TypeError("offline")),
    addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
  };
  runInNewContext(serviceWorkerSource(["assets/index-abc.js", "favicon.svg"], "v1"), {
    self,
    URL,
    Set,
    Response,
  });
  const install = new Promise((resolve) =>
    listeners.get("install")?.({ waitUntil: (work: Promise<unknown>) => resolve(work) }),
  );
  return {
    activate: async () => {
      await new Promise((resolve) =>
        listeners.get("activate")?.({ waitUntil: (work: Promise<unknown>) => resolve(work) }),
      );
      return { cacheNames: [...names], claimed };
    },
    cached: async () => {
      await install;
      return [...cached.keys()];
    },
    answer: async (url: string, init: { method?: string; mode?: string } = {}) => {
      await install;
      let response: Promise<Response> | undefined;
      listeners.get("fetch")?.({
        request: { url, method: init.method ?? "GET", mode: init.mode ?? "cors" },
        respondWith: (answer: Promise<Response>) => {
          response = answer;
        },
      });
      return response ? (await response).text() : "not answered";
    },
  };
}

function pngSize(file: string) {
  const header = readFileSync(new URL(`./public/${file}`, import.meta.url));
  return `${header.readUInt32BE(16)}x${header.readUInt32BE(20)}`;
}

describe("the service worker", () => {
  it("never answers an /api/ request, whatever the app's base", async () => {
    for (const scope of ["https://tastik.test/app/", "https://tastik.test/"]) {
      const { answer, cached } = startWorker(scope, { online: false });
      expect(await answer("https://tastik.test/api/lists")).toBe("not answered");
      expect(await answer("https://tastik.test/api/auth/get-session", { mode: "navigate" })).toBe(
        "not answered",
      );
      expect(await answer("https://tastik.test/api/lists", { method: "POST" })).toBe(
        "not answered",
      );
      expect((await cached()).filter((url) => url.includes("/api/"))).toEqual([]);
    }
  });

  it("opens the app shell for any page under its scope when the network is gone", async () => {
    const { answer, cached } = startWorker("https://tastik.test/app/", { online: false });
    expect(await cached()).toEqual([
      "https://tastik.test/app/",
      "https://tastik.test/app/assets/index-abc.js",
      "https://tastik.test/app/favicon.svg",
    ]);
    expect(await answer("https://tastik.test/app/", { mode: "navigate" })).toBe("cached /app/");
    expect(await answer("https://tastik.test/app/lists/42", { mode: "navigate" })).toBe(
      "cached /app/",
    );
    expect(await answer("https://tastik.test/app/assets/index-abc.js")).toBe(
      "cached /app/assets/index-abc.js",
    );
    expect(await answer("https://tastik.test/app/assets/unknown.js")).toBe("not answered");
    expect(await answer("https://tastik.test/pt-BR", { mode: "navigate" })).toBe("not answered");
    expect(await answer("https://us.i.posthog.com/app/assets/index-abc.js")).toBe("not answered");
  });

  it("loads pages from the network first, so a new deploy reaches people", async () => {
    const { answer } = startWorker("https://tastik.test/app/");
    expect(await answer("https://tastik.test/app/lists/42", { mode: "navigate" })).toBe("network");
    expect(await answer("https://tastik.test/app/assets/index-abc.js")).toBe(
      "cached /app/assets/index-abc.js",
    );
  });

  it("takes over after a deploy and drops only the shells of earlier deploys", async () => {
    const { activate } = startWorker("https://tastik.test/app/", {
      cacheNames: ["tastik-shell-old", "tastik-shell-v1", "someone-else"],
    });
    expect(await activate()).toEqual({
      cacheNames: ["tastik-shell-v1", "someone-else"],
      claimed: true,
    });
  });

  it("precaches the built files and the public folder, and versions them by content", () => {
    const publicFolder = new URL("./public", import.meta.url).pathname;
    const bundle = (code: string) => ({
      "index.html": { type: "asset" as const, source: "<html>" },
      "assets/index-abc.js": { type: "chunk" as const, code },
      "assets/index-abc.js.map": { type: "asset" as const, source: "{}" },
      "sw.js": { type: "asset" as const, source: "old" },
    });
    const first = shellFiles(bundle("one"), publicFolder);
    expect(first.files).toContain("assets/index-abc.js");
    expect(first.files).toContain("favicon.svg");
    expect(first.files).toContain("icons/icon-512.png");
    expect(first.files).not.toContain("index.html");
    expect(first.files).not.toContain("sw.js");
    expect(first.files).not.toContain("assets/index-abc.js.map");
    expect(shellFiles(bundle("two"), publicFolder).version).not.toBe(first.version);
  });
});

describe("the web manifest", () => {
  it("installs as a standalone app with the preset's background and icons that exist", () => {
    const backgrounds = presetBackgrounds();
    const manifest = webManifest("/app/", backgrounds);
    expect(manifest).toMatchObject({
      name: "Tastik",
      id: "/app/",
      start_url: "/app/",
      scope: "/app/",
      display: "standalone",
      theme_color: backgrounds.light,
      background_color: backgrounds.light,
    });
    for (const icon of manifest.icons) expect(pngSize(icon.src)).toBe(icon.sizes);
    expect(manifest.icons.map(({ sizes, purpose }) => `${sizes} ${purpose}`)).toEqual(
      expect.arrayContaining(["192x192 any", "512x512 any", "512x512 maskable"]),
    );
  });

  it("turns the preset's oklch colours into the hex colours browsers read", () => {
    expect(hexColor("oklch(1 0 0)")).toBe("#ffffff");
    expect(hexColor("oklch(0.555 0.163 48.998)")).toBe("#bb4d00");
    expect(
      presetBackgrounds(
        ":root { --background: oklch(1 0 0); }\n.dark { --background: oklch(0.147 0.004 49.3); }",
      ),
    ).toEqual({ light: "#ffffff", dark: "#0c0a09" });
    expect(() => hexColor("#ffffff")).toThrow("oklch");
  });
});
