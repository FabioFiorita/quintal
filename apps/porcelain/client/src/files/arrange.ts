import { folderOf, layoutOf, type FileChoice } from "@porcelain/contracts";

export interface FileRoot {
  readonly path: string;
  readonly files: readonly string[];
}

export function arrangeFiles(
  paths: readonly string[],
  changed: Iterable<string>,
  choices: readonly FileChoice[],
) {
  const { choiceFor } = layoutOf(choices);
  const edited = new Set(changed);
  const folders = new Set([...edited].map(folderOf).filter((folder) => folder !== "/"));
  const isTouched = (path: string) => edited.has(path) || folders.has(folderOf(path));
  const inside = new Map(choices.map(({ path }) => [path, [] as string[]]));
  const touched: string[] = [];
  const other: string[] = [];
  for (const path of paths) {
    const choice = choiceFor(path);
    if (choice) inside.get(choice.path)?.push(path);
    if (choice?.place === "hidden") continue;
    if (isTouched(path)) touched.push(path);
    else if (choice?.place !== "pinned") other.push(path);
  }
  const rootsOf = (wanted: FileChoice["place"]) =>
    choices.flatMap(({ path, place }): FileRoot[] => {
      const files = inside.get(path) ?? [];
      return place === wanted && files.length > 0 ? [{ path, files }] : [];
    });
  return { pinned: rootsOf("pinned"), touched, other, hidden: rootsOf("hidden") };
}

export function isQuestion(search: string) {
  const words = search.trim().split(/\s+/);
  return words.length >= 3 || search.trimEnd().endsWith("?");
}
