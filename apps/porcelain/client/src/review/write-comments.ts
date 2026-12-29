import type { ChangedFile, Comment } from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import {
  useCommentsBeingSent,
  useSendComment,
  useWriteComment,
  type WrittenComment,
} from "../changes.ts";
import { useDeliveries, useTopic } from "../queries.ts";
import type { Attached } from "./attach.ts";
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
  const { topicId } = comment;
  const topic = useTopic(topicId).data?.topic;
  const { data: deliveries } = useDeliveries(topicId);
  const beingSent = useCommentsBeingSent(topicId);
  const send = useSendComment(topicId);
  if (!topic || !deliveries) return undefined;
  const delivery = commentDelivery(t, topic, comment, deliveries, beingSent.has(comment.id));
  return delivery && { ...delivery, error: send.error, send: () => send.mutate(comment.id) };
}
