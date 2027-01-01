import { nameOf } from "@porcelain/contracts";
import { matcher } from "@porcelain/contracts/rules";
import { refusedWith } from "../../product.ts";

const mostFound = 200;

export interface FileRow {
  readonly path: string;
  readonly name: string;
  readonly depth: number;
  readonly folder?: { readonly key: string; readonly isOpen: boolean };
}

const { compare } = new Intl.Collator("en", { numeric: true });
const byName = (a: FileRow, b: FileRow) => compare(a.name, b.name);

export function fileRows(
  projectId: string,
  paths: readonly string[],
  unfolded: ReadonlySet<string>,
) {
  const rowsIn = (inside: readonly string[], start: number, depth: number): FileRow[] => {
    const { folders = [], files = [] } = Object.groupBy(inside, (path) =>
      path.includes("/", start) ? "folders" : "files",
    );
    const byFolder = Map.groupBy(folders, (path) => path.slice(0, path.indexOf("/", start)));
    const rowOf = (path: string) => ({ path, name: path.slice(start), depth });
    return [
      ...[...byFolder.keys()]
        .map(rowOf)
        .sort(byName)
        .flatMap((row) => {
          const key = `files ${projectId} ${row.path}`;
          const isOpen = unfolded.has(key);
          const within = isOpen ? (byFolder.get(row.path) ?? []) : [];
          return [
            { ...row, folder: { key, isOpen } },
            ...rowsIn(within, row.path.length + 1, depth + 1),
          ];
        }),
      ...files.map(rowOf).sort(byName),
    ];
  };
  return rowsIn(paths, 0, 0);
}

export function filesFound(paths: readonly string[], find: string) {
  const matches = matcher(find);
  const found = paths.filter(matches);
  const { named = [], inFolder = [] } = Object.groupBy(found, (path) =>
    matches(nameOf(path)) ? "named" : "inFolder",
  );
  return [...named, ...inFolder].slice(0, mostFound);
}

export const isNotThere = (error: unknown) => refusedWith(error, "not_found");
