import type { DaemonContext } from "../../context.ts";
import { readListed, treePaths } from "../../git/files.ts";
import { openReviews, reviewedFolders } from "./reviewed.ts";

const checkoutOf = ({ store }: DaemonContext, projectId: string) => ({
  root: store.project(projectId).repoPath,
  commit: null,
});

export async function projectTree(context: DaemonContext, projectId: string) {
  const listed = await treePaths(checkoutOf(context, projectId));
  const paths = listed.filter((path) => !path.endsWith("/"));
  return { paths, reviewed: reviewedFolders(paths, await openReviews(context, projectId)) };
}

export function projectFile(context: DaemonContext, projectId: string, path: string) {
  return readListed(checkoutOf(context, projectId), path);
}
