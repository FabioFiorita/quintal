import { useMedia } from "@porcelain/client";
import type { Comment, Evidence } from "@porcelain/contracts";
import { useState } from "react";
import { door } from "@/connection.ts";
import { ProofDiscussion } from "@/features/comments/proof-discussion.tsx";
import { Loaded } from "@/features/loaded.tsx";
import { sampleTopicId } from "@/features/sample/sample-client.ts";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Comparison } from "@/ui/comparison.tsx";
import { PictureProof } from "./picture-proof.tsx";
import { VideoProof } from "./video-proof.tsx";

export function EvidenceProof({
  item,
  comments: every,
}: {
  item: Evidence;
  comments: readonly Comment[];
}) {
  const { topicId } = usePlace();
  const ticket = useMedia(topicId);
  const [writing, setWriting] = useState(false);
  const comments = every.filter(
    ({ target }) => target.on === "evidence" && target.evidenceId === item.id,
  );
  const text = [item.caption, item.note].filter(Boolean);
  return (
    <div className="flex h-full flex-col">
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
        {item.metric ? (
          <MetricProof metric={item.metric} />
        ) : (
          <Loaded query={ticket}>
            {(path) =>
              item.kind === "video" ? (
                <VideoProof
                  item={item}
                  ticket={path}
                  comments={comments}
                  onRetry={ticket.refetch}
                  staysHome={door !== undefined && topicId !== sampleTopicId}
                />
              ) : (
                <PictureProof item={item} ticket={path} comments={comments} />
              )
            }
          </Loaded>
        )}
      </div>
      {item.metric ? (
        <ProofDiscussion
          comments={comments}
          draft={`evidence ${item.id}`}
          target={{ on: "evidence", evidenceId: item.id }}
          writing={writing}
          onWriting={setWriting}
        />
      ) : null}
    </div>
  );
}

function MetricProof({ metric }: { metric: NonNullable<Evidence["metric"]> }) {
  const { t } = useLanguage();
  const { before, after, delta, unit } = metric;
  return (
    <div className="p-4">
      <p className="font-heading text-3xl font-semibold tabular-nums">{delta}</p>
      <div className="mt-5">
        <Comparison
          rows={[
            { name: t("evidence.before"), value: before, unit: unit ?? "", current: false },
            { name: t("evidence.after"), value: after, unit: unit ?? "", current: true },
          ]}
        />
      </div>
    </div>
  );
}
