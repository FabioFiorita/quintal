import { useBeingChecked, useDecide, useRecheck, type Verdict } from "@porcelain/client";
import { type Claim, lineRange, nameOf, type TopicDetail } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Bar, Capped, Chip, ChipRow, Note, Quiet, View, type CitedLines } from "../../ui/index.ts";
import { OrLinesBar } from "../comments/chosen-lines.tsx";
import { CommentRows } from "../comments/comment-rows.tsx";
import { useProofComments } from "../comments/open-comment.ts";
import { Statement } from "../claims/statement.tsx";
import { DecisionActions } from "../claims/decision-actions.tsx";
import { Failure } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";
import { Banner } from "./banner.tsx";
import { CitedCode } from "./cited-code.tsx";
import { StepsAround } from "./steps-around.tsx";

const tones: Record<Claim["status"], CitedLines["tone"]> = {
  proven: "celadon",
  doubt: "amber",
  stale: "amber",
  unchecked: "ink",
};

export function ClaimProof({
  claim,
  detail,
  cite,
  beside,
}: {
  claim: Claim;
  detail: TopicDetail;
  cite: number;
  beside: boolean;
}) {
  const { t } = useLanguage();
  const { target, choose } = usePlace();
  const { read } = useProofComments();
  const { citations } = claim;
  const comments = detail.comments.filter(
    ({ target: about }) => about.on === "claim" && about.claimId === claim.id,
  );
  const at = Math.min(cite, citations.length);
  const citation = citations[at - 1];
  return (
    <>
      <Banner why={t("proof.claim")} title={claim.title} mark={claim.status}>
        <StepsAround shows="claim" />
      </Banner>
      <Capped>
        <Statement claim={claim} />
        <CommentRows topicId={claim.topicId} comments={comments} onOpen={read} />
      </Capped>
      {citations.length > 1 ? (
        <ChipRow label={t("claim.citations")}>
          {citations.map((cited, index) => (
            <Chip
              key={index}
              mono
              label={`${nameOf(cited.path)}:${lineRange(cited)}`}
              hint={cited.path}
              selected={index + 1 === at}
              onPress={() => choose({ ...target, claim: claim.id, cite: index + 1 })}
            />
          ))}
        </ChipRow>
      ) : null}
      <View fill>
        {citation ? (
          <CitedCode
            topicId={claim.topicId}
            citation={citation}
            note={citation.note}
            tone={tones[claim.status]}
            room={beside}
          />
        ) : (
          <Quiet title={t("proof.noCitations.title")} body={t("proof.noCitations.body")} />
        )}
      </View>
      <OrLinesBar>
        <DecideBar claim={claim} detail={detail} />
      </OrLinesBar>
    </>
  );
}

function DecideBar({ claim, detail: { topic } }: { claim: Claim; detail: TopicDetail }) {
  const { back, beside } = usePlace();
  const { write } = useProofComments();
  const checking = useBeingChecked(topic.id);
  const recheck = useRecheck(topic.id);
  const decide = useDecide(topic.id, topic.headSha);
  const problem = decide.error ?? recheck.error;
  const settle = (decision: Verdict | null) =>
    decide.mutate(
      { claimId: claim.id, decision },
      {
        onSuccess: () => {
          if (decision && !beside) back();
        },
      },
    );
  return (
    <Bar>
      {problem ? (
        <Note>
          <Failure error={problem} />
        </Note>
      ) : null}
      <DecisionActions
        claim={claim}
        checking={checking.has(claim.id)}
        deciding={decide.isPending}
        onCheck={() => recheck.mutate([claim.id])}
        onDecide={settle}
        onComment={() => write({ on: "claim", claimId: claim.id })}
      />
    </Bar>
  );
}
