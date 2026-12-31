import {
  asksPerson,
  type Comment,
  commentWaitsToBeSent,
  hasArrived,
  isApproval,
  reviewSet,
  type Topic,
  type TopicDetail,
  waitsToBeSent,
} from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import { useApprove, useIsApproving } from "./approve.ts";
import { refusedWith } from "../../product.ts";
import { useChanges } from "../changes/files.ts";
import { useIsComputerOff } from "../changes/computer.ts";
import { agentCalled, countWords } from "../../words.ts";
import { claimsToRead } from "../claims/marks.ts";

type ApprovalState = "open" | "undelivered" | "approved" | "moved";

export function useApproval(
  language: Parameters<typeof countWords>[0],
  { topic, claims, comments, merged }: TopicDetail,
) {
  const { t } = language;
  const { id, headSha } = topic;
  const counts = countWords(language);
  const { data: changes } = useChanges(id, "topic");
  const isOff = useIsComputerOff(id);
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
  const asked = comments.filter(asksPerson).length;
  const waiting = claimsToRead(claims).waiting;
  const unsent = {
    comments: comments.filter((one) => !isApproval(one) && commentWaitsToBeSent(one)).length,
    decisions: claims.filter(waitsToBeSent).length,
  };
  const reviewed = changes && (left > 0 ? counts.left(left) : t("changes.allReviewed"));
  const said = { undelivered: "undelivered", approved: "approved", moved: "changed" } as const;
  return {
    state,
    words: state === "open" ? reviewed : t(`approve.${said[state]}`),
    comment: given,
    sha: given?.approves?.slice(0, 9),
    canApprove:
      !isOff && !merged && changes?.files.length !== 0 && (state === "open" || state === "moved"),
    unread: [
      ...(left > 0 ? [counts.left(left)] : []),
      ...(waiting > 0 ? [counts.claimsWithoutAnswer(waiting)] : []),
      ...(asked > 0 ? [counts.comments("asked", asked)] : []),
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

export const approvalWords = (t: Translate, { approves }: Comment) =>
  approves && t("approve.said", { sha: approves.slice(0, 9) });

export type Approval = ReturnType<typeof useApproval>;

export interface AskedApproval {
  readonly approval: Approval;
  readonly topic: Topic;
  readonly seenSha: string | undefined;
  readonly onClose: () => void;
}

export function askedApproval(t: Translate, { approval, topic, seenSha, onClose }: AskedApproval) {
  const sha = seenSha ?? topic.headSha;
  return {
    ...approval,
    open: seenSha !== undefined,
    body: t("approve.body", { agent: agentCalled(t, topic), sha: sha.slice(0, 9) }),
    hasMoved: seenSha !== undefined && approval.hasMoved(seenSha),
    approve: () => approval.approve(sha, { onSuccess: onClose }),
  };
}
