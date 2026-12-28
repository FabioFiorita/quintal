import { folderOf, nameOf, type FileChange } from "@porcelain/contracts";

export const listLimit = 200_000;
const longestExcerpt = 600;
const longestLine = 140;
const examples = 3;

export interface Edit {
  readonly paths: readonly string[];
  readonly lines: readonly string[];
  readonly status: FileChange["status"];
  readonly additions: number;
  readonly deletions: number;
}

const textInQuotes = /(["'`])(?:(?!\1).)*\1/g;
const plumbing = /^[+-]\s*(?:import\b|from\b|export \{|\/\/|\/?\*|#|[^\p{L}\p{N}]*$)/u;

const sameWhenQuoted = (line: string) => line.replace(textInQuotes, "''").replace(/\s+/g, " ");

function shapeOf({ path, oldPath, status }: FileChange, lines: readonly string[]) {
  if (status === "deleted" || lines.length === 0) {
    const kind = nameOf(path).split(".").at(-1);
    return [status, folderOf(path), oldPath && folderOf(oldPath), kind].join("\0");
  }
  return [status, ...new Set(lines.map(sameWhenQuoted))].toSorted().join("\n");
}

export function editsOf(
  files: readonly FileChange[],
  linesOf: ReadonlyMap<string, readonly string[]>,
): Edit[] {
  const lines = ({ path }: FileChange) => linesOf.get(path) ?? [];
  const alike = Map.groupBy(files, (file) => shapeOf(file, lines(file)));
  return [...alike.values()]
    .map((same) => {
      const { status } = same[0]!;
      return {
        paths: same.map(({ path }) => path),
        lines: status === "deleted" ? [] : lines(same[0]!),
        status,
        additions: same.reduce((sum, file) => sum + file.additions, 0),
        deletions: same.reduce((sum, file) => sum + file.deletions, 0),
      };
    })
    .sort((a, b) => Number(b.paths.length > 1) - Number(a.paths.length > 1));
}

function excerpt(lines: readonly string[], room: number) {
  const telling = lines.filter((line) => !plumbing.test(line));
  let text = "";
  for (const line of telling.length > 0 ? telling : lines) {
    const next = ` | ${line.replace(/\s+/g, " ").slice(0, longestLine)}`;
    if (text.length + next.length > room) break;
    text += next;
  }
  return text;
}

export function listEdits(edits: readonly Edit[]) {
  let folder: string | undefined;
  const names = edits.map(({ paths, status, additions, deletions }, index) => {
    const [path = ""] = paths;
    const counts = `${status} +${additions} -${deletions}`;
    if (paths.length > 1) {
      const some = paths.slice(0, examples).join(", ");
      return `${index + 1}. ${paths.length} files with the same edit, such as ${some} ${counts}`;
    }
    const heading = folderOf(path) === folder ? "" : `${folderOf(path)}/\n`;
    folder = folderOf(path);
    return `${heading}${index + 1}. ${nameOf(path)} ${counts}`;
  });
  const used = names.reduce((sum, name) => sum + name.length + 1, 0);
  const room = Math.min(longestExcerpt, Math.floor((listLimit - used) / edits.length));
  let list = "";
  for (const [index, name] of names.entries()) {
    const line = `${name}${excerpt(edits[index]!.lines, room)}\n`;
    if (list.length + line.length > listLimit) break;
    list += line;
  }
  return list;
}
