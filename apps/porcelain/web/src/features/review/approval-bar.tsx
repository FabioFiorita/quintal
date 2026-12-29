import { type Approval, useApproval } from "@porcelain/client";
import type { Comment, TopicDetail } from "@porcelain/contracts";
import { useState } from "react";
import { Composer } from "@/features/comments/composer.tsx";
import { DeliveryState, Messages } from "@/features/comments/thread.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { CheckIcon, CircleAlertIcon } from "@/ui/icons.ts";
import { ApproveDialog } from "./approve-dialog.tsx";
import { NextReview } from "./next-review.tsx";

export function ApprovalBar({ detail, finished }: { detail: TopicDetail; finished: boolean }) {
  const { t } = useLanguage();
  const approval = useApproval(useLanguage(), detail);
  const [asking, setAsking] = useState<string>();
  const [writing, setWriting] = useState(false);
  const { state, comment, canApprove, unread } = approval;
  const { headSha } = detail.topic;
  if (!comment && !canApprove) return null;
  return (
    <section
      aria-label={t("approve.approve")}
      className="flex shrink-0 flex-col gap-2 border-t bg-sunk px-4 py-2.5 wide:px-5"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <State approval={approval} />
        <div className="ml-auto flex flex-wrap justify-end gap-2">
          {comment && comment.messages.length > 1 && !writing ? (
            <Button onClick={() => setWriting(true)}>{t("comment.reply")}</Button>
          ) : null}
          {finished || state === "approved" ? <NextReview leads={!canApprove} /> : null}
          {canApprove ? (
            <Button
              variant={unread.length === 0 ? "default" : "outline"}
              onClick={() => setAsking(headSha)}
            >
              <CheckIcon aria-hidden="true" />
              {t(state === "moved" ? "approve.again" : "approve.approve")}
            </Button>
          ) : null}
        </div>
      </div>
      {comment ? (
        <Answer comment={comment} writing={writing} onClose={() => setWriting(false)} />
      ) : null}
      <ApproveDialog
        approval={approval}
        topic={detail.topic}
        seenSha={asking}
        onClose={() => {
          setAsking(undefined);
          approval.forget();
        }}
      />
    </section>
  );
}

function State({ approval: { state, sha, reviewed } }: { approval: Approval }) {
  const { t } = useLanguage();
  if (state === "open") {
    return <p className="min-w-0 flex-auto font-medium tabular-nums">{reviewed}</p>;
  }
  const isApproved = state === "approved";
  const Icon = isApproved ? CheckIcon : CircleAlertIcon;
  const words = { approved: "approved", moved: "changed", undelivered: "undelivered" } as const;
  return (
    <p role="status" className="flex min-w-0 flex-auto items-center gap-2 font-medium">
      <Icon
        aria-hidden="true"
        className={`size-4 shrink-0 ${isApproved ? "text-celadon-ink" : "text-amber-ink"}`}
      />
      <span>
        {t(`approve.${words[state]}`)}{" "}
        <span className="text-xs font-normal whitespace-nowrap text-muted-foreground">
          {t("approve.at", { sha: sha ?? "" })}
        </span>
      </span>
    </p>
  );
}

function Answer({
  comment,
  writing,
  onClose,
}: {
  comment: Comment;
  writing: boolean;
  onClose: () => void;
}) {
  const { id, topicId, target, messages } = comment;
  return (
    <>
      {messages.length > 1 ? (
        <div className="flex max-h-48 flex-col-reverse overflow-y-auto overscroll-contain">
          <Messages comment={comment} onlyAnswers />
        </div>
      ) : null}
      <DeliveryState comment={comment} />
      {writing ? (
        <Composer about={{ commentId: id, target }} draft={`${topicId} ${id}`} onClose={onClose} />
      ) : null}
    </>
  );
}
