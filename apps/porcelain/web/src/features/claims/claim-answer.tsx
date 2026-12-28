import type { Verdict as Decision } from "@porcelain/client";
import {
  type Claim,
  isOutdated,
  lineRange,
  nameOf,
  stillStands,
  waitsForCheck,
} from "@porcelain/contracts";
import type { ReactNode } from "react";
import { shownIn, usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Chip } from "@/ui/chip.tsx";
import { Key } from "@/ui/key-hint.tsx";
import { Notice } from "@/ui/notice.tsx";
import { DecisionRow } from "./decision-row.tsx";
import { ReplyBox } from "./reply-box.tsx";
import { statusColors } from "./status-words.ts";

export type Reply = Exclude<Decision["choice"], "approve">;

export interface Answering {
  readonly claim: Claim;
  readonly checking: boolean;
  readonly deciding: boolean;
  readonly reply: Reply | undefined;
  readonly onCheck: () => void;
  readonly onReply: (choice: Reply | undefined) => void;
  readonly onDecide: (decision: Decision | null) => void;
}

export function ClaimAnswer({
  claim,
  checking,
  deciding,
  reply,
  onCheck,
  onReply,
  onDecide,
  children,
}: Answering & { children?: ReactNode }) {
  const { t } = useLanguage();
  const { decision } = claim;
  const stands = stillStands(claim);
  return (
    <>
      <Statement claim={claim} checking={checking} onCheck={onCheck} />
      {children}
      {isOutdated(claim) ? <Notice>{t("decision.outdated")}</Notice> : null}
      {decision && stands && !reply ? (
        <DecisionRow decision={decision} undoing={deciding} onUndo={() => onDecide(null)} />
      ) : null}
      {reply ? (
        <ReplyBox
          key={reply}
          choice={reply}
          saving={deciding}
          onSave={(note) => onDecide({ choice: reply, note })}
          onClose={() => onReply(undefined)}
        />
      ) : null}
      {stands || reply ? null : (
        <Actions
          claim={claim}
          checking={checking}
          deciding={deciding}
          onCheck={onCheck}
          onReply={onReply}
          onApprove={() => onDecide({ choice: "approve", note: "" })}
        />
      )}
    </>
  );
}

function Statement({
  claim,
  checking,
  onCheck,
}: {
  claim: Claim;
  checking: boolean;
  onCheck: () => void;
}) {
  const { t } = useLanguage();
  const { statement, verdictNote, status } = claim;
  return (
    <>
      <p>{statement}</p>
      {verdictNote ? (
        <p className="text-muted-foreground">
          <span className={`font-medium ${statusColors[status]}`}>{t("claim.verdict")}</span>{" "}
          {verdictNote}
        </p>
      ) : null}
      {status === "stale" ? (
        <Notice
          action={
            <Button compact variant="default" loading={checking} onClick={onCheck}>
              {t("claim.checkAgain")}
            </Button>
          }
        >
          {t("claim.moved")}
        </Notice>
      ) : null}
    </>
  );
}

export function Citations({ claim: { id, citations } }: { claim: Claim }) {
  const { t } = useLanguage();
  const { place, show } = usePlace();
  const current = shownIn(place) === "claim" ? (place.cite ?? 1) : undefined;
  if (citations.length === 0) return <Notice>{t("claim.noCitations")}</Notice>;
  return (
    <ul aria-label={t("claim.citations")} className="flex flex-wrap gap-1.5">
      {citations.map((citation, index) => (
        <li key={index}>
          <Chip
            selected={current === index + 1}
            title={citation.path}
            onClick={() => show({ claim: id, cite: index + 1 })}
            className="font-mono"
          >
            {nameOf(citation.path)}:{lineRange(citation)}
          </Chip>
        </li>
      ))}
    </ul>
  );
}

function Actions({
  claim,
  checking,
  deciding,
  onCheck,
  onReply,
  onApprove,
}: {
  claim: Claim;
  checking: boolean;
  deciding: boolean;
  onCheck: () => void;
  onReply: (choice: Reply) => void;
  onApprove: () => void;
}) {
  const { t } = useLanguage();
  const { status } = claim;
  const lead = waitsForCheck(claim) ? "check" : status === "proven" ? "approve" : "reject";
  const look = (action: typeof lead) =>
    lead === action && status !== "stale" ? "default" : "outline";
  return (
    <div className="flex flex-wrap gap-2">
      {status === "stale" ? null : (
        <Button
          variant={lead === "check" ? "default" : "ghost"}
          loading={checking}
          onClick={onCheck}
          className={lead === "check" ? "" : "order-last ml-auto text-muted-foreground"}
        >
          {t(lead === "check" ? "claim.check" : "claim.checkAgain")}
          <Key>V</Key>
        </Button>
      )}
      <Button variant={look("approve")} loading={deciding} onClick={onApprove}>
        {t("claim.approve")}
        <Key>A</Key>
      </Button>
      <Button variant={look("reject")} onClick={() => onReply("reject")}>
        {t("claim.reject")}
        <Key>X</Key>
      </Button>
      <Button onClick={() => onReply("comment")}>{t("claim.comment")}</Button>
    </div>
  );
}
