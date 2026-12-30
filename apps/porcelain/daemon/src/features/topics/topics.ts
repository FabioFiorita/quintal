import { randomUUID } from "node:crypto";
import {
  stillStands,
  topicDetailOf,
  withApproval,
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

export function listedTopic(context: DaemonContext, topicId: string): ListedTopic {
  const { store } = context;
  const claims = { unchecked: 0, proven: 0, doubt: 0, stale: 0 };
  const all = store.claims.list(topicId);
  const answered = all.filter((claim) => claim.status === "doubt" && stillStands(claim));
  for (const claim of all) if (!answered.includes(claim)) claims[claim.status] += 1;
  const comments = standingComments(context, topicId);
  return {
    ...withApproval(store.topic(topicId), comments),
    claims,
    answeredDoubts: answered.length,
    news: commentNews(context, topicId, comments),
    merged: wasMerged(context, topicId),
    started: store.reviewed.list(topicId).some(({ scope }) => scope === "topic"),
  };
}

export const listedTopics = (context: DaemonContext) =>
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
        summary: "",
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
  return topicDetailOf({
    topic,
    project: store.project(topic.projectId),
    explainers: store.explainers.list(topicId),
    claims: store.claims.list(topicId),
    evidence: store.evidence.list(topicId),
    comments: store.comments.list(topicId),
    merged: wasMerged(context, topicId),
  });
}
