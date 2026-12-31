import { randomUUID } from "node:crypto";
import { basename, dirname } from "node:path";
import type { ChangeProject, Checker, CreateProject, Project } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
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
    claudeAccount: null,
    codexAccount: null,
    createdAt,
    updatedAt: createdAt,
  });
}

async function accountWith(
  { findAccounts }: DaemonContext,
  agent: Checker,
  id: string | null | undefined,
) {
  if (typeof id !== "string") return id;
  const account = (await findAccounts(agent)).find((one) => one.id === id);
  if (!account) throw new DaemonError("not_found");
  return account;
}

export async function changeProject(
  context: DaemonContext,
  projectId: string,
  { asks, claudeAccountId, codexAccountId }: ChangeProject,
) {
  const { store, now } = context;
  const [claudeAccount, codexAccount] = await Promise.all([
    accountWith(context, "claude", claudeAccountId),
    accountWith(context, "codex", codexAccountId),
  ]);
  const project = store.project(projectId);
  const updatedAt = now();
  return store.saveProject({
    ...project,
    ...(asks === undefined ? {} : { asksSince: asks ? (project.asksSince ?? updatedAt) : null }),
    ...(claudeAccount === undefined ? {} : { claudeAccount }),
    ...(codexAccount === undefined ? {} : { codexAccount }),
    updatedAt,
  });
}
