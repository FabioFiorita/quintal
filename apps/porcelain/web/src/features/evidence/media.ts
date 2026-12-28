import type { Evidence, MediaSide } from "@porcelain/contracts";

export function evidenceMedia(ticket: string, item: Evidence, side: MediaSide) {
  const media = item[side];
  if (!media) return undefined;
  const src = `${ticket}/evidence/${encodeURIComponent(item.id)}/media/${side}`;
  const poster = media.posterPath ? `${src}/poster` : undefined;
  return {
    src,
    poster,
    still: item.kind === "picture" ? src : poster,
    look: media.label ?? media.look ?? "",
  };
}
