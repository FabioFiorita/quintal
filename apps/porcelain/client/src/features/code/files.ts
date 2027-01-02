import { nameOf, type ProjectTree } from "@porcelain/contracts";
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

interface Listing {
  readonly keyOf: (folder: string) => string;
  readonly unfolded: ReadonlySet<string>;
  readonly joined?: true;
}

const upTo = (path: string, from: number) => path.slice(0, path.indexOf("/", from));

function onlyFolder(folder: string, within: readonly string[]): string {
  const start = folder.length + 1;
  if (within.some((path) => !path.includes("/", start))) return folder;
  const [only = "", ...others] = new Set(within.map((path) => upTo(path, start)));
  return others.length > 0 ? folder : onlyFolder(only, within);
}

function rowsIn(
  inside: readonly string[],
  start: number,
  depth: number,
  listing: Listing,
): FileRow[] {
  const { keyOf, unfolded, joined } = listing;
  const { folders = [], files = [] } = Object.groupBy(inside, (path) =>
    path.includes("/", start) ? "folders" : "files",
  );
  const rowOf = (path: string) => ({ path, name: path.slice(start), depth });
  return [
    ...[...Map.groupBy(folders, (path) => upTo(path, start))]
      .map(([folder, within]) => ({
        row: rowOf(joined ? onlyFolder(folder, within) : folder),
        within,
      }))
      .sort((a, b) => byName(a.row, b.row))
      .flatMap(({ row, within }) => {
        const key = keyOf(row.path);
        const isOpen = unfolded.has(key);
        return [
          { ...row, folder: { key, isOpen } },
          ...(isOpen ? rowsIn(within, row.path.length + 1, depth + 1, listing) : []),
        ];
      }),
    ...files.map(rowOf).sort(byName),
  ];
}

export const fileRows = (
  projectId: string,
  paths: readonly string[],
  unfolded: ReadonlySet<string>,
) => rowsIn(paths, 0, 0, { unfolded, keyOf: (folder) => `files ${projectId} ${folder}` });

export function reviewedRows(
  projectId: string,
  { reviewed = [] }: ProjectTree,
  unfolded: ReadonlySet<string>,
) {
  const keyOf = (folder: string) => `reviewed ${projectId} ${folder}`;
  return reviewed.flatMap(({ folder, paths }): FileRow[] => {
    const key = keyOf(folder);
    const isOpen = unfolded.has(key);
    const listing = { keyOf, unfolded, joined: true } as const;
    return [
      { path: folder, name: nameOf(folder), depth: 0, folder: { key, isOpen } },
      ...(isOpen ? rowsIn(paths, folder.length + 1, 1, listing) : []),
    ];
  });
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
