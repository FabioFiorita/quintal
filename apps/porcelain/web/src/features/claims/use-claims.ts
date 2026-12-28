import { useBeingChecked, useDecide, useRecheck } from "@porcelain/client";
import type { Claim, TopicDetail } from "@porcelain/contracts";
import { useState } from "react";
import { usePlace } from "@/features/topic/place.ts";
import type { Reply } from "./claim-card.tsx";

export function useClaims({ topic, claims }: TopicDetail) {
  const { place, pick } = usePlace();
  const [reply, setReply] = useState<{ claimId: string; choice: Reply }>();
  const checking = useBeingChecked(topic.id);
  const recheck = useRecheck(topic.id);
  const decide = useDecide(topic.id, topic.headSha);
  const open = claims.find(({ id }) => id === place.claim);
  return {
    problem: recheck.error ?? decide.error,
    checking,
    check: (claimIds: readonly string[]) => recheck.mutate(claimIds),
    jump: (claimId: string) => pick({ scope: place.scope, claim: claimId }),
    keys: open && {
      ...(checking.has(open.id) ? {} : { v: () => recheck.mutate([open.id]) }),
      a: () => decide.mutate({ claimId: open.id, decision: { choice: "approve", note: "" } }),
      x: () => setReply({ claimId: open.id, choice: "reject" }),
    },
    cardOf: (claim: Claim) => ({
      claim,
      open: claim.id === open?.id,
      checking: checking.has(claim.id),
      deciding: decide.isPending && decide.variables.claimId === claim.id,
      reply: reply?.claimId === claim.id ? reply.choice : undefined,
      onOpen: () =>
        pick({ scope: place.scope, claim: claim.id === open?.id ? undefined : claim.id }),
      onCheck: () => recheck.mutate([claim.id]),
      onReply: (choice: Reply | undefined) => setReply(choice && { claimId: claim.id, choice }),
      onDecide: (decision: Parameters<typeof decide.mutate>[0]["decision"]) => {
        setReply(undefined);
        decide.mutate({ claimId: claim.id, decision });
      },
    }),
  };
}

export type Claims = ReturnType<typeof useClaims>;
