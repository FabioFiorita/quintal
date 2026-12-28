import type { Changes, ChangeScope, ReviewFiles, Topic, WriteFile } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { commit, discard, pull, push } from "../../git/actions.ts";
import { changedFiles, fileDiff } from "../../git/changes.ts";
import { readText, treePaths, writeText } from "../../git/files.ts";
import { commitDetail, commitLog } from "../../git/log.ts";
import { editableRoot, workspaceOf } from "../../git/workspace.ts";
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

export async function changesOf(
  context: DaemonContext,
  topicId: string,
  scope: ChangeScope,
): Promise<Changes> {
  const { topic, range } = await rangeIn(context, topicId, scope);
  const marks = new Map(
    context.store.reviewed
      .list(topicId)
      .filter((mark) => mark.scope === scope)
      .map(({ path, fingerprint }) => [path, fingerprint]),
  );
  const changed = (await changedFiles(range)).map((file) => ({
    ...file,
    reviewed: marks.get(file.path) === file.fingerprint,
  }));
  const { files, related } = await sortedChanges(context, topic, changed);
  const groups = groupChanges(files, context.store.claims.list(topicId));
  return { scope, baseSha: range.baseSha, headSha: topic.headSha, files, groups, related };
}

export function reviewFiles(
  { store }: DaemonContext,
  topicId: string,
  { scope, reviewed, files }: ReviewFiles,
) {
  store.changeTopic(topicId, () => {
    for (const { path, fingerprint } of files) {
      const id = `${scope} ${path}`;
      if (reviewed) store.reviewed.save(topicId, id, 0, { scope, path, fingerprint });
      else store.reviewed.remove(topicId, id);
    }
  });
}

export async function fileDiffOf(
  context: DaemonContext,
  topicId: string,
  scope: ChangeScope,
  path: string,
) {
  return fileDiff((await rangeIn(context, topicId, scope)).range, path);
}

export async function treeOf(context: DaemonContext, topicId: string) {
  const { topic, workspace } = await placeOf(context, topicId);
  return { headSha: topic.headSha, paths: await treePaths(workspace) };
}

export async function fileOf(context: DaemonContext, topicId: string, path: string) {
  return readText((await placeOf(context, topicId)).workspace, path);
}

export async function editFile(context: DaemonContext, topicId: string, file: WriteFile) {
  const written = await writeText(await editableRoot(context.store.topic(topicId)), file);
  context.store.changeTopic(topicId, () => {});
  return written;
}

export async function logOf(
  context: DaemonContext,
  topicId: string,
  page: { limit: number; skip: number },
) {
  const { topic, workspace } = await placeOf(context, topicId);
  return commitLog(workspace.root, topic.headSha, page);
}

export async function commitOfTopic(context: DaemonContext, topicId: string, sha: string) {
  return commitDetail((await placeOf(context, topicId)).workspace.root, sha);
}

async function act(
  context: DaemonContext,
  topicId: string,
  action: (root: string, branch: Topic["branch"]) => Promise<void>,
) {
  const topic = context.store.topic(topicId);
  await action(await editableRoot(topic), topic.branch);
  await refreshHead(context, topicId);
  const { headSha } = context.store.changeTopic(topicId, () => {});
  return { headSha };
}

export const pullTopic = (context: DaemonContext, topicId: string) => act(context, topicId, pull);

export const pushTopic = (context: DaemonContext, topicId: string) => act(context, topicId, push);

export const commitTopic = (
  context: DaemonContext,
  topicId: string,
  message: string,
  paths: readonly string[] | undefined,
) => act(context, topicId, (root) => commit(root, message, paths));

export async function discardIn(context: DaemonContext, topicId: string, paths: readonly string[]) {
  const root = await editableRoot(context.store.topic(topicId));
  const { headSha } = await refreshHead(context, topicId);
  const discarded = await discard(root, headSha, paths);
  context.store.changeTopic(topicId, () => {});
  return { headSha, discarded };
}
