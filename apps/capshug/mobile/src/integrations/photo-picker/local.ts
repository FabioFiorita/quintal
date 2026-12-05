import type { PhotoPicker, PhotoSource, PickedPhoto } from "./photos.ts";
import { photoFromBase64 } from "./read-photo.ts";

export type LocalPick = { readonly base64: string } | "canceled" | "denied" | "fails";

export function createLocalPhotos() {
  const waiting = new Map<PhotoSource, LocalPick[]>();
  const picked: PhotoSource[] = [];
  const photos: PhotoPicker = {
    async pick(source): Promise<PickedPhoto> {
      picked.push(source);
      const next = waiting.get(source)?.shift() ?? "canceled";
      if (next === "fails") throw new Error(`The ${source} picker failed.`);
      if (next === "canceled") return { canceled: true };
      if (next === "denied") return { denied: true };
      return photoFromBase64(next.base64);
    },
  };
  return {
    photos,
    willPick(source: PhotoSource, ...next: LocalPick[]) {
      waiting.set(source, [...(waiting.get(source) ?? []), ...next]);
    },
    picked: () => [...picked],
  };
}
