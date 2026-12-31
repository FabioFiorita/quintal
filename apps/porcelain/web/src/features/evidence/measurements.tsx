import type { Comment, Evidence } from "@porcelain/contracts";
import { useState } from "react";
import { Discussion } from "@/features/comments/discussion.tsx";
import { useLanguage } from "@/language.tsx";
import { Comparison } from "@/ui/comparison.tsx";

export function Measurements({
  items,
  comments,
}: {
  items: readonly Evidence[];
  comments: readonly Comment[];
}) {
  return (
    <div className="h-full divide-y overflow-y-auto overscroll-contain">
      {items.map((item) => (
        <Measurement
          key={item.id}
          item={item}
          comments={comments.filter(
            ({ target }) => target.on === "evidence" && target.evidenceId === item.id,
          )}
        />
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
        ask={t("claim.comment")}
      />
    </section>
  );
}
