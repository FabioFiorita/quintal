import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname } from "node:path";
import { Readable } from "node:stream";
import { DaemonError } from "../../errors.ts";
import { isAbsent } from "../../git/paths.ts";

const mediaTypes: Record<string, string> = {
  ".avif": "image/avif",
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".m4a": "audio/mp4",
  ".m4v": "video/mp4",
  ".mjs": "text/javascript; charset=utf-8",
  ".mov": "video/quicktime",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".vtt": "text/vtt; charset=utf-8",
  ".webm": "video/webm",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

export const mediaTypeOf = (path: string) => mediaTypes[extname(path).toLowerCase()];

function parseRange(header: string | null, size: number) {
  const [, first = "", last = ""] = /^bytes=(\d*)-(\d*)$/.exec(header ?? "") ?? [];
  if (first === "" && last === "") return undefined;
  const start = first === "" ? Math.max(0, size - Number(last)) : Number(first);
  const end = first === "" || last === "" ? size - 1 : Math.min(Number(last), size - 1);
  return start > end ? ("outside" as const) : { start, end };
}

async function sizeOf(path: string) {
  try {
    const found = await stat(path);
    if (found.isFile()) return found.size;
  } catch (error) {
    if (!isAbsent(error)) throw error;
  }
  throw new DaemonError("not_found");
}

export async function serveFile(
  request: Request,
  path: string,
  extraHeaders: Readonly<Record<string, string>> = {},
) {
  const type = mediaTypeOf(path);
  if (type === undefined) throw new DaemonError("not_found");
  const size = await sizeOf(path);
  const headers = {
    "accept-ranges": "bytes",
    "cache-control": "private, no-cache",
    "content-type": type,
    "x-content-type-options": "nosniff",
    ...extraHeaders,
  };
  const range = parseRange(request.headers.get("range"), size);
  if (range === "outside") {
    return new Response(null, {
      status: 416,
      headers: { ...headers, "content-range": `bytes */${size}` },
    });
  }
  const { start, end } = range ?? { start: 0, end: size - 1 };
  const body =
    request.method === "HEAD" || size === 0
      ? null
      : (Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream);
  return new Response(body, {
    status: range ? 206 : 200,
    headers: {
      ...headers,
      "content-length": String(end - start + 1),
      ...(range ? { "content-range": `bytes ${start}-${end}/${size}` } : {}),
    },
  });
}
