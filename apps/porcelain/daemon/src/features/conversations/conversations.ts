import { randomUUID } from "node:crypto";
import type { ShownConversation } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { readText } from "../../git/files.ts";
import { commitDetail } from "../../git/log.ts";
import { placesNow } from "./places.ts";
import { readingFor } from "./reading.ts";
import { working } from "./working.ts";

function start({ store, now }: DaemonContext, projectId: string) {
  return store.startConversation({
    id: randomUUID(),
    projectId: store.project(projectId).id,
    startedAt: now(),
  });
}

export const currentConversation = (context: DaemonContext, projectId: string) =>
  context.store.conversationIn(projectId) ?? start(context, projectId);

export function startConversation(context: DaemonContext, projectId: string) {
  const { store } = context;
  const current = store.conversationIn(projectId);
  if (current && store.questions(current.id).length === 0) return current;
  return start(context, projectId);
}

export async function conversationOf(
  context: DaemonContext,
  projectId: string,
  topicId: string | undefined,
): Promise<ShownConversation> {
  const { store } = context;
  const { workspace } = await readingFor(context, projectId, topicId);
  const conversation = store.conversationIn(projectId) ?? null;
  const asked = conversation ? store.questions(conversation.id) : [];
  const questions = (await placesNow(workspace, asked)).map((question) => {
    const isWorking = working.has(question.id);
    const wasStopped = question.answer === null && !isWorking;
    return {
      ...question,
      working: isWorking,
      problem: question.problem ?? (wasStopped ? "checker_unavailable" : null),
    };
  });
  return { conversation, questions };
}

export async function projectFile(
  context: DaemonContext,
  projectId: string,
  { path, commit }: { path: string; commit?: string | undefined },
) {
  const { workspace } = await readingFor(context, projectId, undefined);
  return readText(commit ? { ...workspace, commit } : workspace, path);
}

export const projectCommit = ({ store }: DaemonContext, projectId: string, sha: string) =>
  commitDetail(store.project(projectId).repoPath, sha);
