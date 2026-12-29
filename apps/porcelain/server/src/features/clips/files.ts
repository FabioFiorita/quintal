import type { ClipFiles } from "./store.ts";

interface Stored {
  body: ReadableStream;
  size: number;
  uploaded: Date;
  httpMetadata?: { contentType?: string };
  range?: { offset?: number; length?: number; suffix?: number };
}

export interface ClipBucket {
  put(
    name: string,
    video: ReadableStream,
    options: { httpMetadata: { contentType: string }; ssecKey: string },
  ): Promise<unknown>;
  get(name: string, options: { range: Headers; ssecKey: string }): Promise<Stored | null>;
}

export function r2Clips(bucket: ClipBucket): ClipFiles {
  return {
    async put(name, video, type, key) {
      await bucket.put(name, video, { httpMetadata: { contentType: type }, ssecKey: key });
    },
    async get(name, asked, key) {
      const found = await bucket.get(name, { range: asked, ssecKey: key });
      if (!found) return undefined;
      const { body, size, uploaded, httpMetadata, range } = found;
      const offset = range?.offset ?? 0;
      return {
        body,
        type: httpMetadata?.contentType ?? "",
        size,
        part: { offset, length: range?.length ?? size - offset },
        keptAt: uploaded.toISOString(),
      };
    },
  };
}
