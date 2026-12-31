import {
  type Claim,
  type Comment,
  type CommentTarget,
  isApproval,
  type Topic,
  waitsForOpinion,
} from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";

const wordFor = { approve: "Approved", reject: "Rejected", comment: "Comment" } as const;

export type Decided = Claim & { decision: NonNullable<Claim["decision"]> };

export interface Review {
  topic: Topic;
  claims: readonly Decided[];
  comments: readonly Comment[];
}

export const shortSha = (sha: string) => sha.slice(0, 12);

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

type CommentedGroup = NonNullable<Extract<CommentTarget, { on: "topic" }>["group"]>;

const percent = (share: number) => `${Math.round(share * 100)}%`;

function evidencePlace(
  { store }: DaemonContext,
  topicId: string,
  { evidenceId, side, point, seconds }: Extract<CommentTarget, { on: "evidence" }>,
) {
  const evidence = store.evidence.find(topicId, evidenceId);
  const details = [
    side,
    seconds === undefined ? undefined : `at ${seconds.toFixed(1)}s`,
    point && `${percent(point.x)} from the left and ${percent(point.y)} from the top`,
  ].filter((detail) => detail !== undefined);
  const named = `the ${evidence?.kind ?? "evidence"} "${evidence?.title ?? evidenceId}"`;
  return details.length > 0 ? `${named} (${details.join(", ")})` : named;
}

function groupPlace({ title, summary, files }: CommentedGroup): [string, string] {
  return [
    title ? `the group "${title}"` : "the changed files that no group has",
    [summary, `Files: ${files.join(", ")}`].filter(Boolean).join("\n"),
  ];
}

function placeOf(context: DaemonContext, { topicId, target }: Comment): [string, string?] {
  const { store } = context;
  switch (target.on) {
    case "topic":
      if (target.group) return groupPlace(target.group);
      if (target.path) return [`the whole file ${target.path}`];
      return [target.commit ? `the commit ${shortSha(target.commit)}` : "the whole change"];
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
  const older = comment.headSha === headSha ? "" : `, written at ${shortSha(comment.headSha)}`;
  const said = comment.messages.map(({ by, body }, index) => {
    if (comment.messages.length === 1) return body;
    const writer = by === "agent" ? "You" : comment.alert && index === 0 ? "Alert" : "Reviewer";
    return `${writer}: ${body}`;
  });
  return [
    `Comment ${comment.id} on ${place}${older}`,
    ...(quote ? [indented(quote, "  > ")] : []),
    ...said.map((words) => indented(words, "  ")),
    ...(comment.alert ? [indented(`How it knows: ${comment.alert.why}`, "  ")] : []),
  ].join("\n");
}

const replyCommand = ({ command }: DaemonContext, { id }: Topic, comment: string) =>
  `  ${command} comments reply ${comment} --topic ${id} --body '<your answer>'`;

const howToAnswer = (context: DaemonContext, topic: Topic) =>
  [
    "The reviewer reads your answers in Porcelain, so answer each comment there. If it asks for a change, make the change first. If it asks a question, only answer it:",
    replyCommand(context, topic, "<comment>"),
    "Add --done when nothing is left to do about it.",
  ].join("\n");

const howToGiveOpinion = (context: DaemonContext, topic: Topic) =>
  [
    "Another agent read this change and raised the alerts below. The reviewer reads each one in Porcelain with your opinion under it, and then decides. Look at the code, and answer each there in one to three plain sentences: whether it's right, what it means for the people who use the product, and what you would do. Change no code for an alert until the reviewer asks for it:",
    replyCommand(context, topic, "<comment>"),
  ].join("\n");

const isOnlyApproval = (comment: Comment): comment is Comment & { approves: string } =>
  isApproval(comment) && comment.messages.length === 1;

function approvalText(
  context: DaemonContext,
  topic: Topic,
  { id, approves }: Comment & { approves: string },
  asksMore: boolean,
) {
  const covers = asksMore
    ? "First do what the decisions and comments below ask. The approval covers that, and no other new work after that commit."
    : "The approval doesn't cover new work after that commit.";
  return [
    `The reviewer approved this change at ${shortSha(approves)}. Finish it the way this project does. ${covers}`,
    'The reviewer reads your answer in Porcelain. Say there what you did or what it waits for, such as "Merged" or "Waiting for checks", and again when that changes:',
    replyCommand(context, topic, id),
  ].join("\n");
}

export function reviewText(context: DaemonContext, { topic, claims, comments }: Review) {
  const approval = comments.find(isOnlyApproval);
  const alerts = comments.filter(waitsForOpinion);
  const others = comments.filter(
    (comment) => !isOnlyApproval(comment) && !waitsForOpinion(comment),
  );
  const asksMore =
    others.length > 0 || claims.some(({ decision }) => decision.choice !== "approve");
  return [
    `Review of "${topic.title}" at ${shortSha(topic.headSha)}`,
    approval ? approvalText(context, topic, approval, asksMore) : "",
    claims.map(decisionText).join("\n"),
    ...others.map((comment) => commentText(context, topic, comment)),
    others.length > 0 ? howToAnswer(context, topic) : "",
    alerts.length > 0 ? howToGiveOpinion(context, topic) : "",
    ...alerts.map((comment) => commentText(context, topic, comment)),
  ]
    .filter(Boolean)
    .join("\n\n");
}
