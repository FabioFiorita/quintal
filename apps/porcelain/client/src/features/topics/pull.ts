import { inNoLine } from "@quintal/api/client";
import { change, query } from "../../product.ts";
import { keys } from "../../keys.ts";
import { refresh } from "../../refresh.ts";

export const [, useCanPull] = query(
  (topicId: string, headSha: string) => [...keys.canPull(topicId), headSha] as const,
  (client, _signal, topicId, _headSha) => client.canPull(topicId),
);

export const usePull = change((client, topicId: string) => ({
  ...inNoLine,
  mutationFn: () => client.pull(topicId),
  onSettled: refresh(keys.topic(topicId), keys.canPull(topicId)),
}));
