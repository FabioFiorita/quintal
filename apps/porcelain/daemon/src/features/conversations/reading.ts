import type { Topic } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { resolveRef, workspaceOf } from "../../git/workspace.ts";
import { lastKnownHead } from "../topics/head.ts";
import { knownRange } from "../topics/range.ts";
import type { Reading } from "./clues.ts";

export async function readingFor(
  context: DaemonContext,
  projectId: string,
  topicId: string | undefined,
): Promise<Reading & { readonly topic: Topic | undefined }> {
  const project = context.store.project(projectId);
  if (topicId === undefined) {
    const headSha = await resolveRef(project.repoPath, project.defaultBranch);
    const workspace = { root: project.repoPath, commit: headSha };
    return { workspace, headSha, baseSha: undefined, topic: undefined };
  }
  const topic = await lastKnownHead(context, topicId);
  if (topic.projectId !== projectId) throw new DaemonError("not_found");
  const { headSha } = topic;
  const baseSha = knownRange(context, topicId)?.baseSha;
  return { workspace: workspaceOf(project, topic), headSha, baseSha, topic };
}
