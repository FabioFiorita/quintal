import { proofMade } from "@porcelain/client";
import type { Comment, Evidence, TopicDetail } from "@porcelain/contracts";
import { useState } from "react";
import { Discussion } from "@/features/comments/discussion.tsx";
import { MadeAt } from "@/features/proof/made-at.tsx";
import { useLanguage } from "@/language.tsx";
import { Comparison } from "@/ui/comparison.tsx";

export function Measurements({
  items,
  detail: { topic, comments },
}: {
  items: readonly Evidence[];
  detail: TopicDetail;
}) {
  const language = useLanguage();
  const all = items.map((item) => ({ item, made: proofMade(language, item, topic) }));
  const sameCommit = new Set(items.map(({ headSha }) => headSha)).size === 1;
  return (
    <div className="h-full divide-y overflow-y-auto overscroll-contain">
      {all.map(({ item, made }, index) => (
        <div key={item.id}>
          {made && (index === 0 || !sameCommit) ? <MadeAt made={made} /> : null}
          <Measurement
            item={item}
            comments={comments.filter(
              ({ target }) => target.on === "evidence" && target.evidenceId === item.id,
            )}
          />
        </div>
      ))}
    </div>
  );
}

function Measurement({ item, comments }: { item: Evidence; comments: readonly Comment[] }) {
  const { t } = useLanguage();
  const [writing, setWriting] = useState(false);
  const { id, title, caption, note, metric } = item;
  if (!metric) return null;
  const { before, after, delta, unit = "" } = metric;
  return (
    <section aria-label={title} className="flex flex-col items-start gap-4 px-4 py-5 *:w-full">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-base font-semibold text-balance">{title}</h2>
        <p className="font-heading text-xl font-semibold tabular-nums">{delta}</p>
      </div>
      {[caption, note].filter(Boolean).map((paragraph) => (
        <p key={paragraph} className="text-pretty text-muted-foreground">
          {paragraph}
        </p>
      ))}
      <Comparison
        rows={[
          { name: t("evidence.before"), value: before, unit, current: false },
          { name: t("evidence.after"), value: after, unit, current: true },
        ]}
      />
      <Discussion
        comments={comments}
        draft={`evidence ${id}`}
        target={{ on: "evidence", evidenceId: id }}
        writing={writing}
        onWriting={setWriting}
        ask={t("comment.start")}
      />
    </section>
  );
}
