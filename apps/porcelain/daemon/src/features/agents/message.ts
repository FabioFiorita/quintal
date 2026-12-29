import type { Claim, Comment, CommentTarget, Topic } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";

const wordFor = { approve: "Approved", reject: "Rejected", comment: "Comment" } as const;

export type Decided = Claim & { decision: NonNullable<Claim["decision"]> };

export interface Review {
  topic: Topic;
  claims: readonly Decided[];
  comments: readonly Comment[];
  message?: string;
}

const indented = (text: string, by: string) => by + text.replaceAll("\n", `\n${by}`);
const linesIn = (path: string, startLine: number, endLine: number) =>
  `${path}:${startLine}-${endLine}`;

function decisionText({ id, title, decision, citations }: Decided) {
  const cited = citations.map(({ path, startLine, endLine }) => linesIn(path, startLine, endLine));
  return [
    `- ${wordFor[decision.choice]}: ${title} (${id})`,
    ...(decision.note ? [indented(decision.note, "  ")] : []),
    ...(cited.length > 0 ? [`  At ${cited.join(", ")}`] : []),
  ].join("\n");
}

const percent = (share: number) => `${Math.round(share * 100)}%`;

function evidencePlace(
  { store }: DaemonContext,
  topicId: string,
  { evidenceId, side, point, seconds }: Extract<CommentTarget, { on: "evidence" }>,
) {
  const evidence = store.evidence.find(topicId, evidenceId);
  const media = side ? evidence?.[side] : (evidence?.after ?? evidence?.before);
  const details = [
    side,
    seconds === undefined ? undefined : `at ${seconds.toFixed(1)}s`,
    point && `${percent(point.x)} from the left and ${percent(point.y)} from the top`,
    media && `file ${media.path}`,
  ].filter((detail) => detail !== undefined);
  const named = `the ${evidence?.kind ?? "evidence"} "${evidence?.title ?? evidenceId}"`;
  return details.length > 0 ? `${named} (${details.join(", ")})` : named;
}

function placeOf(context: DaemonContext, { topicId, target }: Comment): [string, string?] {
  const { store } = context;
  switch (target.on) {
    case "topic":
      if (target.path) return [`the whole file ${target.path}`];
      return [target.commit ? `the commit ${target.commit.slice(0, 12)}` : "the whole change"];
    case "lines": {
      const lines = linesIn(target.path, target.startLine, target.endLine);
      const where =
        target.side === "before"
          ? `${lines} as it was before the change`
          : target.earlier
            ? `lines that a later edit removed near ${lines}`
            : lines;
      return [where, target.excerpt];
    }
    case "claim": {
      const claim = store.claims.find(topicId, target.claimId);
      return [`the claim "${claim?.title ?? target.claimId}"`, claim?.statement];
    }
    case "brief": {
      const brief = store.explainers.find(topicId, target.kind);
      return [`these words in the ${target.kind} "${brief?.title ?? ""}"`, target.quote];
    }
    case "evidence":
      return [evidencePlace(context, topicId, target)];
  }
}

function commentText(context: DaemonContext, { headSha }: Topic, comment: Comment) {
  const [place, quote] = placeOf(context, comment);
  const older = comment.headSha === headSha ? "" : `, written at ${comment.headSha.slice(0, 12)}`;
  const said = comment.messages.map(({ by, body }) =>
    comment.messages.length === 1 ? body : `${by === "person" ? "Reviewer" : "You"}: ${body}`,
  );
  return [
    `Comment ${comment.id} on ${place}${older}`,
    ...(quote ? [indented(quote, "  > ")] : []),
    ...said.map((words) => indented(words, "  ")),
  ].join("\n");
}

const howToAnswer = ({ command }: DaemonContext, { id }: Topic) =>
  [
    "The reviewer reads your answers in Porcelain, so answer each comment there. If it asks for a change, make the change first. If it asks a question, only answer it:",
    `  ${command} comments reply <comment> --topic ${id} --body '<your answer>'`,
    "Add --done when nothing is left to do about it.",
  ].join("\n");

export function reviewText(
  context: DaemonContext,
  { topic, claims, comments, message = "" }: Review,
) {
  return [
    `Review of "${topic.title}" at ${topic.headSha.slice(0, 12)}`,
    message.trim(),
    claims.map(decisionText).join("\n"),
    ...comments.map((comment) => commentText(context, topic, comment)),
    comments.length > 0 ? howToAnswer(context, topic) : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}
