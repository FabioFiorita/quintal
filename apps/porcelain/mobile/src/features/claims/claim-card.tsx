import { reasonFor, statusWords, type Verdict } from "@porcelain/client";
import { type Claim, isOutdated, lineRange, nameOf } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Card, Chip, Glyph, StatusMark, View, Words } from "../../ui/index.ts";
import { usePlace } from "../topic/place.ts";
import { DecisionActions } from "./decision-actions.tsx";
import { statusTones } from "./status-tones.ts";

export function ClaimCard({
  claim,
  open,
  checking,
  deciding,
  onOpen,
  onCheck,
  onDecide,
}: {
  claim: Claim;
  open: boolean;
  checking: boolean;
  deciding: boolean;
  onOpen: () => void;
  onCheck: () => void;
  onDecide: (decision: Verdict | null) => void;
}) {
  const { t } = useLanguage();
  const { title, status, decision } = claim;
  const word = t(checking ? "claim.checking" : statusWords[status]);
  const reason = open ? undefined : reasonFor(t, claim);
  const head = (
    <View layout="top" gap="regular">
      <StatusMark mark={status} size={20} />
      <View fill gap="tight">
        <Words face="strong">{title}</Words>
        <View layout="row" gap="regular">
          <Words size="small" face="strong" tone={checking ? "quiet" : statusTones[status]}>
            {word}
          </Words>
          {decision ? (
            <Words size="small" tone="quiet">
              {t(isOutdated(claim) ? "decision.again" : `decision.${decision.choice}`)}
            </Words>
          ) : null}
        </View>
        {reason ? (
          <Words size="small" tone="quiet" lines={2}>
            {reason}
          </Words>
        ) : null}
      </View>
      <Glyph name={open ? "down" : "next"} size={18} tone="quiet" />
    </View>
  );
  if (!open) {
    return (
      <Card
        look="plain"
        label={[title, word, reason].filter(Boolean).join(", ")}
        open={false}
        onPress={onOpen}
      >
        {head}
      </Card>
    );
  }
  return (
    <Card look="chosen">
      <View gap="regular">
        <Card look="bare" label={`${title}, ${word}`} open onPress={onOpen}>
          {head}
        </Card>
        <Statement claim={claim} />
        <Citations claim={claim} />
        <DecisionActions
          claim={claim}
          checking={checking}
          deciding={deciding}
          onCheck={onCheck}
          onDecide={onDecide}
        />
      </View>
    </Card>
  );
}

export function Statement({ claim }: { claim: Claim }) {
  const { t } = useLanguage();
  const { statement, verdictNote, status } = claim;
  return (
    <>
      <Words>{statement}</Words>
      {verdictNote ? (
        <View ground={status === "doubt" ? "amber" : "sunk"} pad="all">
          <Words size="small">
            <Words size="small" face="strong" tone={statusTones[status]}>
              {t("claim.verdict")}
            </Words>{" "}
            {verdictNote}
          </Words>
        </View>
      ) : null}
    </>
  );
}

function Citations({ claim: { id, citations } }: { claim: Claim }) {
  const { t } = useLanguage();
  const { target, prove, beside } = usePlace();
  const current = beside ? (target.cite ?? 1) : undefined;
  if (citations.length === 0) {
    return (
      <Words size="small" tone="quiet">
        {t("claim.noCitations")}
      </Words>
    );
  }
  return (
    <View gap="small">
      <Words size="small" tone="quiet" face="strong">
        {t("claim.citations")}
      </Words>
      <View layout="wrap" gap="small">
        {citations.map((citation, index) => (
          <Chip
            key={index}
            mono
            label={`${nameOf(citation.path)}:${lineRange(citation)}`}
            hint={citation.path}
            selected={current === index + 1}
            onPress={() => prove({ claim: id, cite: index + 1 })}
          />
        ))}
      </View>
    </View>
  );
}
