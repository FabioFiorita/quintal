import type { Evidence, ChangeSide, TopicDetail } from "@porcelain/contracts";
import { prefix, query } from "../../product.ts";

export const [, useMedia] = query(
  (topicId: string) => [prefix, "media", topicId] as const,
  (client, _signal, topicId) => client.media(topicId),
  { staleTime: 6 * 60 * 60 * 1000 },
);

export const pageFolder = (ticket: string, { assetDir }: TopicDetail["explainers"][number]) =>
  `${ticket}/pages/${assetDir}/`;

export function evidenceMedia(ticket: string, item: Evidence, side: ChangeSide) {
  const media = item[side];
  if (!media) return undefined;
  const served = `${ticket}/evidence/${media.path}`;
  const poster = media.posterPath && `${ticket}/evidence/${media.posterPath}`;
  return {
    src: served,
    poster,
    still: item.kind === "picture" ? served : poster,
    look: media.label ?? media.look ?? "",
  };
}
