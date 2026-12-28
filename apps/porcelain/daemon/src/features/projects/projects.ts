import { randomUUID } from "node:crypto";
import { basename, dirname } from "node:path";
import type { Project, UpdateProject } from "@porcelain/contracts";
import type { createProjectSchema } from "@porcelain/contracts";
import type { z } from "zod";
import type { DaemonContext } from "../../context.ts";
import { defaultBranchOf, repositoryAt } from "../../git/workspace.ts";
import { inTurn, withdrawProject } from "../sync/sync.ts";

async function projectIn(projects: readonly Project[], commonDir: string) {
  for (const project of projects) {
    const repository = await repositoryAt(project.repoPath).catch(() => undefined);
    if (repository?.commonDir === commonDir) return project;
  }
  return undefined;
}

export async function projectAt(
  { store, now }: DaemonContext,
  { name, repoPath, syncMode, defaultBranch }: z.output<typeof createProjectSchema>,
): Promise<Project> {
  const { root, commonDir } = await repositoryAt(repoPath);
  const known = await projectIn(store.projects(), commonDir);
  if (known) return known;
  const main = basename(commonDir) === ".git" ? dirname(commonDir) : root;
  const branch = defaultBranch ?? (await defaultBranchOf(main));
  const sentMeanwhile = store.projects().find((project) => project.repoPath === main);
  if (sentMeanwhile) return sentMeanwhile;
  const createdAt = now();
  return store.saveProject({
    id: randomUUID(),
    name: name ?? basename(main),
    repoPath: main,
    syncMode,
    cloudCopy: false,
    defaultBranch: branch,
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
