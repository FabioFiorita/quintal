import type { FileStore } from "./domain.ts";

export function r2Files(bucket: R2Bucket): FileStore {
  return {
    async put(key, body, type) {
      const stored = await bucket.put(key, body, { httpMetadata: { contentType: type } });
      if (!stored) throw new Error(`R2 didn't store ${key}`);
      return stored.size;
    },
    async get(key) {
      const stored = await bucket.get(key);
      return stored ? { body: stored.body, size: stored.size } : undefined;
    },
    async delete(keys) {
      if (keys.length > 0) await bucket.delete(keys);
    },
  };
}
