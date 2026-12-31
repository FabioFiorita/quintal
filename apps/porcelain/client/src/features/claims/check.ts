import type { ClaimCheck } from "@porcelain/contracts";
import { useMutationState } from "@tanstack/react-query";
import { inNoLine } from "@quintal/api/client";
import { change } from "../../product.ts";
import { keys } from "../../keys.ts";
import { refresh } from "../../refresh.ts";

const checking = (topicId: string) => ["check", topicId] as const;

export const useRecheck = change((client, topicId: string) => ({
  ...inNoLine,
  mutationKey: checking(topicId),
  mutationFn: async (claimIds: readonly string[]) => {
    const { results } = await client.recheck(topicId, [...claimIds]);
    return results;
  },
  onSettled: refresh(keys.topic(topicId), keys.topics),
}));

export function useBeingChecked(topicId: string) {
  const sent = useMutationState({
    filters: { mutationKey: checking(topicId), status: "pending" },
    select: ({ state }) => state.variables as readonly string[],
  });
  return new Set(sent.flat());
}

export function useCheckProblem(topicId: string) {
  const problems = useMutationState({
    filters: { mutationKey: checking(topicId), status: "success" },
    select: ({ state }) => (state.data as ClaimCheck[]).find(({ problem }) => problem)?.problem,
  });
  return problems.at(-1) ?? undefined;
}
