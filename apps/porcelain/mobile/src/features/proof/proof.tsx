import { briefingOf, onePageWith } from "@porcelain/client";
import { nameOf, type TopicDetail } from "@porcelain/contracts";
import { View } from "react-native";
import {
  BelowHeader,
  Scroll,
  StatusText,
  Strip,
  Text,
  useWhenReady,
  useLanguage,
} from "../../ui/index.ts";
import { useReview } from "../changes/use-review.ts";
import { useDates } from "../counts.ts";
import { ChoosingLines } from "../comments/chosen-lines.tsx";
import { EvidenceView } from "../evidence/evidence-view.tsx";
import { BriefingPage } from "../explainer/briefing-page.tsx";
import { NothingHere } from "../loaded.tsx";
import { LiveNote } from "../live-note.tsx";
import { usePlace } from "../topic/place.ts";
import { Banner } from "./banner.tsx";
import { ChangeProof } from "./change-proof.tsx";
import { CitedFile } from "./cited-code.tsx";
import { ClaimProof } from "./claim-proof.tsx";
import { CommitProof } from "./commit-proof.tsx";
import { StepsAround } from "./steps-around.tsx";
import { proofBeside } from "./target.ts";

export function Proof(shown: { detail: TopicDetail; beside: boolean }) {
  return (
    <BelowHeader>
      {shown.beside ? null : <LiveNote fixed />}
      <ChoosingLines>
        <Shown {...shown} />
      </ChoosingLines>
    </BelowHeader>
  );
}

function Shown({ detail, beside }: { detail: TopicDetail; beside: boolean }) {
  const { t } = useLanguage();
  const { topicId, target: asked } = usePlace();
  const target = beside ? proofBeside(asked, detail) : asked;
  const why = t(target.briefing ? "proof.explainer" : "proof.file");
  const briefing = briefingOf(t, detail);
  if (briefing && target.briefing === "open") {
    return (
      <>
        <Banner why={t("briefing.title")} title={briefing.writer} />
        <BriefingAge briefing={briefing} />
        <BriefingPage page={briefing.page} detail={detail} />
      </>
    );
  }
  if (target.commit) {
    return (
      <>
        <Banner why={why} title={t("proof.commit")} />
        <CommitProof key={target.commit} topicId={topicId} sha={target.commit} path={target.path} />
      </>
    );
  }
  if (target.path && target.scope) {
    return (
      <ChangeProof
        key={target.path}
        claims={detail.claims}
        topicId={topicId}
        scope={target.scope}
        path={target.path}
      />
    );
  }
  if (target.path) {
    return (
      <>
        <Banner why={why} title={nameOf(target.path)} />
        <CitedFile topicId={topicId} target={target} path={target.path} />
      </>
    );
  }
  const item = detail.evidence.find(({ id }) => id === target.evidence);
  if (item) {
    return (
      <>
        <StepsAround shows="evidence" />
        <Scroll key={item.id}>
          <View className="gap-10">
            {onePageWith(detail.evidence, item).map((one) => (
              <EvidenceView key={one.id} item={one} comments={detail.comments} />
            ))}
          </View>
        </Scroll>
      </>
    );
  }
  const claim = detail.claims.find(({ id }) => id === target.claim);
  if (claim) {
    return <ClaimProof key={claim.id} claim={claim} detail={detail} cite={target.cite ?? 1} />;
  }
  return beside ? <FirstFile /> : <NothingHere title={t("failure.notFound")} />;
}

function FirstFile() {
  const { t } = useLanguage();
  const { choose } = usePlace();
  const { files, groups, query } = useReview("topic");
  const first = files[0] ?? groups[0]?.files[0];
  useWhenReady(first?.path, (path) => choose({ scope: "topic", path }));
  return query.data && !first ? <NothingHere title={t("changes.none")} /> : null;
}

function BriefingAge({
  briefing: { page, revision, earlier },
}: {
  briefing: NonNullable<ReturnType<typeof briefingOf>>;
}) {
  const { t } = useLanguage();
  const dates = useDates();
  return (
    <Strip>
      <View className="flex-1">
        <View className="flex-row flex-wrap items-center gap-3">
          {revision ? <Text variant="quiet">{revision}</Text> : null}
          <Text variant="quiet">{t("briefing.updated", { when: dates.day(page.updatedAt) })}</Text>
        </View>
        {earlier ? <StatusText tone="amber">{t("briefing.earlier")}</StatusText> : null}
      </View>
    </Strip>
  );
}
