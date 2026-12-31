import type { ClaimCheck } from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import { useMutationState } from "@tanstack/react-query";
import { inNoLine } from "@quintal/api/client";
import { change } from "../../product.ts";
import { keys } from "../../keys.ts";
import { refresh } from "../../refresh.ts";
import { silentWords } from "../../words.ts";

const checking = (topicId: string) => ["check", topicId] as const;

export const useRecheck = change((client, topicId: string) => ({
  ...inNoLine,
  mutationKey: checking(topicId),
  mutationFn: (claimIds: readonly string[]) => client.recheck(topicId, [...claimIds]),
  onSettled: refresh(keys.topic(topicId), keys.topics),
}));

export function useBeingChecked(topicId: string) {
  const sent = useMutationState({
    filters: { mutationKey: checking(topicId), status: "pending" },
    select: ({ state }) => state.variables as readonly string[],
  });
  return new Set(sent.flat());
}

export function useCheckProblem(t: Translate, topicId: string) {
  const problems = useMutationState({
    filters: { mutationKey: checking(topicId), status: "success" },
    select: ({ state }) => (state.data as ClaimCheck[]).find(({ problem }) => problem),
  });
  const last = problems.at(-1);
  return last && (silentWords(t, last.silentAccount) ?? t("claims.noChecker"));
}
