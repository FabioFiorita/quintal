import type { AddComment } from "@porcelain/contracts";
import { useMutationState } from "@tanstack/react-query";
import { inNoLine } from "@quintal/api/client";
import { change } from "../../product.ts";
import { keys } from "../../keys.ts";
import { inLine, refresh } from "../../refresh.ts";
import { workKey } from "../work-done.ts";

const refreshComments = (topicId: string) =>
  refresh(keys.detail(topicId), [...keys.topic(topicId), "deliveries"]);

export interface WrittenComment extends AddComment {
  readonly commentId?: string | undefined;
}

export const useWriteComment = change((client, topicId: string) => ({
  ...inLine("comments", topicId),
  mutationFn: ({ commentId, target, body }: WrittenComment) =>
    commentId === undefined
      ? client.addComment(topicId, { target, body })
      : client.changeComment(topicId, commentId, { body }),
  onSettled: refreshComments(topicId),
}));

export const useSettleComment = change((client, topicId: string) => ({
  ...inLine("comments", topicId),
  mutationFn: ({ commentId, done }: { commentId: string; done: boolean }) =>
    client.changeComment(topicId, commentId, { done }),
  onSettled: refreshComments(topicId),
}));

export const useSeeComment = change((client, topicId: string) => ({
  ...inNoLine,
  mutationFn: (commentId: string) => client.changeComment(topicId, commentId, { seen: true }),
  onSettled: refreshComments(topicId),
}));

const sendingComment = (topicId: string) => workKey("comment_sent", topicId);

export const useSendComment = change((client, topicId: string) => ({
  ...inNoLine,
  mutationKey: sendingComment(topicId),
  mutationFn: (commentId: string) => client.send(topicId, { commentIds: [commentId] }),
  onSettled: refreshComments(topicId),
}));

export function useCommentsBeingSent(topicId: string): ReadonlySet<string> {
  return new Set(
    useMutationState({
      filters: { mutationKey: sendingComment(topicId), status: "pending" },
      select: ({ state }) => state.variables as string,
    }),
  );
}
