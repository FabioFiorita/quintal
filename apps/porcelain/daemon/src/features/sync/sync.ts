import type { Project, SyncedTopic, SyncMode, Topic } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";

type SyncedProject = Project & { syncMode: Extract<SyncMode, "synced"> };

function requireSynced(project: Project): asserts project is SyncedProject {
  if (project.syncMode !== "synced") throw new DaemonError("local_only_project");
}

function snapshotOf({ store }: DaemonContext, project: SyncedProject, topic: Topic): SyncedTopic {
  const { id, name, defaultBranch, machineId, syncMode } = project;
  const {
    worktreePath: _worktreePath,
    checkedOutBranch: _checkedOutBranch,
    agentTarget: _agentTarget,
    ...shared
  } = topic;
  return {
    project: { id, name, defaultBranch, machineId, syncMode },
    topic: shared,
    claims: store.claims.list(topic.id),
    metrics: store.evidence
      .list(topic.id)
      .filter(({ kind }) => kind === "metric")
      .map(({ before: _before, after: _after, ...metric }) => metric),
  };
}

const turns = new Map<string, Promise<unknown>>();

export function inTurn<Result>(projectId: string, work: () => Promise<Result>) {
  const turn = (turns.get(projectId) ?? Promise.resolve()).then(work, work);
  turns.set(projectId, turn);
  return turn;
}

const noAccount = () => new DaemonError("cloud_unavailable", "This machine has no cloud account.");

export function syncTopic(context: DaemonContext, topicId: string) {
  const { store, cloud } = context;
  const { projectId } = store.topic(topicId);
  return inTurn(projectId, async () => {
    const topic = store.topic(topicId);
    const project = store.project(projectId);
    requireSynced(project);
    if (!cloud) throw noAccount();
    if (!project.cloudCopy) store.saveProject({ ...project, cloudCopy: true });
    await cloud.putTopic(snapshotOf(context, project, topic));
    return topic;
  });
}

export async function withdrawProject({ cloud }: DaemonContext, { id, cloudCopy }: Project) {
  if (!cloudCopy) return;
  if (!cloud) throw noAccount();
  await cloud.deleteProject(id);
}
