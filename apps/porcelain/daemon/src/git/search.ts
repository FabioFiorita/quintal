import { git, nulSeparated } from "./git.ts";
import type { Workspace } from "./workspace.ts";

export async function filesWith({ root, commit }: Workspace, word: string) {
  const found = await git(
    root,
    [
      "grep",
      "--files-with-matches",
      "--null",
      "-I",
      "--ignore-case",
      "--fixed-strings",
      ...(commit === null ? ["--untracked"] : []),
      "-e",
      word,
      ...(commit === null ? [] : [commit]),
      "--",
    ],
    { differs: true },
  );
  const prefix = commit === null ? 0 : commit.length + 1;
  return nulSeparated(found).map((path) => path.slice(prefix));
}

const commitsRead = 400;

export async function changedLately(root: string) {
  const changed = await git(root, [
    "log",
    `--max-count=${commitsRead}`,
    "--format=",
    "--name-only",
    "--no-renames",
    "-z",
  ]);
  return nulSeparated(changed).map((path) => path.trim());
}
