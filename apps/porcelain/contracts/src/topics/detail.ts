import type { Claim } from "../claims/schemas.ts";
import { hasArrived, isApproval, isApproved } from "../comments/approval.pure.ts";
import type { Comment } from "../comments/schemas.ts";
import type { Evidence } from "../evidence/schemas.ts";
import type { Project } from "../projects/schemas.ts";
import { explainerSummarySchema, type Explainer, type Topic, type TopicDetail } from "./schemas.ts";

export const commentsThatCount = (comments: readonly Comment[], headSha: string) =>
  comments.filter(
    (comment) => !isApproval(comment) || comment.approves === headSha || hasArrived(comment),
  );

export const withApproval = (topic: Topic, comments: readonly Comment[]): Topic =>
  topic.status === "open" && isApproved(comments, topic.headSha)
    ? { ...topic, status: "approved" }
    : topic;

export function topicDetailOf({
  topic,
  comments,
  explainers,
  ...known
}: {
  topic: Topic;
  project: Project;
  explainers: readonly Explainer[];
  claims: Claim[];
  evidence: Evidence[];
  comments: readonly Comment[];
  merged: boolean;
}): TopicDetail {
  const counted = commentsThatCount(comments, topic.headSha);
  return {
    ...known,
    topic: withApproval(topic, counted),
    explainers: explainers.map((explainer) => explainerSummarySchema.parse(explainer)),
    comments: counted,
  };
}
