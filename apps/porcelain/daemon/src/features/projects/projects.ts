import { randomUUID } from "node:crypto";
import type { Project, UpdateProject } from "@porcelain/contracts";
import type { createProjectSchema } from "@porcelain/contracts";
import type { z } from "zod";
import type { DaemonContext } from "../../context.ts";
import { defaultBranchOf, repositoryAt } from "../../git/workspace.ts";
import { inTurn, withdrawProject } from "../sync/sync.ts";

export async function createProject(
  { store, now }: DaemonContext,
  { name, repoPath, syncMode, defaultBranch }: z.output<typeof createProjectSchema>,
): Promise<Project> {
  const { root } = await repositoryAt(repoPath);
  const createdAt = now();
  return store.saveProject({
    id: randomUUID(),
    name,
    repoPath: root,
    syncMode,
    cloudCopy: false,
    defaultBranch: defaultBranch ?? (await defaultBranchOf(root)),
    machineId: store.machineId,
    createdAt,
    updatedAt: createdAt,
  });
}

export function updateProject(
  context: DaemonContext,
  projectId: string,
  { name, syncMode }: UpdateProject,
): Promise<Project> {
  const { store, now } = context;
  return inTurn(projectId, async () => {
    const withdraws = syncMode === "local_only";
    if (withdraws) await withdrawProject(context, store.project(projectId));
    const before = store.project(projectId);
    return store.saveProject({
      ...before,
      name: name ?? before.name,
      syncMode: syncMode ?? before.syncMode,
      cloudCopy: before.cloudCopy && !withdraws,
      updatedAt: now(),
    });
  });
}
