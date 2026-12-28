import { briefingOf, useFoundPlace, useHistory } from "@porcelain/client";
import { nameOf, type TopicDetail } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Quiet, Scroll } from "../../ui/index.ts";
import { EvidenceView } from "../evidence/evidence-view.tsx";
import { BriefingPage } from "../explainer/briefing-page.tsx";
import { usePlace, type Target } from "../topic/place.ts";
import { Banner } from "./banner.tsx";
import { ChangeProof } from "./change-proof.tsx";
import { CitedFile } from "./cited-code.tsx";
import { ClaimProof } from "./claim-proof.tsx";
import { CommitProof } from "./commit-proof.tsx";
import { proofBeside } from "./target.ts";

export function Proof({ detail, beside }: { detail: TopicDetail; beside: boolean }) {
  const { t } = useLanguage();
  const { topicId, view, target: asked } = usePlace();
  const target = beside ? proofBeside(view, asked, detail) : asked;
  const why = useReason(topicId, target);
  if (target.commit) {
    return (
      <>
        <Banner why={why.words} title={why.title ?? t("proof.commit")} />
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
        <Banner why={why.words} title={why.title ?? nameOf(target.path)} />
        <CitedFile topicId={topicId} target={target} path={target.path} note={why.note ?? ""} />
      </>
    );
  }
  const item = detail.evidence.find(({ id }) => id === target.evidence);
  if (item) {
    return (
      <Scroll paper>
        <EvidenceView key={item.id} item={item} />
      </Scroll>
    );
  }
  const claim = detail.claims.find(({ id }) => id === target.claim);
  if (claim) {
    return (
      <ClaimProof
        key={claim.id}
        claim={claim}
        detail={detail}
        cite={target.cite ?? 1}
        beside={beside}
      />
    );
  }
  const briefing = briefingOf(t, detail);
  if (briefing && target.briefing) {
    return (
      <>
        <Banner why={t("briefing.title")} title={briefing.writer} />
        <BriefingPage page={briefing.page} detail={detail} />
      </>
    );
  }
  return <Quiet title={t("proof.title")} body={t("phone.pick")} />;
}

function useReason(topicId: string, { answer, briefing, path, from }: Target) {
  const { t } = useLanguage();
  const { view } = usePlace();
  const { data: history } = useHistory(topicId);
  const found = useFoundPlace(topicId, path, from);
  const question = history?.find(({ id }) => id === answer)?.question;
  if (question) return { words: t("proof.answer"), title: question };
  if (view === "files" && found) {
    return { words: t("proof.file.asked"), title: found.question, note: found.reason };
  }
  if (briefing) return { words: t("proof.explainer"), title: undefined };
  return { words: t(view === "files" ? "proof.file" : "proof.history"), title: undefined };
}
