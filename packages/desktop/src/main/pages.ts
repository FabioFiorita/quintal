import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { contentPolicy, type ContentSources } from "./content-policy.ts";

const contentTypes = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
} as const;

const servedFiles =
  /^\/(?:assets\/[\w-]+(?:\.[\w-]+)*\.(?:js|css|woff2|svg)|fonts\/[\w-]+\.woff2|favicon\.svg)$/;

export function rendererFile(pathname: string) {
  const path = servedFiles.test(pathname) ? pathname : "/index.html";
  const extension = path.slice(path.lastIndexOf(".")) as keyof typeof contentTypes;
  return { file: path.slice(1), contentType: contentTypes[extension] };
}

export function appPages({
  scheme,
  folder,
  server,
  content,
}: {
  scheme: string;
  folder: string;
  server: string;
  content?: ContentSources;
}) {
  const csp = contentPolicy(server, content);
  const isPage = (address: string) => {
    const url = URL.parse(address);
    return url?.protocol === `${scheme}:` && url.host === "app" && !url.username && !url.password;
  };
  return {
    isPage,
    at: (path: string) => new URL(path, `${scheme}://app/`).href,
    async serve({ url, method }: Pick<Request, "url" | "method">) {
      if (!isPage(url)) return new Response(null, { status: 403 });
      if (method !== "GET") return new Response(null, { status: 405 });
      const { file, contentType } = rendererFile(new URL(url).pathname);
      try {
        const data = await readFile(join(folder, file));
        return new Response(data, {
          headers: {
            "content-type": contentType,
            "content-security-policy": csp,
            "x-content-type-options": "nosniff",
          },
        });
      } catch {
        return new Response(null, { status: 404 });
      }
    },
  };
}

export type AppPages = ReturnType<typeof appPages>;
