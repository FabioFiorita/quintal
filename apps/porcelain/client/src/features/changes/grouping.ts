import { useIsMutating } from "@tanstack/react-query";
import { inNoLine } from "@quintal/api/client";
import { change, prefix, query } from "../../product.ts";
import { keys } from "../../keys.ts";
import { refresh } from "../../refresh.ts";

export const [, useNewGroups] = query(
  (topicId: string, baseSha: string, headSha: string) =>
    [prefix, "new groups", topicId, baseSha, headSha] as const,
  (client, _signal, topicId) => client.groupChanges(topicId, false),
  { staleTime: Infinity },
);

const grouping = (topicId: string) => ["group", topicId] as const;

export const useGroupChanges = change((client, topicId: string) => ({
  ...inNoLine,
  mutationKey: grouping(topicId),
  mutationFn: (again: boolean) => client.groupChanges(topicId, again),
  onSettled: refresh([...keys.topic(topicId), "changes"]),
}));

export const useIsGrouping = (topicId: string) =>
  useIsMutating({ mutationKey: grouping(topicId) }) > 0;
