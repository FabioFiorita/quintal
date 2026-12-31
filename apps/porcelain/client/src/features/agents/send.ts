import { query } from "../../product.ts";
import { keys } from "../../keys.ts";

export const [, useDeliveries] = query(
  (topicId: string) => [...keys.topic(topicId), "deliveries"] as const,
  (client, _signal, topicId) => client.deliveries(topicId),
);
