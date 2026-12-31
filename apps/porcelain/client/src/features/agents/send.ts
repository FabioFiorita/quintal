import { inNoLine } from "@quintal/api/client";
import { change, query } from "../../product.ts";
import { keys } from "../../keys.ts";
import { refresh } from "../../refresh.ts";

export const [, useDeliveries] = query(
  (topicId: string) => [...keys.topic(topicId), "deliveries"] as const,
  async (client, _signal, topicId) => {
    const { deliveries } = await client.deliveries(topicId);
    return deliveries;
  },
);

export const useSend = change((client, topicId: string) => ({
  ...inNoLine,
  mutationFn: () => client.send(topicId, {}),
  onSettled: refresh(keys.topic(topicId)),
}));
