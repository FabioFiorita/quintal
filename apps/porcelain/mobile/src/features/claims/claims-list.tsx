import {
  claimsToRead,
  useBeingChecked,
  useCheckProblem,
  useDecide,
  useRecheck,
} from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import type { ReactNode } from "react";
import { useLanguage } from "../../language.ts";
import { Button, Note, Revealed, Scroll, View, Words } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";
import { Failure } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";
import { ClaimCard } from "./claim-card.tsx";
import { SendBar } from "./send-bar.tsx";

export function ClaimsList({
  detail: { topic, claims: given, explainers },
  lead,
}: {
  detail: TopicDetail;
  lead: ReactNode;
}) {
  const { t } = useLanguage();
  const counts = useCounts();
  const { target, choose } = usePlace();
  const unanswered = useCheckProblem(topic.id);
  const checking = useBeingChecked(topic.id);
  const recheck = useRecheck(topic.id);
  const decide = useDecide(topic.id, topic.headSha);
  const { claims, toCheck } = claimsToRead(given);
  const problem = recheck.error ?? decide.error;
  return (
    <>
      <View layout="row" gap="regular" pad="bar">
        {lead}
        <View fill />
        {toCheck.length > 0 ? (
          <Button
            kind="secondary"
            size="compact"
            label={counts.check(toCheck.length)}
            loading={toCheck.every((id) => checking.has(id))}
            onPress={() => recheck.mutate(toCheck)}
          />
        ) : null}
      </View>
      <Scroll paper tight>
        {problem || unanswered ? (
          <Note>
            {problem ? (
              <Failure error={problem} />
            ) : (
              <Words size="small">{t("claims.noChecker")}</Words>
            )}
          </Note>
        ) : null}
        {topic.summary && explainers.length === 0 ? (
          <View pad="side">
            <Words tone="quiet">{topic.summary}</Words>
          </View>
        ) : null}
        <View label={t("review.claims")}>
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
      </Scroll>
      <SendBar topic={topic} claims={given} />
    </>
  );
}
