import { type ChangedFile, type Comment, hasArrived } from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import { useApprove, useIsApproving } from "../approval/approve.ts";
import {
  useCommentsBeingSent,
  useSendComment,
  useWriteComment,
  type WrittenComment,
} from "./change-comments.ts";
import { useDeliveries } from "../agents/send.ts";
import { useTopic } from "../topics/topics.ts";
import type { Attached } from "../changes/attach.ts";
import { commentDelivery, commentMarks, commentsIn } from "./comments.ts";

const none: readonly Comment[] = [];

export const useComments = (topicId: string) => useTopic(topicId).data?.comments ?? none;

export function useCommentMarks(
  language: Parameters<typeof commentMarks>[0],
  topicId: string,
  files: readonly ChangedFile[],
  attached: Attached,
  also: readonly Comment[] = none,
) {
  const comments = commentsIn(useComments(topicId), files, attached);
  return commentMarks(language, [...comments, ...also], useCommentsBeingSent(topicId));
}

export function useWriting(topicId: string) {
  const write = useWriteComment(topicId);
  const send = useSendComment(topicId);
  return {
    saving: write.isPending,
    error: write.error,
    send: (comment: WrittenComment, onKept: () => void) =>
      void write.mutateAsync(comment).then(
        ({ id }) => {
          onKept();
          send.mutate(id);
        },
        () => {},
      ),
  };
}

export function useDelivery(t: Translate, comment: Comment) {
  const { id, topicId, approves } = comment;
  const topic = useTopic(topicId).data?.topic;
  const { data: deliveries } = useDeliveries(topicId);
  const beingSent = useCommentsBeingSent(topicId);
  const send = useSendComment(topicId);
  const approve = useApprove(topicId);
  const isApproving = useIsApproving(topicId);
  if (!topic || !deliveries) return undefined;
  const approved = hasArrived(comment) ? undefined : approves;
  const isBeingSent = beingSent.has(id) || (approved !== undefined && isApproving);
  const delivery = commentDelivery(t, topic, comment, deliveries, isBeingSent);
  return (
    delivery && {
      ...delivery,
      error: approved === undefined ? send.error : approve.error,
      send: () => (approved === undefined ? send.mutate(id) : approve.mutate(approved)),
    }
  );
}
