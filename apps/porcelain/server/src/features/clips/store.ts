import { CloudError } from "../../errors.ts";
import { later } from "../../secrets.ts";

interface PlayedClip {
  body: ReadableStream;
  type: string;
  size: number;
  part: { offset: number; length: number };
  keptAt: string;
}

export interface ClipFiles {
  put: (name: string, video: ReadableStream, type: string, key: string) => Promise<void>;
  get: (name: string, asked: Headers, key: string) => Promise<PlayedClip | undefined>;
}

const secondsKept = 24 * 60 * 60;

export type ClipService = ReturnType<typeof clipService>;

export function clipService(files: ClipFiles) {
  return {
    keep: files.put,
    async play(name: string, asked: Headers, key: string, now: string) {
      const found = await files.get(name, asked, key);
      if (!found || later(found.keptAt, secondsKept) < now) throw new CloudError("not_found");
      return found;
    },
  };
}
