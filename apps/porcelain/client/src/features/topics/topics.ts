import { inNoLine } from "@quintal/api/client";
import { change, query } from "../../product.ts";
import { keys } from "../../keys.ts";
import { inLine, refresh } from "../../refresh.ts";

export const [, useTopics] = query(keys.topics, (client) => client.topics());

export const [topicQuery, useTopic] = query(keys.detail, (client, _signal, topicId) =>
  client.topic(topicId),
);

export const useArchive = change((client, topicId: string) => ({
  ...inLine("review", topicId),
  mutationFn: (archived: boolean) => client.archive(topicId, archived),
  onSettled: refresh(keys.topics, keys.topic(topicId)),
}));

export const useArchiveAll = change((client) => ({
  ...inNoLine,
  mutationFn: (topicIds: readonly string[]) =>
    Promise.all(topicIds.map((topicId) => client.archive(topicId, true))),
  onSettled: refresh(keys.topics, keys.everyTopic),
}));

export const useLabel = change((client, topicId: string) => ({
  ...inLine("review", topicId),
  mutationFn: (labels: readonly string[]) => client.label(topicId, [...labels]),
  onSettled: refresh(keys.topics, keys.topic(topicId)),
}));

export const useRemoveReview = change((client, topicId: string) => ({
  ...inLine("review", topicId),
  mutationFn: () => client.remove(topicId),
  onSettled: refresh(keys.topics),
}));
