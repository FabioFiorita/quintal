import {
  countOf,
  useBeingChecked,
  useCheckProblem,
  useDecide,
  useRecheck,
  type Verdict,
} from "@porcelain/client";
import { type Claim, stillStands, type TopicDetail, waitsForCheck } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Button, Groove, Note, Quiet, Revealed, Scroll, View, Words } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";
import { Failure } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";
import { ClaimCard } from "./claim-card.tsx";
import { nextToDecide } from "./next.ts";
import { SendBar } from "./send-bar.tsx";

export function ClaimsPane({ detail: { topic, claims } }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const { target, choose } = usePlace();
  const checking = useBeingChecked(topic.id);
  const recheck = useRecheck(topic.id);
  const decide = useDecide(topic.id, topic.headSha);
  if (claims.length === 0) {
    return <Quiet title={t("claims.none.title")} body={t("claims.none.body")} />;
  }
  const openId = target.claim ?? nextToDecide(claims)?.id;

  const settle = (claim: Claim, decision: Verdict | null) =>
    decide.mutate(
      { claimId: claim.id, decision },
      {
        onSuccess: () => {
          if (decision) choose({ claim: nextToDecide(claims, claim.id)?.id ?? "none" });
        },
      },
    );

  return (
    <>
      <Scroll paper tight>
        <Summary claims={claims} topicId={topic.id} />
        <Problems topicId={topic.id} errors={[recheck.error, decide.error]} />
        {claims.map((claim) => (
          <Revealed key={claim.id} on={claim.id === openId}>
            <ClaimCard
              claim={claim}
              open={claim.id === openId}
              checking={checking.has(claim.id)}
              deciding={decide.isPending && decide.variables.claimId === claim.id}
              onOpen={() => choose({ claim: claim.id === openId ? "none" : claim.id })}
              onCheck={() => recheck.mutate([claim.id])}
              onDecide={(decision) => settle(claim, decision)}
            />
          </Revealed>
        ))}
      </Scroll>
      <SendBar topic={topic} claims={claims} />
    </>
  );
}

function Problems({ topicId, errors }: { topicId: string; errors: readonly (Error | null)[] }) {
  const { t } = useLanguage();
  const unanswered = useCheckProblem(topicId);
  const error = errors.find((one) => one !== null);
  if (!error && !unanswered) return null;
  return (
    <View pad="side">
      <Note>
        {error ? <Failure error={error} /> : <Words size="small">{t("claims.noChecker")}</Words>}
      </Note>
    </View>
  );
}

function Summary({ claims, topicId }: { claims: readonly Claim[]; topicId: string }) {
  const { t } = useLanguage();
  const counts = useCounts();
  const recheck = useRecheck(topicId);
  const checking = useBeingChecked(topicId);
  const waiting = claims.filter(waitsForCheck);
  const words = waiting.length === 0 ? t("claims.allChecked") : counts.notChecked(waiting.length);
  const doubts = countOf(claims, "doubt");
  const decided = claims.filter(stillStands).length;
  return (
    <View pad="all" gap="regular">
      <View layout="row" gap="regular">
        <View fill>
          <Words size="large" face="heading" heading>
            {words}
          </Words>
          <View layout="row" gap="regular">
            {doubts > 0 ? (
              <Words size="small" tone="amber" face="strong">
                {counts.doubts(doubts)}
              </Words>
            ) : null}
            <Words size="small" tone="quiet">
              {t("phone.decided", {
                done: counts.format(decided),
                total: counts.format(claims.length),
              })}
            </Words>
          </View>
        </View>
        {waiting.length > 1 ? (
          <Button
            kind="secondary"
            size="compact"
            label={t("claims.checkAll", { number: counts.format(waiting.length) })}
            loading={waiting.every(({ id }) => checking.has(id))}
            onPress={() => recheck.mutate(waiting.map(({ id }) => id))}
          />
        ) : null}
      </View>
      <Groove marks={claims.map(({ status }) => status)} label={words} />
    </View>
  );
}
