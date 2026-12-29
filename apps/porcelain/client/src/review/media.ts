import type { Evidence, ChangeSide } from "@porcelain/contracts";

export function evidenceMedia(ticket: string, item: Evidence, side: ChangeSide) {
  const media = item[side];
  if (!media) return undefined;
  const served = `${ticket}/evidence/${encodeURIComponent(item.id)}/media/${side}`;
  const isSample = ticket === "";
  const src = isSample ? media.path : served;
  const poster = isSample ? media.posterPath : media.posterPath && `${served}/poster`;
  return {
    src,
    poster,
    still: item.kind === "picture" ? src : poster,
    look: media.label ?? media.look ?? "",
  };
}
