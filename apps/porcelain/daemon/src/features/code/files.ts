import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { readText, treePaths } from "../../git/files.ts";

const checkoutOf = ({ store }: DaemonContext, projectId: string) => ({
  root: store.project(projectId).repoPath,
  commit: null,
});

export async function projectPaths(context: DaemonContext, projectId: string) {
  const paths = await treePaths(checkoutOf(context, projectId));
  return paths.filter((path) => !path.endsWith("/"));
}

export async function projectFile(context: DaemonContext, projectId: string, path: string) {
  const listed = await projectPaths(context, projectId);
  if (!listed.includes(path)) throw new DaemonError("not_found");
  return readText(checkoutOf(context, projectId), path);
}
