import type { Evidence, ChangeSide } from "@porcelain/contracts";
import { prefix, query } from "../../product.ts";

export const [, useMedia] = query(
  (topicId: string) => [prefix, "media", topicId] as const,
  (client, _signal, topicId) => client.media(topicId),
  { staleTime: 6 * 60 * 60 * 1000 },
);

export function evidenceMedia(ticket: string, item: Evidence, side: ChangeSide) {
  const media = item[side];
  if (!media) return undefined;
  const served = `${ticket}/evidence/${encodeURIComponent(item.id)}/media/${side}`;
  const poster = media.posterPath && `${served}/poster`;
  return {
    src: served,
    poster,
    still: item.kind === "picture" ? served : poster,
    look: media.label ?? media.look ?? "",
  };
}
