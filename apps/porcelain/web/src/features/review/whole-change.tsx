import {
  briefingOf,
  commentsElsewhere,
  commentsIn,
  commentsOnBrief,
  wholeChange,
} from "@porcelain/client";
import type { Comment, TopicDetail } from "@porcelain/contracts";
import { useState } from "react";
import { GroupMarks } from "@/features/changes/group-marks.tsx";
import type { Review } from "@/features/changes/use-review.ts";
import { Discussion } from "@/features/comments/discussion.tsx";
import { QuotedLines } from "@/features/comments/quote.tsx";
import { useLanguage } from "@/language.tsx";

const nothing = { summary: "", attached: { claims: [], evidence: [] } };

export function WholeChange({ detail, review }: { detail: TopicDetail; review: Review }) {
  const { t } = useLanguage();
  const [writing, setWriting] = useState(false);
  const { summary, attached } = wholeChange(detail, review.attachedTo(undefined)) ?? nothing;
  const { comments } = detail;
  const onBrief = commentsOnBrief(comments, briefingOf(t, detail)?.page.kind);
  const marked = [...commentsIn(comments, [], attached), ...onBrief];
  const elsewhere = commentsElsewhere(comments, review.changed, detail).filter(
    (comment) =>
      !onBrief.includes(comment) && (comment.target.on !== "lines" || review.scope === "topic"),
  );
  return (
    <section
      aria-label={t("whole.title")}
      className="rounded-xl border border-dashed border-edge px-4 py-3"
    >
      <h2 className="font-sans text-sm font-semibold">{t("whole.title")}</h2>
      {summary ? <p className="mt-0.5 text-pretty text-muted-foreground">{summary}</p> : null}
      <GroupMarks attached={attached} comments={marked} files={[]} />
      <div className="mt-3">
        <Discussion
          comments={elsewhere}
          target={{ on: "topic" }}
          draft="topic"
          writing={writing}
          onWriting={setWriting}
          ask={t("comment.whole")}
          headed={(comment) => <About comment={comment} />}
        />
      </div>
    </section>
  );
}

function About({ comment: { target } }: { comment: Comment }) {
  const { t } = useLanguage();
  if (target.on === "lines") return <QuotedLines target={target} title={target.path} />;
  if (target.on === "topic" && target.commit) {
    return (
      <p className="text-muted-foreground">
        {t("comment.about.commit", { sha: target.commit.slice(0, 9) })}
      </p>
    );
  }
  if (target.on !== "brief") return null;
  return (
    <blockquote className="text-muted-foreground">
      {t("comment.quote")} {target.quote}
    </blockquote>
  );
}
