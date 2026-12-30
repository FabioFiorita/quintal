import { readFrom, type Bucket } from "../../bucket.ts";
import type { ClipFiles } from "./store.ts";

export function r2Clips(bucket: Bucket): ClipFiles {
  return {
    async put(name, video, type, key) {
      await bucket.put(name, video, { httpMetadata: { contentType: type }, ssecKey: key });
    },
    get: (name, asked, key) => readFrom(bucket, name, asked, key),
  };
}
