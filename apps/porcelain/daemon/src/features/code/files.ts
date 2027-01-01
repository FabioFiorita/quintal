import type { DaemonContext } from "../../context.ts";
import { readListed, treePaths } from "../../git/files.ts";

const checkoutOf = ({ store }: DaemonContext, projectId: string) => ({
  root: store.project(projectId).repoPath,
  commit: null,
});

export async function projectPaths(context: DaemonContext, projectId: string) {
  const paths = await treePaths(checkoutOf(context, projectId));
  return paths.filter((path) => !path.endsWith("/"));
}

export function projectFile(context: DaemonContext, projectId: string, path: string) {
  return readListed(checkoutOf(context, projectId), path);
}
