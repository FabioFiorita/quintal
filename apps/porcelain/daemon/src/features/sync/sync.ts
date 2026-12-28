import type { Project, SyncedTopic, SyncMode, Topic } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";

type SyncedProject = Project & { syncMode: Extract<SyncMode, "synced"> };

function requireSynced(project: Project): asserts project is SyncedProject {
  if (project.syncMode !== "synced") throw new DaemonError("local_only_project");
}

function snapshotOf({ store }: DaemonContext, project: SyncedProject, topic: Topic): SyncedTopic {
  const { id, name, defaultBranch, machineId, syncMode } = project;
  const { worktreePath: _worktreePath, agentTarget: _agentTarget, ...shared } = topic;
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

export async function syncTopic(context: DaemonContext, topicId: string) {
  const { store, cloud } = context;
  const topic = store.topic(topicId);
  const project = store.project(topic.projectId);
  requireSynced(project);
  if (!cloud) throw new DaemonError("cloud_unavailable", "This machine has no cloud account.");
  await cloud.putTopic(snapshotOf(context, project, topic));
  return topic;
}

export async function withdrawProject({ cloud }: DaemonContext, { id }: Project) {
  await cloud?.deleteProject(id);
}
