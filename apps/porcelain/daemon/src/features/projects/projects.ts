import { randomUUID } from "node:crypto";
import { basename, dirname } from "node:path";
import type { Project } from "@porcelain/contracts";
import type { createProjectSchema } from "@porcelain/contracts";
import type { z } from "zod";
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
  { name, repoPath, defaultBranch }: z.output<typeof createProjectSchema>,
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
    defaultBranch: branch,
    machineId: store.machineId,
    createdAt,
    updatedAt: createdAt,
  });
}
