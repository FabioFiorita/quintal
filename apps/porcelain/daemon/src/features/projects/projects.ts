import { randomUUID } from "node:crypto";
import { stat } from "node:fs/promises";
import { basename, dirname } from "node:path";
import type { ChangeProject, CreateProject, Project } from "@porcelain/contracts";
import { wholePath } from "../../agent-folders.ts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { isAbsent } from "../../git/paths.ts";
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
    findsPlacesIn: null,
    checker: null,
    claudeFolder: null,
    codexFolder: null,
    createdAt,
    updatedAt: createdAt,
  });
}

async function checkFolder(folder: string | null | undefined) {
  if (typeof folder !== "string") return;
  const found = await stat(wholePath(folder)).catch((error: unknown) => {
    if (isAbsent(error)) return undefined;
    throw error;
  });
  if (!found?.isDirectory()) throw new DaemonError("missing_folder", folder);
}

export async function changeProject(
  { store, now }: DaemonContext,
  projectId: string,
  { asks, findsPlacesIn, checker, claudeFolder, codexFolder }: ChangeProject,
) {
  await Promise.all([claudeFolder, codexFolder].map(checkFolder));
  const project = store.project(projectId);
  const updatedAt = now();
  return store.saveProject({
    ...project,
    ...(asks === undefined ? {} : { asksSince: asks ? (project.asksSince ?? updatedAt) : null }),
    ...(findsPlacesIn === undefined ? {} : { findsPlacesIn }),
    ...(checker === undefined ? {} : { checker }),
    ...(claudeFolder === undefined ? {} : { claudeFolder }),
    ...(codexFolder === undefined ? {} : { codexFolder }),
    updatedAt,
  });
}
