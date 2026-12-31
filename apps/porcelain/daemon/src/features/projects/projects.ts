import { randomUUID } from "node:crypto";
import { basename, dirname } from "node:path";
import type { CreateProject, Project } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { defaultBranchOf, repositoryAt } from "../../git/workspace.ts";

async function projectIn(projects: readonly Project[], commonDir: string) {
  for (const project of projects) {
    const repository = await repositoryAt(project.repoPath).catch(() => undefined);
    if (repository?.commonDir === commonDir) return project;
  }
  return undefined;
}

export async function projectAt(
  { store, now }: DaemonContext,
  { name, repoPath }: CreateProject,
): Promise<Project> {
  const { root, commonDir } = await repositoryAt(repoPath);
  const known = await projectIn(store.projects(), commonDir);
  if (known) return known;
  const main = basename(commonDir) === ".git" ? dirname(commonDir) : root;
  const defaultBranch = await defaultBranchOf(main);
  const sentMeanwhile = store.projects().find((project) => project.repoPath === main);
  if (sentMeanwhile) return sentMeanwhile;
  const createdAt = now();
  return store.saveProject({
    id: randomUUID(),
    name: name ?? basename(main),
    repoPath: main,
    defaultBranch,
    machineId: store.machineId,
    asksSince: null,
    createdAt,
    updatedAt: createdAt,
  });
}

export function setAsks({ store, now }: DaemonContext, projectId: string, asks: boolean) {
  const project = store.project(projectId);
  const at = now();
  const asksSince = asks ? (project.asksSince ?? at) : null;
  return store.saveProject({ ...project, asksSince, updatedAt: at });
}
