import { randomUUID } from "node:crypto";
import {
  explainerSummarySchema,
  type ListedTopic,
  type SaveTopic,
  type Topic,
  type TopicDetail,
} from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { findWorkspace, resolveRef, standingOf } from "../../git/workspace.ts";
import { lastKnownHead } from "./head.ts";

export function listedTopics({ store }: DaemonContext): ListedTopic[] {
  return store.topics().map((topic) => {
    const claims = { unchecked: 0, proven: 0, doubt: 0, stale: 0 };
    for (const { status } of store.claims.list(topic.id)) claims[status] += 1;
    return { ...topic, claims };
  });
}

export async function saveTopic(
  { store, heads, now }: DaemonContext,
  { projectId, slug, worktreePath, branch, ...changes }: SaveTopic,
): Promise<Topic> {
  const project = store.project(projectId);
  const known = store.topicWithSlug(projectId, slug);
  if (!known && changes.title === undefined) {
    throw new DaemonError("invalid_input", "A new topic needs a title.");
  }
  const place =
    known && worktreePath === undefined && branch === undefined
      ? { worktreePath: known.worktreePath, branch: known.branch }
      : await findWorkspace(project, { worktreePath, branch });
  const standing = await standingOf(project, place, known?.headSha);
  const baseRef = changes.baseRef ?? known?.baseRef ?? project.defaultBranch;
  await resolveRef(place.worktreePath ?? project.repoPath, baseRef);

  const saved = { ...changes, ...place, ...standing, baseRef };
  const current = store.topicWithSlug(projectId, slug);
  const at = now();
  const topic = current
    ? store.changeTopic(current.id, () => saved)
    : store.addTopic({
        title: slug,
        summary: "",
        prNumber: null,
        prUrl: null,
        prTitle: null,
        status: "open",
        agentTarget: { kind: "copy" },
        ...saved,
        id: randomUUID(),
        projectId,
        slug,
        version: 1,
        createdAt: at,
        updatedAt: at,
      });
  await heads.follow(topic.id, topic.status === "closed" ? null : topic.worktreePath);
  return topic;
}

export async function topicDetail(context: DaemonContext, topicId: string): Promise<TopicDetail> {
  const { store } = context;
  const topic = await lastKnownHead(context, topicId);
  return {
    topic,
    project: store.project(topic.projectId),
    explainers: store.explainers
      .list(topicId)
      .map((explainer) => explainerSummarySchema.parse(explainer)),
    claims: store.claims.list(topicId),
    evidence: store.evidence.list(topicId),
  };
}
