import { proofMade, useMedia } from "@porcelain/client";
import type { Evidence, TopicDetail } from "@porcelain/contracts";
import { Loaded } from "@/features/loaded.tsx";
import { MadeAt } from "@/features/proof/made-at.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { PictureProof } from "./picture-proof.tsx";
import { VideoProof } from "./video-proof.tsx";

export function EvidenceProof({
  item,
  detail: { topic, comments: every },
}: {
  item: Evidence;
  detail: TopicDetail;
}) {
  const { topicId } = usePlace();
  const made = proofMade(useLanguage(), item, topic);
  const ticket = useMedia(topicId);
  const comments = every.filter(
    ({ target }) => target.on === "evidence" && target.evidenceId === item.id,
  );
  const text = [item.caption, item.note].filter(Boolean);
  return (
    <div className="flex h-full flex-col">
      {made ? <MadeAt made={made} /> : null}
      {text.length > 0 ? (
        <div className="max-h-1/3 shrink-0 overflow-y-auto px-4 pt-3.5 pb-1">
          {text.map((paragraph) => (
            <p key={paragraph} className="text-base not-first:text-muted-foreground">
              {paragraph}
            </p>
          ))}
        </div>
      ) : null}
      <div className="min-h-0 flex-1">
        <Loaded query={ticket}>
          {(path) =>
            item.kind === "video" ? (
              <VideoProof item={item} ticket={path} comments={comments} onRetry={ticket.refetch} />
            ) : (
              <PictureProof item={item} ticket={path} comments={comments} />
            )
          }
        </Loaded>
      </div>
    </div>
  );
}
