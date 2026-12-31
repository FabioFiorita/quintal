import { inNoLine } from "@quintal/api/client";
import { change, query } from "../../product.ts";
import { keys } from "../../keys.ts";
import { refresh } from "../../refresh.ts";

export const [, useDeliveries] = query(
  (topicId: string) => [...keys.topic(topicId), "deliveries"] as const,
  (client, _signal, topicId) => client.deliveries(topicId),
);

export const useSend = change((client, topicId: string) => ({
  ...inNoLine,
  mutationFn: () => client.send(topicId, {}),
  onSettled: refresh(keys.topic(topicId)),
}));
