import { useBeingChecked, useDecide, useIsComputerOff, useRecheck } from "@porcelain/client";
import type { Claim, TopicDetail } from "@porcelain/contracts";
import { shownIn, usePlace } from "@/features/topic/place.ts";
import type { Answering } from "./claim-answer.tsx";

export function useClaims({ topic, claims }: TopicDetail) {
  const { place, pick } = usePlace();
  const checking = useBeingChecked(topic.id);
  const recheck = useRecheck(topic.id);
  const decide = useDecide(topic.id, topic.headSha);
  const isOff = useIsComputerOff(topic.id);
  const open = claims.find(({ id }) => id === place.claim);
  const seen = shownIn(place) === "claim" ? open : undefined;
  return {
    problem: recheck.error ?? decide.error,
    checking,
    check: (claimIds: readonly string[]) => recheck.mutate(claimIds),
    keys: !isOff &&
      seen && {
        ...(checking.has(seen.id) ? {} : { v: () => recheck.mutate([seen.id]) }),
        a: () => decide.mutate({ claimId: seen.id, decision: { choice: "approve", note: "" } }),
        x: () => pick({ ...place, reply: "reject" }),
      },
    answering: (claim: Claim): Answering => ({
      claim,
      isOff,
      checking: checking.has(claim.id),
      deciding: decide.isPending && decide.variables.claimId === claim.id,
      reply: claim.id === open?.id ? place.reply : undefined,
      onCheck: () => recheck.mutate([claim.id]),
      onReply: (reply) => pick({ ...place, reply }),
      onDecide: (decision) => {
        if (place.reply) pick({ ...place, reply: undefined });
        decide.mutate({ claimId: claim.id, decision });
      },
    }),
  };
}

export type Claims = ReturnType<typeof useClaims>;
