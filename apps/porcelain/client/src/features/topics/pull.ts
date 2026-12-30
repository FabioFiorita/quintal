import { inNoLine } from "@quintal/api/client";
import { change, query } from "../../product.ts";
import { keys } from "../../keys.ts";
import { refresh } from "../../refresh.ts";

export const [, useCanPull] = query(
  (topicId: string, headSha: string) => [...keys.canPull(topicId), headSha] as const,
  async (client, _signal, topicId, _headSha) => {
    const { waiting } = await client.canPull(topicId);
    return waiting;
  },
);

export const usePull = change((client, topicId: string) => ({
  ...inNoLine,
  mutationFn: () => client.pull(topicId),
  onSettled: refresh(keys.topic(topicId), keys.canPull(topicId)),
}));
