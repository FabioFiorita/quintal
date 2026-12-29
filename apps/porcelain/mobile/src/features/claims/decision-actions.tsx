import type { Verdict } from "@porcelain/client";
import { type Claim, isOutdated, stillStands, waitsForCheck } from "@porcelain/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { Button, Even, Note, View, Words } from "../../ui/index.ts";
import { useDates } from "../counts.ts";
import { RejectSheet } from "./reject-sheet.tsx";

export function DecisionActions({
  claim,
  checking,
  deciding,
  onCheck,
  onDecide,
  onComment,
}: {
  claim: Claim;
  checking: boolean;
  deciding: boolean;
  onCheck: () => void;
  onDecide: (decision: Verdict | null) => void;
  onComment: () => void;
}) {
  const { t } = useLanguage();
  const [rejecting, setRejecting] = useState(false);
  const { decision, status } = claim;
  if (decision && stillStands(claim)) {
    return (
      <Decided
        decision={decision}
        undoing={deciding}
        onUndo={() => onDecide(null)}
        onComment={onComment}
      />
    );
  }
  const waits = waitsForCheck(claim);
  const lead = waits ? "check" : status === "proven" ? "approve" : "reject";
  const kindOf = (action: typeof lead) => (lead === action ? "primary" : "secondary");
  return (
    <View gap="regular">
      {status === "stale" ? <Reason>{t("claim.moved")}</Reason> : null}
      {isOutdated(claim) ? <Reason>{t("decision.outdated")}</Reason> : null}
      {waits ? (
        <Button
          label={t(status === "stale" ? "claim.checkAgain" : "claim.check")}
          loading={checking}
          onPress={onCheck}
        />
      ) : null}
      <Even>
        <Button
          kind={kindOf("approve")}
          size="compact"
          label={t("claim.approve")}
          loading={deciding}
          onPress={() => onDecide({ choice: "approve", note: "" })}
        />
        <Button
          kind={kindOf("reject")}
          size="compact"
          label={t("claim.reject")}
          disabled={deciding}
          onPress={() => setRejecting(true)}
        />
        <Button kind="secondary" size="compact" label={t("claim.comment")} onPress={onComment} />
      </Even>
      <RejectSheet
        open={rejecting}
        claim={claim.title}
        onClose={() => setRejecting(false)}
        onSave={(note) => {
          setRejecting(false);
          onDecide({ choice: "reject", note });
        }}
      />
    </View>
  );
}

function Reason({ children }: { children: string }) {
  return (
    <Note>
      <Words size="small">{children}</Words>
    </Note>
  );
}

function Decided({
  decision: { choice, note, sentToAgentAt },
  undoing,
  onUndo,
  onComment,
}: {
  decision: NonNullable<Claim["decision"]>;
  undoing: boolean;
  onUndo: () => void;
  onComment: () => void;
}) {
  const { t } = useLanguage();
  const dates = useDates();
  return (
    <View gap="regular">
      <View gap="tight">
        <Words size="small" face="strong">
          {t(`decision.${choice}`)}
        </Words>
        {note ? <Words size="small">{note}</Words> : null}
        <Words size="tiny" tone="quiet">
          {sentToAgentAt
            ? t("decision.sent", { when: dates.moment(sentToAgentAt) })
            : t("decision.notSent")}
        </Words>
      </View>
      <Even>
        <Button
          kind="secondary"
          size="compact"
          label={t("decision.undo")}
          loading={undoing}
          onPress={onUndo}
        />
        <Button kind="secondary" size="compact" label={t("claim.comment")} onPress={onComment} />
      </Even>
    </View>
  );
}
