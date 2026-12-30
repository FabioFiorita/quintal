export interface StoredFile {
  body: ReadableStream;
  type: string;
  size: number;
  part: { offset: number; length: number };
  keptAt: string;
}

interface Stored {
  body: ReadableStream;
  size: number;
  uploaded: Date;
  httpMetadata?: { contentType?: string };
  range?: { offset?: number; length?: number; suffix?: number };
}

export interface Bucket {
  put(
    name: string,
    file: ReadableStream,
    options: { httpMetadata: { contentType: string }; ssecKey?: string },
  ): Promise<unknown>;
  get(name: string, options: { range: Headers; ssecKey?: string }): Promise<Stored | null>;
  list(options: {
    prefix: string;
    cursor?: string;
  }): Promise<{ objects: { key: string }[]; truncated: boolean; cursor?: string }>;
  delete(names: string[]): Promise<void>;
}

export async function readFrom(bucket: Bucket, name: string, asked: Headers, ssecKey?: string) {
  const found = await bucket.get(name, { range: asked, ...(ssecKey ? { ssecKey } : {}) });
  if (!found) return undefined;
  const { body, size, uploaded, httpMetadata, range } = found;
  const offset = range?.offset ?? 0;
  return {
    body,
    type: httpMetadata?.contentType ?? "",
    size,
    part: { offset, length: range?.length ?? size - offset },
    keptAt: uploaded.toISOString(),
  } satisfies StoredFile;
}

export async function emptyFolder(bucket: Bucket, prefix: string) {
  for (;;) {
    const { objects, truncated } = await bucket.list({ prefix });
    if (objects.length > 0) await bucket.delete(objects.map(({ key }) => key));
    if (!truncated) return;
  }
}

export function sendFile(
  asked: Headers,
  { body, type, size, part: { offset, length } }: StoredFile,
  ownHeaders: Readonly<Record<string, string>>,
) {
  const headers = {
    "accept-ranges": "bytes",
    "content-length": String(length),
    "content-type": type,
    "x-content-type-options": "nosniff",
    ...ownHeaders,
  };
  if (!asked.has("range")) return new Response(body, { status: 200, headers });
  const range = `bytes ${offset}-${offset + length - 1}/${size}`;
  return new Response(body, { status: 206, headers: { ...headers, "content-range": range } });
}
