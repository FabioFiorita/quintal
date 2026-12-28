import type { Verdict } from "@porcelain/client";
import { type Claim, isOutdated, stillStands, waitsForCheck } from "@porcelain/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { Button, Even, Note, View, Words } from "../../ui/index.ts";
import { useDates } from "../counts.ts";
import { ReplySheet, type Reply } from "./reply-sheet.tsx";

export function DecisionActions({
  claim,
  checking,
  deciding,
  onCheck,
  onDecide,
  inBar = false,
}: {
  claim: Claim;
  checking: boolean;
  deciding: boolean;
  onCheck: () => void;
  onDecide: (decision: Verdict | null) => void;
  inBar?: boolean;
}) {
  const { t } = useLanguage();
  const [reply, setReply] = useState<Reply>();
  const { decision, status } = claim;
  if (decision && stillStands(claim)) {
    const decided = (
      <Decided decision={decision} undoing={deciding} onUndo={() => onDecide(null)} />
    );
    return inBar ? (
      decided
    ) : (
      <View ground="sunk" pad="all">
        {decided}
      </View>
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
          onPress={() => setReply("reject")}
        />
        <Button
          kind="secondary"
          size="compact"
          label={t("claim.comment")}
          disabled={deciding}
          onPress={() => setReply("comment")}
        />
      </Even>
      <ReplySheet
        choice={reply}
        claim={claim.title}
        onClose={() => setReply(undefined)}
        onSave={(choice, note) => {
          setReply(undefined);
          onDecide({ choice, note });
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
}: {
  decision: NonNullable<Claim["decision"]>;
  undoing: boolean;
  onUndo: () => void;
}) {
  const { t } = useLanguage();
  const dates = useDates();
  return (
    <View layout="row" gap="regular">
      <View fill gap="tight">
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
      <Button
        kind="secondary"
        size="compact"
        label={t("decision.undo")}
        loading={undoing}
        onPress={onUndo}
      />
    </View>
  );
}
