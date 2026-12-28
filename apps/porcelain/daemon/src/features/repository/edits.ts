import { folderOf, nameOf, type ChangedFile, type FileChange } from "@porcelain/contracts";
import { supportKind } from "../../git/supporting.ts";

export const listLimit = 200_000;
const longestExcerpt = 600;
const longestSupport = 120;
const longestLine = 140;
const examples = 3;

export interface Edit {
  readonly paths: readonly string[];
  readonly lines: readonly string[];
  readonly status: FileChange["status"];
  readonly support: ReturnType<typeof supportKind>;
  readonly moved: boolean;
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
  files: readonly (FileChange & Pick<ChangedFile, "moved">)[],
  linesOf: ReadonlyMap<string, readonly string[]>,
): Edit[] {
  const lines = ({ path, moved }: (typeof files)[number]) =>
    moved ? [] : (linesOf.get(path) ?? []);
  const alike = Map.groupBy(files, (file) =>
    [supportKind(file.path), file.moved !== null, shapeOf(file, lines(file))].join("\0"),
  );
  return [...alike.values()]
    .map((same) => {
      const { status, path, moved } = same[0]!;
      return {
        paths: same.map(({ path }) => path),
        lines: status === "deleted" ? [] : lines(same[0]!),
        status,
        support: supportKind(path),
        moved: moved !== null,
        additions: same.reduce((sum, file) => sum + file.additions, 0),
        deletions: same.reduce((sum, file) => sum + file.deletions, 0),
      };
    })
    .sort(
      (a, b) =>
        Number(a.support !== null) - Number(b.support !== null) ||
        Number(b.paths.length > 1) - Number(a.paths.length > 1),
    );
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
  const names = edits.map(({ paths, status, support, moved, additions, deletions }, index) => {
    const [path = ""] = paths;
    const marks = `${support ? `[${support}] ` : ""}${moved ? "[same code] " : ""}`;
    const counts = `${marks}${status} +${additions} -${deletions}`;
    if (paths.length > 1) {
      const some = paths.slice(0, examples).join(", ");
      return `${index + 1}. ${paths.length} files with the same edit, such as ${some} ${counts}`;
    }
    const heading = folderOf(path) === folder ? "" : `${folderOf(path)}/\n`;
    folder = folderOf(path);
    return `${heading}${index + 1}. ${nameOf(path)} ${counts}`;
  });
  const used = names.reduce((sum, name) => sum + name.length + 1, 0);
  const share = Math.floor((listLimit - used) / edits.length);
  let list = "";
  for (const [index, name] of names.entries()) {
    const { lines, support } = edits[index]!;
    const room = Math.min(share, support ? longestSupport : longestExcerpt);
    const line = `${name}${excerpt(lines, room)}\n`;
    if (list.length + line.length > listLimit) break;
    list += line;
  }
  return list;
}
