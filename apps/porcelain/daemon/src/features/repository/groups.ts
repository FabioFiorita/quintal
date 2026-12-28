import type { ChangedFile, ChangeGroup, Claim } from "@porcelain/contracts";

const folderOf = (path: string) => path.split("/").slice(0, -1).join("/") || "/";

export function groupChanges(
  files: readonly ChangedFile[],
  claims: readonly Pick<Claim, "id" | "title" | "citations">[],
): ChangeGroup[] {
  const grouped = new Set<string>();
  const groups: ChangeGroup[] = [];
  for (const { id, title, citations } of claims) {
    const cited = new Set(citations.map(({ path }) => path));
    const paths = files
      .map(({ path }) => path)
      .filter((path) => cited.has(path) && !grouped.has(path));
    if (paths.length === 0) continue;
    for (const path of paths) grouped.add(path);
    groups.push({ title, claimId: id, paths });
  }
  const rest = files.map(({ path }) => path).filter((path) => !grouped.has(path));
  for (const [title, paths] of Map.groupBy(rest, folderOf)) {
    groups.push({ title, claimId: null, paths });
  }
  return groups;
}
