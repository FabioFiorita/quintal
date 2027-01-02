import { folderOf, nameOf } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { changedPaths } from "../../git/changes.ts";
import { supportKind } from "../../git/supporting.ts";
import { sixAtATime } from "../../six-at-a-time.ts";
import { lastSettledHead } from "../heads/head.ts";
import { topicRange } from "../heads/range.ts";

const mostFolders = 5;

const manifest =
  /^(?:package\.json|go\.mod|Cargo\.toml|pyproject\.toml|pom\.xml|build\.gradle(?:\.kts)?|composer\.json|Gemfile|pubspec\.yaml|Package\.swift)$/;

const isCode = (path: string) => supportKind(path) === null;
const isInside = (folder: string) => (path: string) => path.startsWith(`${folder}/`);

function partsOf(tree: readonly string[]) {
  const marked = new Set(tree.filter((path) => manifest.test(nameOf(path))).map(folderOf));
  const partOf = (path: string) => {
    const names = path.split("/").slice(0, -1);
    return names.map((_, at) => names.slice(0, at + 1).join("/")).find((one) => marked.has(one));
  };
  const parts = new Set([...marked].flatMap((folder) => partOf(`${folder}/`) ?? []));
  return { parts, partOf };
}

export function reviewedFolders(tree: readonly string[], reviews: readonly (readonly string[])[]) {
  const { parts, partOf } = partsOf(tree);
  if (parts.size < 2) return [];
  const beside = Map.groupBy(parts, folderOf);
  const foldersOf = (changed: readonly string[]) => {
    const touched = new Set(changed.flatMap((path) => partOf(path) ?? []));
    return [...Map.groupBy(touched, folderOf)].flatMap(([parent, inside]) => {
      const isMost = inside.length > 1 && inside.length * 2 >= (beside.get(parent)?.length ?? 0);
      return isMost && parent.includes("/", 1) ? [parent] : inside;
    });
  };
  const changes = reviews.map((changed) => changed.filter(isCode));
  const folders = [...new Set(changes.flatMap(foldersOf))];
  const changedIn = new Set(changes.flat().map(folderOf));
  const code = tree.filter((path) => changedIn.has(folderOf(path)) && isCode(path));
  return folders
    .filter((folder) => !folders.some((other) => isInside(other)(folder)))
    .map((folder) => ({ folder, paths: code.filter(isInside(folder)) }))
    .filter(({ paths }) => paths.length > 0)
    .slice(0, mostFolders);
}

export async function openReviews(context: DaemonContext, projectId: string) {
  const open = context.store
    .topics()
    .filter((topic) => topic.projectId === projectId && topic.archivedAt === null);
  const changed = new Map<string, string[]>();
  await sixAtATime(open, async ({ id }) => {
    try {
      const { topic, baseSha } = await lastSettledHead(context, id);
      changed.set(id, await changedPaths(await topicRange(context, topic, baseSha)));
    } catch (error) {
      if (!(error instanceof DaemonError)) throw error;
    }
  });
  return open.map(({ id }) => changed.get(id) ?? []);
}
