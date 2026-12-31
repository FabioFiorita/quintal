import { groupWords, wholeChange } from "@porcelain/client";
import { type Comment, isApproval, type TopicDetail } from "@porcelain/contracts";
import { useState } from "react";
import { GroupMarks } from "@/features/changes/group-marks.tsx";
import type { Review } from "@/features/changes/use-review.ts";
import { Discussion } from "@/features/comments/discussion.tsx";
import { QuotedLines } from "@/features/comments/quote.tsx";
import { useLanguage } from "@/language.tsx";

export function WholeChange({ detail, review }: { detail: TopicDetail; review: Review }) {
  const { t } = useLanguage();
  const [writing, setWriting] = useState(false);
  const { attached, onBrief, elsewhere } = wholeChange(t, detail, review);
  const inTheBar = detail.comments.findLast(isApproval);
  const said = elsewhere.filter((comment) => comment !== inTheBar);
  const isBare = [attached.claims, attached.evidence, onBrief, said].every(
    (some) => some.length === 0,
  );
  return (
    <section
      aria-label={t("whole.title")}
      className={isBare ? "" : "rounded-xl border border-dashed border-edge px-4 py-3"}
    >
      {isBare ? null : (
        <div className="mb-3">
          <h2 className="font-sans text-sm font-semibold">{t("whole.title")}</h2>
          <GroupMarks files={[]} attached={attached} comments={onBrief} />
        </div>
      )}
      <Discussion
        comments={said}
        target={{ on: "topic" }}
        draft="topic"
        writing={writing}
        onWriting={setWriting}
        ask={t("comment.whole")}
        headed={(comment) => <About comment={comment} />}
      />
    </section>
  );
}

function About({ comment: { target } }: { comment: Comment }) {
  const { t } = useLanguage();
  if (target.on === "lines") return <QuotedLines target={target} title={target.path} />;
  if (target.on === "topic" && target.path) {
    return <p className="font-mono text-xs text-muted-foreground">{target.path}</p>;
  }
  if (target.on === "topic" && target.commit) {
    return (
      <p className="text-muted-foreground">
        {t("comment.about.commit", { sha: target.commit.slice(0, 9) })}
      </p>
    );
  }
  const group = groupWords(t, target);
  if (group) return <p className="text-muted-foreground">{group}</p>;
  if (target.on !== "brief") return null;
  return (
    <blockquote className="text-muted-foreground">
      {t("comment.quote")} {target.quote}
    </blockquote>
  );
}
