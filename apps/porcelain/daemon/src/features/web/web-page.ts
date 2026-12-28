import { existsSync } from "node:fs";
import { extname, join } from "node:path";
import { DaemonError } from "../../errors.ts";
import { checkedPath, realFileInside } from "../../git/paths.ts";
import { serveFile } from "../media/serve.ts";

const pageHeaders = {
  "content-security-policy": [
    "default-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "frame-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; "),
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
};

const plain = (status: number, text: string) =>
  new Response(text, { status, headers: { ...pageHeaders, "content-type": "text/plain" } });

async function assetIn(folder: string, request: Request, pathname: string) {
  const file = await realFileInside(folder, checkedPath(decodeURIComponent(pathname.slice(1))));
  const named = pathname.startsWith("/assets/");
  return serveFile(request, file, {
    ...pageHeaders,
    "cache-control": named ? "public, max-age=31536000, immutable" : "no-cache",
  });
}

export async function webPage(request: Request, folder: string) {
  if (request.method !== "GET" && request.method !== "HEAD") return plain(405, "Read only");
  const page = join(folder, "index.html");
  if (!existsSync(page)) {
    return plain(503, "The web app isn't built. Run pnpm --filter @porcelain/web build.");
  }
  const { pathname } = new URL(request.url);
  if (extname(pathname) === "") return serveFile(request, page, pageHeaders);
  try {
    return await assetIn(folder, request, pathname);
  } catch (error) {
    if (error instanceof DaemonError || error instanceof URIError) return plain(404, "Not found");
    throw error;
  }
}
