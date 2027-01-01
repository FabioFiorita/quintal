import { randomUUID } from "node:crypto";
import {
  explainerSummarySchema,
  isApproved,
  isUndecidedAlert,
  type Comment,
  type ListedTopic,
  type SaveTopic,
  type Topic,
  type TopicDetail,
} from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { findWorkspace, resolveRef, standingOf } from "../../git/workspace.ts";
import { commentNews, standingComments } from "../comments/comments.ts";
import { wasMerged } from "./archive.ts";
import { backToList, lastKnownHead } from "../heads/head.ts";
import { forgetOtherAnswer } from "./pull-request.ts";
import { knownRange, reopened } from "../heads/range.ts";

type Kept = Pick<DaemonContext, "store">;

const withApproval = (topic: Topic, comments: readonly Comment[]): Topic =>
  topic.status === "open" && isApproved(comments, topic.headSha)
    ? { ...topic, status: "approved" }
    : topic;

function listedTopic(context: Kept, topicId: string): ListedTopic {
  const { store } = context;
  const comments = standingComments(context, topicId);
  return {
    ...withApproval(store.topic(topicId), comments),
    alerts: comments.filter(isUndecidedAlert).length,
    news: commentNews(context, topicId, comments),
    merged: wasMerged(context, topicId),
    started: store.reviewed.list(topicId).some(({ scope }) => scope === "topic"),
  };
}

export const listedTopics = (context: Kept) =>
  context.store.topics().map(({ id }) => listedTopic(context, id));

export async function saveTopic(
  context: DaemonContext,
  { projectId, slug, worktreePath, branch, ...given }: SaveTopic,
): Promise<Topic> {
  const { store, heads, now } = context;
  const project = store.project(projectId);
  const known = store.topicWithSlug(projectId, slug);
  const changes = forgetOtherAnswer(given, known);
  if (!known && changes.title === undefined) {
    throw new DaemonError("invalid_input", "A new topic needs a title.");
  }
  const isElsewhere = worktreePath !== undefined || branch !== undefined;
  const place =
    known && !isElsewhere
      ? { worktreePath: known.worktreePath, branch: known.branch }
      : await findWorkspace(project, { worktreePath, branch });
  const standing = await standingOf(project, place, known?.headSha);
  const baseRef = changes.baseRef ?? known?.baseRef ?? project.defaultBranch;
  const range = known && knownRange(context, known.id);
  const lastBase = baseRef === known?.baseRef ? range?.baseSha : undefined;
  const baseSha = await resolveRef(project.repoPath, baseRef, lastBase);
  const stays =
    known !== undefined &&
    range?.merged === true &&
    !(isElsewhere && (await reopened(context, project, known, baseSha, standing.headSha)));

  const saved = { ...changes, ...place, ...standing, baseRef };
  const current = store.topicWithSlug(projectId, slug);
  const at = now();
  const topic = current
    ? store.changeTopic(current.id, ({ headSha }) => {
        if (stays) return { ...changes, baseRef };
        return headSha === standing.headSha ? saved : { ...saved, ...backToList };
      })
    : store.addTopic({
        title: slug,
        story: null,
        asked: "",
        after: null,
        draft: false,
        prNumber: null,
        prUrl: null,
        prTitle: null,
        prState: null,
        labels: [],
        status: "open",
        agentTarget: { kind: "copy" },
        ...backToList,
        ...saved,
        id: randomUUID(),
        projectId,
        slug,
        version: 1,
        createdAt: at,
        updatedAt: at,
      });
  const read = await lastKnownHead(context, topic.id);
  await heads.follow(topic.id, topic.status === "closed" ? null : read.worktreePath);
  return read;
}

export async function topicDetail(context: DaemonContext, topicId: string): Promise<TopicDetail> {
  const { store } = context;
  const topic = await lastKnownHead(context, topicId);
  const comments = standingComments(context, topicId);
  return {
    topic: withApproval(topic, comments),
    project: store.project(topic.projectId),
    explainers: store.explainers
      .list(topicId)
      .map((explainer) => explainerSummarySchema.parse(explainer)),
    claims: store.claims.list(topicId),
    evidence: store.evidence.list(topicId),
    comments,
    merged: wasMerged(context, topicId),
  };
}
