import {
  useBeingChecked,
  useDecide,
  useIsComputerOff,
  useRecheck,
  type Verdict,
} from "@porcelain/client";
import { type Claim, lineRange, nameOf, type TopicDetail } from "@porcelain/contracts";
import { View } from "react-native";
import { Bar, Capped, Choice, type CitedLines, Strip, useLanguage } from "../../ui/index.ts";
import { OrLinesBar } from "../comments/chosen-lines.tsx";
import { CommentRows } from "../comments/comment-rows.tsx";
import { useProofComments } from "../comments/open-comment.ts";
import { Statement } from "../claims/statement.tsx";
import { DecisionActions } from "../claims/decision-actions.tsx";
import { Failure, NothingHere } from "../loaded.tsx";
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
}: {
  claim: Claim;
  detail: TopicDetail;
  cite: number;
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
        <Strip>
          <View className="flex-1">
            <Choice
              scroll
              label={t("claim.citations")}
              value={String(at)}
              options={citations.map((cited, index) => ({
                value: String(index + 1),
                label: `${nameOf(cited.path)}:${lineRange(cited)}`,
              }))}
              onChange={(cite) => choose({ ...target, claim: claim.id, cite: Number(cite) })}
            />
          </View>
        </Strip>
      ) : null}
      <View className="flex-1">
        {citation ? (
          <CitedCode
            topicId={claim.topicId}
            citation={citation}
            note={citation.note}
            tone={tones[claim.status]}
          />
        ) : (
          <NothingHere title={t("proof.noCitations.title")} hint={t("proof.noCitations.body")} />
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
  const isOff = useIsComputerOff(topic.id);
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
      {problem ? <Failure error={problem} /> : null}
      <DecisionActions
        claim={claim}
        isOff={isOff}
        checking={checking.has(claim.id)}
        deciding={decide.isPending}
        onCheck={() => recheck.mutate([claim.id])}
        onDecide={settle}
        onComment={() => write({ on: "claim", claimId: claim.id })}
      />
    </Bar>
  );
}
