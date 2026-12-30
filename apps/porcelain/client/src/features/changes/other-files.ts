import { matcher } from "@porcelain/contracts/rules";
import type { FileGroup } from "./arrange.ts";

const mostFound = 200;

export function otherFiles(
  paths: readonly string[],
  find: string,
  groups: readonly Pick<FileGroup, "files">[],
) {
  const listed = new Set(groups.flatMap(({ files }) => files.map(({ path }) => path)));
  const matches = matcher(find);
  return paths.filter((path) => matches(path) && !listed.has(path)).slice(0, mostFound);
}
