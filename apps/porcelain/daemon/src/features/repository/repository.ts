import type { Changes, ChangeScope, FileChange, ReviewFiles } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { changedFiles, fileDiff } from "../../git/changes.ts";
import { keepTexts, readText, treePaths } from "../../git/files.ts";
import { commitDetail } from "../../git/log.ts";
import { pull, waitsOnOrigin } from "../../git/pull.ts";
import { editableRoot, workspaceOf } from "../../git/workspace.ts";
import { breaksOf } from "../breaks/breaks.ts";
import { lastKnownHead, refreshHead } from "../topics/head.ts";
import { groupChanges } from "./groups.ts";
import { sortedChanges, topicRange } from "./related.ts";

async function rangeIn(context: DaemonContext, topicId: string, scope: ChangeScope) {
  const { topic, workspace } = await placeOf(context, topicId);
  if (scope === "topic") return { topic, range: await topicRange(context, topic) };
  return { topic, range: { workspace, baseSha: topic.headSha, headSha: topic.headSha } };
}

async function placeOf(context: DaemonContext, topicId: string) {
  const topic = await lastKnownHead(context, topicId);
  return { topic, workspace: workspaceOf(context.store.project(topic.projectId), topic) };
}

function marksOf({ store }: DaemonContext, topicId: string, scope: ChangeScope) {
  const marks = new Map(
    store.reviewed
      .list(topicId)
      .filter((mark) => mark.scope === scope)
      .map(({ path, fingerprint }) => [path, fingerprint]),
  );
  return ({ path, oldPath }: FileChange, now: string) => {
    const read = marks.get(path);
    return {
      reviewed: read === now,
      readBefore: read === now ? undefined : (read ?? marks.get(oldPath ?? "")),
    };
  };
}

export async function changesOf(
  context: DaemonContext,
  topicId: string,
  scope: ChangeScope,
): Promise<Changes> {
  const { topic, range } = await rangeIn(context, topicId, scope);
  const markOf = marksOf(context, topicId, scope);
  const changed = (await changedFiles(range)).map((file) => {
    const { reviewed, readBefore } = markOf(file, file.fingerprint);
    return { ...file, reviewed, returned: readBefore !== undefined };
  });
  const { files, related } = await sortedChanges(context, topic, changed);
  const groups = groupChanges(files, context.store.claims.list(topicId));
  return {
    scope,
    baseSha: range.baseSha,
    headSha: topic.headSha,
    files,
    groups,
    related,
    breaks: scope === "topic" ? breaksOf(context, topic) : null,
  };
}

export async function reviewFiles(
  context: DaemonContext,
  topicId: string,
  { scope, reviewed, files }: ReviewFiles,
) {
  const { store } = context;
  store.changeTopic(topicId, () => {
    for (const { path, fingerprint } of files) {
      const id = `${scope} ${path}`;
      if (reviewed) store.reviewed.save(topicId, id, 0, { scope, path, fingerprint });
      else store.reviewed.remove(topicId, id);
    }
  });
  if (reviewed) await keepTexts((await placeOf(context, topicId)).workspace, files);
}

export async function fileDiffOf(
  context: DaemonContext,
  topicId: string,
  { scope, path, comment: commentId }: { scope: ChangeScope; path: string; comment?: string },
) {
  const { range } = await rangeIn(context, topicId, scope);
  const comment = commentId && scope === "topic" && context.store.comments.find(topicId, commentId);
  const markOf = marksOf(context, topicId, scope);
  return fileDiff(range, path, ({ file, fingerprint: now }) => {
    const { fingerprint, target } = comment || {};
    const on = target && "path" in target ? target.path : undefined;
    if (fingerprint && fingerprint !== now && (on === file.path || on === file.oldPath)) {
      return { from: "comment", fingerprint };
    }
    const { readBefore } = markOf(file, now);
    return readBefore === undefined ? undefined : { from: "mark", fingerprint: readBefore };
  });
}

export async function treeOf(context: DaemonContext, topicId: string) {
  const { topic, workspace } = await placeOf(context, topicId);
  return { headSha: topic.headSha, paths: await treePaths(workspace) };
}

export async function fileOf(context: DaemonContext, topicId: string, path: string) {
  return readText((await placeOf(context, topicId)).workspace, path);
}

export async function commitOfTopic(context: DaemonContext, topicId: string, sha: string) {
  return commitDetail((await placeOf(context, topicId)).workspace.root, sha);
}

export async function pullOf(context: DaemonContext, topicId: string) {
  const { topic, workspace } = await placeOf(context, topicId);
  if (topic.worktreePath === null || workspace.commit !== null) return { waiting: false };
  return { waiting: await waitsOnOrigin(topic.worktreePath, topic) };
}

export async function pullTopic(context: DaemonContext, topicId: string) {
  const topic = context.store.topic(topicId);
  await pull(await editableRoot(topic), topic.branch);
  await refreshHead(context, topicId);
  const { headSha } = context.store.changeTopic(topicId, () => {});
  return { headSha };
}
