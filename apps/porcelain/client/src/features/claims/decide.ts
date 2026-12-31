import type { Decide } from "@porcelain/contracts";
import { change } from "../../product.ts";
import { keys } from "../../keys.ts";
import { inLine, refresh } from "../../refresh.ts";

export type Verdict = Omit<Decide, "headSha">;

export const useDecide = change((client, topicId: string, headSha: string) => ({
  ...inLine("decisions", topicId),
  mutationFn: ({ claimId, decision }: { claimId: string; decision: Verdict | null }) =>
    decision
      ? client.decide(topicId, claimId, { ...decision, headSha })
      : client.undecide(topicId, claimId),
  onSettled: refresh(keys.topic(topicId)),
}));
