import { briefingOf, commentsOnFile, fileWords, stepsAround } from "@porcelain/client";
import { type ChangedFile, type Claim, stillStands, type TopicDetail } from "@porcelain/contracts";
import { useState } from "react";
import { AskPane } from "@/features/ask/ask-pane.tsx";
import { ProjectFile } from "@/features/ask/project-file.tsx";
import { ReviewBar } from "@/features/changes/review-bar.tsx";
import { useReview } from "@/features/changes/use-review.ts";
import { Discussion } from "@/features/comments/discussion.tsx";
import { ProofDiscussion } from "@/features/comments/proof-discussion.tsx";
import { CheckProblem } from "@/features/claims/check-problem.tsx";
import { ClaimAnswer } from "@/features/claims/claim-answer.tsx";
import { useClaims } from "@/features/claims/use-claims.ts";
import { useCounts, useDates } from "@/features/counts.ts";
import { EvidenceProof } from "@/features/evidence/evidence-proof.tsx";
import { BriefingPage } from "@/features/explainer/briefing-page.tsx";
import { type Place, shownIn, usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import type { CitedLines } from "@/ui/code/citation.tsx";
import { IconButton } from "@/ui/button.tsx";
import { ChevronLeftIcon, ChevronRightIcon, MessageIcon, ShieldCheckIcon } from "@/ui/icons.ts";
import { Quiet } from "@/ui/notice.tsx";
import { Banner, LineCounts, PathLine } from "./banner.tsx";
import { ClaimProof } from "./claim-proof.tsx";
import { CommitProof } from "./commit-proof.tsx";
import { FileDiff, LayoutChoice } from "./file-diff.tsx";
import { FileText } from "./file-text.tsx";
import { Shell } from "./shell.tsx";

export function ProofPane({ detail }: { detail: TopicDetail }) {
  const { place } = usePlace();
  if (!place.ask) return <Proof detail={detail} />;
  const isBehind = place.ask === "behind";
  return (
    <div className="relative h-full">
      <div className={`h-full ${isBehind ? "invisible" : ""}`}>
        <AskPane detail={detail} />
      </div>
      {isBehind ? (
        <div className="absolute inset-0 bg-paper">
          <Proof detail={detail} />
        </div>
      ) : null}
    </div>
  );
}

function Proof({ detail }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const { place } = usePlace();
  const shows = shownIn(place);
  const briefing = briefingOf(t, detail);
  const item = shows === "evidence" && detail.evidence.find(({ id }) => id === place.evidence);
  const claim = shows === "claim" && detail.claims.find(({ id }) => id === place.claim);
  if (shows === "commit" && place.commit) {
    return (
      <Shell
        banner={
          <Banner
            why={t(place.briefing ? "proof.explainer" : "proof.answer")}
            title={t("proof.commit")}
          />
        }
      >
        <CommitProof sha={place.commit} />
      </Shell>
    );
  }
  if (shows === "path" && place.path && place.at) {
    return (
      <Shell banner={<Banner why={t("proof.answer")} title={place.path} />}>
        <ProjectFile projectId={detail.project.id} {...place} path={place.path} />
      </Shell>
    );
  }
  if (shows === "path" && place.path && place.briefing) {
    return <CitedFile why={t("proof.explainer")} title={place.path} path={place.path} />;
  }
  if (item) {
    return (
      <Shell
        banner={
          <Banner why={t("proof.evidence")} title={item.title}>
            <StepsAround shows="evidence" />
          </Banner>
        }
      >
        <EvidenceProof key={item.id} item={item} comments={detail.comments} />
      </Shell>
    );
  }
  if (claim) {
    return (
      <Shell
        banner={
          <Banner why={t("proof.claim")} title={claim.title} mark={claim.status}>
            <StepsAround shows="claim" />
          </Banner>
        }
      >
        <ClaimProof key={claim.id} claim={claim}>
          <ClaimPanel claim={claim} detail={detail} />
        </ClaimProof>
      </Shell>
    );
  }
  if (shows === "path" || !briefing) return <ChangeProof detail={detail} />;
  return (
    <Shell banner={<Banner why={t("briefing.title")} title={briefing.writer} />}>
      <div className="flex h-full flex-col">
        <BriefingAge briefing={briefing} />
        <div className="min-h-0 flex-1">
          <BriefingPage page={briefing.page} detail={detail} />
        </div>
      </div>
    </Shell>
  );
}

function BriefingAge({
  briefing: { page, revision, earlier },
}: {
  briefing: NonNullable<ReturnType<typeof briefingOf>>;
}) {
  const { t } = useLanguage();
  const dates = useDates();
  return (
    <p className="flex shrink-0 flex-wrap gap-x-4 gap-y-0.5 border-b bg-sunk px-4 py-1.5 text-xs text-muted-foreground">
      {revision ? <span>{revision}</span> : null}
      <span>{t("briefing.updated", { when: dates.day(page.updatedAt) })}</span>
      {earlier ? <span className="text-amber-ink">{t("briefing.earlier")}</span> : null}
    </p>
  );
}

function StepsAround({ shows }: { shows: "claim" | "evidence" }) {
  const { t } = useLanguage();
  const { format } = useCounts();
  const { place, pick } = usePlace();
  const steps = stepsAround(useReview().inOrder, place, shows);
  if (!steps || place.briefing) return null;
  const { at, total, previous, next } = steps;
  const go = (id: string | undefined) => id && pick({ proof: place.proof, [shows]: id });
  return (
    <div className="flex shrink-0 items-center text-xs text-muted-foreground tabular-nums">
      <span className="pr-1">{t("proof.step", { at: format(at), total: format(total) })}</span>
      <IconButton label={t("proof.previous")} disabled={!previous} onClick={() => go(previous)}>
        <ChevronLeftIcon />
      </IconButton>
      <IconButton label={t("proof.next")} disabled={!next} onClick={() => go(next)}>
        <ChevronRightIcon />
      </IconButton>
    </div>
  );
}

function ClaimPanel({ claim, detail }: { claim: Claim; detail: TopicDetail }) {
  const { t } = useLanguage();
  const desk = useClaims(detail);
  const answering = desk.answering(claim);
  const { reply, onReply } = answering;
  return (
    <div className="flex max-h-1/2 shrink-0 flex-col gap-3 overflow-y-auto border-b bg-raised px-4 py-3">
      <CheckProblem desk={desk} />
      <ClaimAnswer {...answering} />
      <Discussion
        comments={detail.comments.filter(
          ({ target }) => target.on === "claim" && target.claimId === claim.id,
        )}
        target={{ on: "claim", claimId: claim.id }}
        draft={`claim ${claim.id}`}
        writing={reply === "comment"}
        onWriting={(writing) => onReply(writing ? "comment" : undefined)}
        ask={stillStands(claim) && reply !== "reject" ? t("claim.comment") : undefined}
      />
    </div>
  );
}

const citedIn = ({ from, to, side }: Place): CitedLines | undefined =>
  from === undefined
    ? undefined
    : { startLine: from, endLine: to ?? from, side, note: "", tone: "celadon" };

function CitedFile({ why, title, path }: { why: string; title: string; path: string }) {
  const cited = citedIn(usePlace().place);
  return (
    <Shell banner={<Banner why={why} title={title} />}>
      <div className="flex h-full flex-col">
        <PathLine path={path} />
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <FileText path={path} cited={cited} />
        </div>
      </div>
    </Shell>
  );
}

function ChangeProof({ detail: { claims, comments } }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const [writtenOn, writeOn] = useState<string>();
  const review = useReview();
  const { query, scope, open: file, openGroup, byChange } = review;
  const { place } = usePlace();
  if (!query.data) return null;
  if (!file) {
    if (!place.path) return <Quiet title={t("changes.none")} />;
    return (
      <CitedFile
        why={t(place.ask ? "proof.answer" : "proof.file")}
        title={place.path}
        path={place.path}
      />
    );
  }
  const cited = citedIn(place);
  const surprise = query.data.related?.surprises?.find(
    ({ path, side, line }) =>
      path === file.path && line === place.from && side === (place.side ?? "after"),
  );
  const group = query.data.groups.find(({ paths }) => paths.includes(file.path));
  const claim = claims.find(({ id }) => id === group?.claimId);
  const related = byChange && openGroup?.title;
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
          {file.moved === "same" ? null : (
            <>
              <LineCounts {...file} />
              <LayoutChoice />
            </>
          )}
          <IconButton label={t("comment.onFile")} onClick={() => writeOn(file.path)}>
            <MessageIcon />
          </IconButton>
        </PathLine>
        <MovedFrom file={file} />
        <div key={file.path} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {file.moved === "same" ? (
            <FileText path={file.path} cited={cited} />
          ) : (
            <FileDiff
              scope={scope}
              path={file.path}
              cited={cited && surprise ? { ...cited, note: surprise.why, tone: "amber" } : cited}
            />
          )}
        </div>
        <ProofDiscussion
          comments={commentsOnFile(comments, file.path)}
          target={{ on: "topic", path: file.path }}
          draft={`file ${file.path}`}
          writing={writtenOn === file.path}
          onWriting={(writing) => writeOn(writing ? file.path : undefined)}
          hideStart
        />
        <ReviewBar review={review} />
      </div>
    </Shell>
  );
}

function MovedFrom({ file }: { file: ChangedFile }) {
  const { from, proof } = fileWords(useLanguage(), file);
  if (!from) return null;
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-0.5 border-b bg-sunk px-4 py-1.5 text-xs text-muted-foreground">
      <p className="min-w-0 break-all">{from}</p>
      {proof ? (
        <p className="flex items-center gap-1.5 text-celadon-ink">
          <ShieldCheckIcon aria-hidden="true" className="size-3.5 shrink-0" />
          {proof}
        </p>
      ) : null}
    </div>
  );
}
