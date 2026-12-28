import { useHistory, useLog } from "@porcelain/client";
import type { Claim, TopicDetail } from "@porcelain/contracts";
import type { ReactNode } from "react";
import { ReviewBar } from "@/features/changes/review-bar.tsx";
import { useReview } from "@/features/changes/use-review.ts";
import { EvidenceProof } from "@/features/evidence/evidence-proof.tsx";
import { FileProof } from "@/features/files/file-proof.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Quiet } from "@/ui/notice.tsx";
import { Banner, LineCounts, PathLine } from "./banner.tsx";
import { ClaimProof } from "./claim-proof.tsx";
import { CommitProof } from "./commit-proof.tsx";
import { FileDiff, LayoutChoice } from "./file-diff.tsx";
import { FileText } from "./file-text.tsx";

export function ProofPane({ detail }: { detail: TopicDetail }) {
  const { view } = usePlace();
  switch (view) {
    case "explainer":
      return <ExplainerProof detail={detail} />;
    case "claims":
      return <ClaimsProof detail={detail} />;
    case "evidence":
      return <ChosenEvidence detail={detail} />;
    case "changes":
      return <ChangeProof detail={detail} />;
    case "files":
      return <FileProof claims={detail.claims} />;
    case "history":
      return <HistoryProof />;
  }
}

function Shell({ banner, children }: { banner: ReactNode; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col">
      {banner}
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}

function OneClaim({ claim }: { claim: Claim }) {
  const { t } = useLanguage();
  return (
    <Shell banner={<Banner why={t("proof.claim")} title={claim.title} mark={claim.status} />}>
      <ClaimProof key={claim.id} claim={claim} />
    </Shell>
  );
}

function ClaimsProof({ detail }: { detail: TopicDetail }) {
  const { claims } = detail;
  const { place } = usePlace();
  const claim = claims.find(({ id }) => id === place.claim) ?? claims[0];
  return claim ? <OneClaim claim={claim} /> : <ChangeProof detail={detail} />;
}

function ExplainerProof({ detail }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const { place } = usePlace();
  if (place.commit) {
    return (
      <Shell banner={<Banner why={t("proof.explainer")} title={t("proof.commit")} />}>
        <CommitProof sha={place.commit} />
      </Shell>
    );
  }
  if (place.path) {
    return <CitedFile why={t("proof.explainer")} title={place.path} path={place.path} />;
  }
  return <ClaimsProof detail={detail} />;
}

function CitedFile({ why, title, path }: { why: string; title: string; path: string }) {
  const { place } = usePlace();
  const cited = place.from && {
    startLine: place.from,
    endLine: place.to ?? place.from,
    note: "",
    tone: "celadon" as const,
  };
  return (
    <Shell banner={<Banner why={why} title={title} />}>
      <div className="flex h-full flex-col">
        <PathLine path={path} />
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <FileText path={path} cited={cited || undefined} />
        </div>
      </div>
    </Shell>
  );
}

function ChosenEvidence({ detail }: { detail: TopicDetail }) {
  const { evidence } = detail;
  const { t } = useLanguage();
  const { place } = usePlace();
  const item = evidence.find(({ id }) => id === place.evidence) ?? evidence[0];
  if (!item) return <ChangeProof detail={detail} />;
  return (
    <Shell banner={<Banner why={t("proof.evidence")} title={item.title} />}>
      <EvidenceProof key={item.id} item={item} />
    </Shell>
  );
}

function ChangeProof({ detail: { claims } }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const review = useReview();
  const { query, scope, open: file } = review;
  if (!query.data) return null;
  if (!file) return <Quiet title={t("changes.none")} />;
  const group = query.data.groups.find(({ paths }) => paths.includes(file.path));
  const claim = claims.find(({ id }) => id === group?.claimId);
  const related = review.relatedTitle;
  return (
    <Shell
      banner={
        related ? (
          <Banner why={t("proof.change.related")} title={related} />
        ) : (
          <Banner
            why={claim ? t("proof.change.claim") : t("proof.change")}
            title={claim?.title ?? group?.title ?? file.path}
            mark={claim?.status}
          />
        )
      }
    >
      <div className="flex h-full flex-col">
        <PathLine path={file.path}>
          <LineCounts {...file} />
          <LayoutChoice />
        </PathLine>
        <div key={file.path} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <FileDiff scope={scope} path={file.path} />
        </div>
        <ReviewBar review={review} />
      </div>
    </Shell>
  );
}

function HistoryProof() {
  const { t } = useLanguage();
  const { topicId, place } = usePlace();
  const { data: history } = useHistory(topicId);
  const { data: log } = useLog(topicId);
  const answer = history?.find(({ id }) => id === place.answer);
  const why = t(answer ? "proof.answer" : "proof.history");
  if (place.path && !place.commit) {
    return <CitedFile why={why} title={answer?.question ?? place.path} path={place.path} />;
  }
  const cited = answer?.citations.find((citation) => citation.kind === "commit");
  const sha = place.commit ?? cited?.sha ?? log?.pages[0]?.commits[0]?.sha;
  if (!sha) return null;
  return (
    <Shell banner={<Banner why={why} title={answer?.question ?? t("proof.commit")} />}>
      <CommitProof key={sha} sha={sha} />
    </Shell>
  );
}
