import { useIsMutating } from "@tanstack/react-query";
import { inNoLine } from "@quintal/api/client";
import { change } from "../../product.ts";
import { keys } from "../../keys.ts";
import { refresh } from "../../refresh.ts";

const approving = (topicId: string) => ["approve", topicId] as const;

export const useApprove = change((client, topicId: string) => ({
  ...inNoLine,
  mutationKey: approving(topicId),
  mutationFn: (headSha: string) => client.approve(topicId, { headSha }),
  onSettled: refresh(keys.topics, keys.detail(topicId), [...keys.topic(topicId), "deliveries"]),
}));

export const useIsApproving = (topicId: string) =>
  useIsMutating({ mutationKey: approving(topicId) }) > 0;
