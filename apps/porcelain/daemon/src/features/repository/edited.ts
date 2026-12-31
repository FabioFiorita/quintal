import type { ChangedFile } from "@porcelain/contracts";
import { editedLines, type ChangeRange } from "../../git/changes.ts";

const importLine = /^[+-]\s*(?:import|from)\b(?!\s*\()|^[+-]\s*\}\s*from\b/;
const modulePath = /\b(from|import\s*\(|require\s*\()\s*(["'`])(?:(?!\2).)*\2/g;

function changesOnlyImports(lines: readonly string[]) {
  const kept = (sign: string) =>
    lines
      .filter((line) => line.startsWith(sign) && !importLine.test(line))
      .map((line) => line.slice(1).replace(/\s+/g, " ").trim().replace(modulePath, "$1"))
      .toSorted()
      .join("\n");
  return kept("+") === kept("-");
}

const works = ({ supportKind }: ChangedFile) => supportKind === null || supportKind === "setup";

const mayHideAnEdit = ({ status, additions, deletions, binary }: ChangedFile) =>
  status !== "deleted" && !binary && additions + deletions > 0;

export async function editedIn(range: ChangeRange, files: readonly ChangedFile[]) {
  const suspects = files.filter((file) => works(file) && mayHideAnEdit(file));
  if (suspects.length === 0) return new Set<string>();
  const lines = await editedLines(range);
  return new Set(
    suspects
      .filter(
        ({ path, status }) =>
          status === "added" ||
          status === "untracked" ||
          !changesOnlyImports(lines.get(path) ?? []),
      )
      .map(({ path }) => path),
  );
}
