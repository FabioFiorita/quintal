import type { Verdict } from "@porcelain/client";
import { type Claim, isOutdated, stillStands, waitsForCheck } from "@porcelain/contracts";
import { useState } from "react";
import { View } from "react-native";
import { Button, Even, Notice, Text, useLanguage } from "../../ui/index.ts";
import { useDates } from "../counts.ts";
import { RejectSheet } from "./reject-sheet.tsx";

export function DecisionActions({
  claim,
  isOff,
  checking,
  deciding,
  onCheck,
  onDecide,
  onComment,
}: {
  claim: Claim;
  isOff: boolean;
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
        onUndo={isOff ? undefined : () => onDecide(null)}
        onComment={onComment}
      />
    );
  }
  if (isOff) return <Button kind="secondary" label={t("claim.comment")} onPress={onComment} />;
  const waits = waitsForCheck(claim);
  const lead = waits ? "check" : status === "proven" ? "approve" : "reject";
  const kindOf = (action: typeof lead) => (lead === action ? "primary" : "secondary");
  return (
    <View className="gap-3">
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
    <Notice>
      <Text>{children}</Text>
    </Notice>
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
  onUndo: (() => void) | undefined;
  onComment: () => void;
}) {
  const { t } = useLanguage();
  const dates = useDates();
  return (
    <View className="gap-3">
      <View className="gap-1">
        <Text variant="label">{t(`decision.${choice}`)}</Text>
        {note ? <Text>{note}</Text> : null}
        <Text variant="quiet">
          {sentToAgentAt
            ? t("decision.sent", { when: dates.moment(sentToAgentAt) })
            : t("decision.notSent")}
        </Text>
      </View>
      <Even>
        {onUndo ? (
          <Button
            kind="secondary"
            size="compact"
            label={t("decision.undo")}
            loading={undoing}
            onPress={onUndo}
          />
        ) : null}
        <Button kind="secondary" size="compact" label={t("claim.comment")} onPress={onComment} />
      </Even>
    </View>
  );
}
