import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const types: Record<string, string> = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

export function pagesIn(folder: string) {
  return async ({ url }: Request) => {
    const { pathname, origin } = new URL(url);
    if (pathname === "/") return Response.redirect(`${origin}/app/`, 302);
    const written = await readFile(new URL("../public/_headers", import.meta.url), "utf8");
    const everywhere = written.slice(0, written.indexOf("/app/assets/*"));
    const headers = Object.fromEntries(
      [...everywhere.matchAll(/^ {2}([\w-]+): (.+)$/gm)].map(([, name = "", value]) => [
        name,
        value,
      ]),
    );
    const file = join(folder, normalize(pathname.replace(/^\/app\//, "/")));
    const shown = extname(file) && existsSync(file) ? file : join(folder, "index.html");
    const type = types[extname(shown)] ?? "application/octet-stream";
    return new Response(await readFile(shown), {
      headers: { ...headers, "content-type": type } as Record<string, string>,
    });
  };
}
