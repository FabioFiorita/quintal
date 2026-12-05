import { limits } from "@capshug/contracts";
import type { PickedPhoto } from "./photos.ts";

const signatures = [
  { mimeType: "image/jpeg", start: "/9j/" },
  { mimeType: "image/png", start: "iVBORw0KGgo" },
  { mimeType: "image/webp", start: "UklGR" },
] as const;

const longestBase64 = Math.ceil(limits.draftPhotoBytes / 3) * 4;

export function photoFromBase64(data: string | null | undefined): PickedPhoto {
  const signature = signatures.find(({ start }) => data?.startsWith(start));
  if (!data || !signature || data.length > longestBase64) return { unusable: true };
  return { photo: { mimeType: signature.mimeType, data } };
}
