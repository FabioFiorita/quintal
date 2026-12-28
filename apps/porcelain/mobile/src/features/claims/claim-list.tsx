import { useBeingChecked, useDecide, useRecheck, useTopic } from "@porcelain/client";
import type { Claim } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Note, Revealed, View } from "../../ui/index.ts";
import { Failure } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";
import { ClaimCard } from "./claim-card.tsx";

export function ClaimList({ claims }: { claims: readonly Claim[] }) {
  const { t } = useLanguage();
  const { topicId, target, choose } = usePlace();
  const { data: detail } = useTopic(topicId);
  const checking = useBeingChecked(topicId);
  const recheck = useRecheck(topicId);
  const decide = useDecide(topicId, detail?.topic.headSha ?? "");
  const problem = recheck.error ?? decide.error;
  if (claims.length === 0) return null;
  return (
    <View label={t("review.claims")}>
      {problem ? (
        <Note>
          <Failure error={problem} />
        </Note>
      ) : null}
      {claims.map((claim) => {
        const open = claim.id === target.claim;
        return (
          <Revealed key={claim.id} on={open}>
            <ClaimCard
              claim={claim}
              open={open}
              checking={checking.has(claim.id)}
              deciding={decide.isPending && decide.variables.claimId === claim.id}
              onOpen={() => choose(open ? {} : { claim: claim.id })}
              onCheck={() => recheck.mutate([claim.id])}
              onDecide={(decision) => decide.mutate({ claimId: claim.id, decision })}
            />
          </Revealed>
        );
      })}
    </View>
  );
}
