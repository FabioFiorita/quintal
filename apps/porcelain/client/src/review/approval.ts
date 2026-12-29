import {
  commentWaitsToBeSent,
  hasArrived,
  isApproval,
  reviewSet,
  type TopicDetail,
  waitsToBeSent,
} from "@porcelain/contracts";
import { useApprove, useIsApproving } from "../changes.ts";
import { refusedWith } from "../product.ts";
import { useChanges } from "../queries.ts";
import { claimsToRead } from "./marks.ts";
import { countWords } from "./words.ts";

type ApprovalState = "open" | "undelivered" | "approved" | "moved";

export function useApproval(
  language: Parameters<typeof countWords>[0],
  { topic, claims, comments, merged }: TopicDetail,
) {
  const { t } = language;
  const { id, headSha } = topic;
  const counts = countWords(language);
  const { data: changes } = useChanges(id, "topic");
  const approve = useApprove(id);
  const sending = useIsApproving(id);

  const given = comments.findLast(isApproval);
  const state: ApprovalState = !given
    ? "open"
    : !hasArrived(given)
      ? "undelivered"
      : given.approves === headSha
        ? "approved"
        : "moved";
  const left = changes ? reviewSet(changes.files).left : 0;
  const answers = comments.filter(({ unseen }) => unseen).length;
  const waiting = claimsToRead(claims).waiting;
  const unsent = {
    comments: comments.filter((one) => !isApproval(one) && commentWaitsToBeSent(one)).length,
    decisions: claims.filter(waitsToBeSent).length,
  };
  return {
    state,
    comment: given,
    sha: given?.approves?.slice(0, 9),
    canApprove: !merged && changes?.files.length !== 0 && (state === "open" || state === "moved"),
    reviewed: changes && (left > 0 ? counts.left(left) : t("changes.allReviewed")),
    unread: [
      ...(left > 0 ? [counts.left(left)] : []),
      ...(waiting > 0 ? [counts.claimsWithoutAnswer(waiting)] : []),
      ...(answers > 0 ? [counts.comments("new", answers)] : []),
    ],
    goesWithIt: (["comments", "decisions"] as const).flatMap((kind) =>
      unsent[kind] > 0 ? [counts.goesWithApproval(kind, unsent[kind])] : [],
    ),
    hasMoved: (seenSha: string) =>
      seenSha !== headSha || refusedWith(approve.error, "change_moved"),
    approve: approve.mutate,
    sending,
    error: approve.error,
    forget: approve.reset,
  };
}

export type Approval = ReturnType<typeof useApproval>;
