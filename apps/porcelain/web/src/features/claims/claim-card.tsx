import { statusWords, type Verdict as Decision } from "@porcelain/client";
import {
  type Claim,
  isOutdated,
  lineRange,
  nameOf,
  stillStands,
  waitsForCheck,
} from "@porcelain/contracts";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Chip } from "@/ui/chip.tsx";
import { RefreshCwIcon } from "@/ui/icons.ts";
import { Key } from "@/ui/key-hint.tsx";
import { Notice } from "@/ui/notice.tsx";
import { reveal } from "@/ui/reveal.ts";
import { StatusMark } from "@/ui/status-mark.tsx";
import { DecisionRow } from "./decision-row.tsx";
import { ReplyBox } from "./reply-box.tsx";
import { statusColors } from "./status-words.ts";

export type Reply = Exclude<Decision["choice"], "approve">;

export function ClaimCard({
  claim,
  open,
  checking,
  deciding,
  reply,
  onOpen,
  onCheck,
  onReply,
  onDecide,
}: {
  claim: Claim;
  open: boolean;
  checking: boolean;
  deciding: boolean;
  reply: Reply | undefined;
  onOpen: () => void;
  onCheck: () => void;
  onReply: (choice: Reply | undefined) => void;
  onDecide: (decision: Decision | null) => void;
}) {
  const { t } = useLanguage();
  const { title, status, decision } = claim;
  const stands = stillStands(claim);
  return (
    <li
      ref={open ? reveal : undefined}
      data-claim={claim.id}
      className={open ? "scroll-my-2 rounded-lg bg-pick/60 ring-1 ring-edge" : "scroll-my-2"}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={onOpen}
        className="flex w-full items-start gap-2.5 rounded-lg px-3 py-1.5 text-left transition-colors hover:bg-hover"
      >
        <StatusMark mark={status} className="mt-0.5" />
        <span className={`flex-1 text-pretty ${open ? "font-semibold" : "font-medium"}`}>
          {title}
        </span>
        <Verdict claim={claim} checking={checking} />
      </button>
      {open ? (
        <div className="flex flex-col gap-3 pt-0.5 pr-3 pb-3 pl-9.5">
          <ClaimBody claim={claim} checking={checking} onCheck={onCheck} />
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
        </div>
      ) : null}
    </li>
  );
}

function Verdict({ claim, checking }: { claim: Claim; checking: boolean }) {
  const { t } = useLanguage();
  const { status, decision } = claim;
  if (checking) {
    return (
      <span className="flex shrink-0 items-center gap-1.5 pt-0.5 text-xs text-muted-foreground">
        <RefreshCwIcon aria-hidden="true" className="size-3.5 animate-spin" />
        {t("claim.checking")}
      </span>
    );
  }
  return (
    <span className="flex shrink-0 flex-col items-end pt-0.5 text-xs">
      <span className={`font-medium ${statusColors[status]}`}>{t(statusWords[status])}</span>
      {decision ? (
        <span className="text-xs text-muted-foreground">
          {t(isOutdated(claim) ? "decision.again" : `decision.${decision.choice}`)}
        </span>
      ) : null}
    </span>
  );
}

function ClaimBody({
  claim,
  checking,
  onCheck,
}: {
  claim: Claim;
  checking: boolean;
  onCheck: () => void;
}) {
  const { t } = useLanguage();
  const { statement, verdictNote, status, citations } = claim;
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
      {citations.length > 0 ? (
        <Citations claim={claim} />
      ) : (
        <Notice>{t("claim.noCitations")}</Notice>
      )}
    </>
  );
}

function Citations({ claim: { id, citations } }: { claim: Claim }) {
  const { t } = useLanguage();
  const { place, show } = usePlace();
  const current = place.path || place.evidence ? undefined : (place.cite ?? 1);
  return (
    <ul aria-label={t("claim.citations")} className="flex flex-wrap gap-1.5">
      {citations.map((citation, index) => (
        <li key={index}>
          <Chip
            selected={current === index + 1}
            title={citation.path}
            onClick={() => show({ scope: place.scope, claim: id, cite: index + 1 })}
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
