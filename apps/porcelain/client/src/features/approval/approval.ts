import {
  asksPerson,
  type Comment,
  commentWaitsToBeSent,
  hasArrived,
  isApproval,
  isUndecidedAlert,
  reviewSet,
  type Topic,
  type TopicDetail,
} from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import { useApprove, useIsApproving } from "./approve.ts";
import { refusedWith } from "../../product.ts";
import { useChanges } from "../changes/files.ts";
import { useIsComputerOff } from "../changes/computer.ts";
import { agentCalled, countWords } from "../../words.ts";

type ApprovalState = "open" | "undelivered" | "approved" | "moved";

const some = (number: number, words: (number: number) => string) =>
  number > 0 ? [words(number)] : [];

export function useApproval(
  language: Parameters<typeof countWords>[0],
  { topic, comments, merged }: TopicDetail,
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
  const files = changes?.files ?? [];
  const { left, isAll } = reviewSet(files);
  const supporting = isAll ? 0 : files.filter((one) => one.supporting && !one.reviewed).length;
  const answers = comments.filter(({ unseen }) => unseen).length;
  const asked = comments.filter(asksPerson).length;
  const alerts = comments.filter(isUndecidedAlert).length;
  const unsent = comments.filter((one) => !isApproval(one) && commentWaitsToBeSent(one)).length;
  const reviewed =
    left > 0
      ? counts.left(left)
      : supporting > 0
        ? `${t("approve.unread")}: ${counts.supporting(supporting)}`
        : changes && t("changes.allReviewed");
  const waits = [
    ...some(left, counts.left),
    ...some(alerts, counts.alertsWithoutAnswer),
    ...some(asked, (number) => counts.comments("asked", number)),
    ...some(answers, (number) => counts.comments("new", number)),
  ];
  const said = { undelivered: "undelivered", approved: "approved", moved: "changed" } as const;
  return {
    state,
    words: state === "open" ? reviewed : t(`approve.${said[state]}`),
    comment: given,
    sha: given?.approves?.slice(0, 9),
    canApprove:
      !isOff && !merged && changes?.files.length !== 0 && (state === "open" || state === "moved"),
    isReady: waits.length === 0,
    unread: [...waits, ...some(supporting, counts.supporting)],
    goesWithIt: unsent > 0 ? counts.goesWithApproval(unsent) : undefined,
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

export function useAskedApproval(
  language: Parameters<typeof countWords>[0],
  { approval, topic, seenSha, onClose }: AskedApproval,
) {
  const { t } = language;
  const open = seenSha !== undefined;
  const uncommitted = useChanges(topic.id, "working", open).data?.files.length ?? 0;
  const sha = seenSha ?? topic.headSha;
  return {
    ...approval,
    open,
    body: t("approve.body", { agent: agentCalled(t, topic), sha: sha.slice(0, 9) }),
    uncommitted: uncommitted > 0 ? countWords(language).uncommitted(uncommitted) : undefined,
    hasMoved: open && approval.hasMoved(seenSha),
    approve: () => approval.approve(sha, { onSuccess: onClose }),
  };
}
