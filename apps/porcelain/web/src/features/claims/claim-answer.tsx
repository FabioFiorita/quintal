import type { Verdict as Decision } from "@porcelain/client";
import { type Claim, isOutdated, stillStands, waitsForCheck } from "@porcelain/contracts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Key } from "@/ui/key-hint.tsx";
import { Notice } from "@/ui/notice.tsx";
import { DecisionRow } from "./decision-row.tsx";
import { ReplyBox } from "./reply-box.tsx";
import { statusColors } from "./status-words.ts";

export type Reply = Exclude<Decision["choice"], "approve">;

export interface Answering {
  readonly claim: Claim;
  readonly isOff: boolean;
  readonly checking: boolean;
  readonly deciding: boolean;
  readonly reply: Reply | undefined;
  readonly onCheck: () => void;
  readonly onReply: (choice: Reply | undefined) => void;
  readonly onDecide: (decision: Decision | null) => void;
}

export function ClaimAnswer({
  claim,
  isOff,
  checking,
  deciding,
  reply,
  onCheck,
  onReply,
  onDecide,
}: Answering) {
  const { t } = useLanguage();
  const { decision } = claim;
  const stands = stillStands(claim);
  const rejecting = reply === "reject";
  return (
    <>
      <Statement claim={claim} isOff={isOff} checking={checking} onCheck={onCheck} />
      {isOutdated(claim) ? <Notice>{t("decision.outdated")}</Notice> : null}
      {decision && stands && !rejecting ? (
        <DecisionRow
          decision={decision}
          undoing={deciding}
          onUndo={isOff ? undefined : () => onDecide(null)}
        />
      ) : null}
      {rejecting ? (
        <ReplyBox
          saving={deciding}
          onSave={(note) => onDecide({ choice: "reject", note })}
          onClose={() => onReply(undefined)}
        />
      ) : null}
      {stands || rejecting ? null : isOff ? (
        <CommentButton onReply={onReply} />
      ) : (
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
  isOff,
  checking,
  onCheck,
}: {
  claim: Claim;
  isOff: boolean;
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
            isOff ? null : (
              <Button compact variant="default" loading={checking} onClick={onCheck}>
                {t("claim.checkAgain")}
              </Button>
            )
          }
        >
          {t("claim.moved")}
        </Notice>
      ) : null}
    </>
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
      <CommentButton onReply={onReply} />
    </div>
  );
}

function CommentButton({ onReply }: { onReply: (choice: Reply) => void }) {
  const { t } = useLanguage();
  return (
    <Button onClick={() => onReply("comment")} className="self-start">
      {t("claim.comment")}
    </Button>
  );
}
