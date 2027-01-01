import type { DaemonContext } from "../context.ts";
import { letGo } from "../features/topics/archive.ts";

export async function removeProject({ store, heads }: DaemonContext, projectId: string) {
  const { repoPath } = store.project(projectId);
  const reviews = store.topics().filter((topic) => topic.projectId === projectId);
  for (const { id } of reviews) await heads.follow(id, null);
  store.removeProject(projectId);
  for (const { id } of reviews) await letGo(repoPath, id);
}
