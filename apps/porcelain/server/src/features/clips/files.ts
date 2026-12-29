import type { ClipFiles } from "./store.ts";

export function r2Clips(bucket: R2Bucket): ClipFiles {
  return {
    async put(name, video, type, key) {
      await bucket.put(name, video, { httpMetadata: { contentType: type }, ssecKey: key });
    },
    async get(name, asked, key) {
      const found = await bucket.get(name, { range: asked, ssecKey: key });
      if (!found) return undefined;
      const { body, size, uploaded, httpMetadata, range } = found;
      const offset = range && "offset" in range ? (range.offset ?? 0) : 0;
      const length = range && "length" in range ? (range.length ?? size - offset) : size - offset;
      return {
        body,
        type: httpMetadata?.contentType ?? "",
        size,
        part: { offset, length },
        keptAt: uploaded.toISOString(),
      };
    },
  };
}
