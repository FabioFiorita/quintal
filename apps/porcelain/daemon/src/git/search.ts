import { git, nulSeparated } from "./git.ts";
import type { Workspace } from "./workspace.ts";

const grep = (
  { root, commit }: Workspace,
  options: readonly string[],
  words: readonly string[],
  paths: readonly string[] = [],
) =>
  git(
    root,
    [
      "grep",
      ...options,
      "-I",
      "--ignore-case",
      "--fixed-strings",
      ...(commit === null ? ["--untracked"] : []),
      ...words.flatMap((word) => ["-e", word]),
      ...(commit === null ? [] : [commit]),
      "--",
      ...paths,
    ],
    { differs: true },
  );

const withoutCommit = ({ commit }: Workspace, found: string) =>
  commit === null ? found : found.slice(commit.length + 1);

export async function filesWith(workspace: Workspace, word: string) {
  const found = await grep(workspace, ["--files-with-matches", "--null"], [word]);
  return nulSeparated(found).map((path) => withoutCommit(workspace, path));
}

const longestLine = 160;

export async function linesWith(
  workspace: Workspace,
  words: readonly string[],
  paths: readonly string[],
  mostInOneFile: number,
) {
  if (words.length === 0 || paths.length === 0) return [];
  const options = ["--line-number", `--max-count=${mostInOneFile}`];
  const found = await grep(workspace, options, words, paths);
  return found
    .split("\n")
    .filter(Boolean)
    .map((line) => withoutCommit(workspace, line).slice(0, longestLine));
}
