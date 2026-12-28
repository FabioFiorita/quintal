import {
  commentDelivery,
  useCommentsBeingSent,
  useDeliveries,
  useSendComment,
  useTopic,
  useWriteComment,
  type WrittenComment,
} from "@porcelain/client";
import type { Comment } from "@porcelain/contracts";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";

const none: readonly Comment[] = [];

export function useComments() {
  const { topicId } = usePlace();
  return useTopic(topicId).data?.comments ?? none;
}

export function useWriting() {
  const { topicId } = usePlace();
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

export function useDelivery(comment: Comment) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const topic = useTopic(topicId).data?.topic;
  const { data: deliveries } = useDeliveries(topicId);
  const beingSent = useCommentsBeingSent(topicId);
  const send = useSendComment(topicId);
  if (!topic || !deliveries) return undefined;
  const delivery = commentDelivery(t, topic, comment, deliveries, beingSent.has(comment.id));
  return delivery && { ...delivery, error: send.error, send: () => send.mutate(comment.id) };
}
