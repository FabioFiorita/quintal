export interface TreeFolder {
  readonly kind: "folder";
  readonly name: string;
  readonly path: string;
  readonly children: readonly TreeNode[];
}

interface TreeFile {
  readonly kind: "file";
  readonly name: string;
  readonly path: string;
}

export type TreeNode = TreeFolder | TreeFile;

interface Draft {
  readonly folders: Map<string, Draft>;
  readonly files: TreeFile[];
}

const draft = (): Draft => ({ folders: new Map(), files: [] });

function finish(from: Draft, prefix: string): TreeNode[] {
  const folders = [...from.folders].map(([name, inside]): TreeFolder => {
    const path = prefix + name;
    const children = finish(inside, `${path}/`);
    const [only] = children;
    return children.length === 1 && only?.kind === "folder"
      ? { ...only, name: `${name}/${only.name}` }
      : { kind: "folder", name, path, children };
  });
  const byName = (a: TreeNode, b: TreeNode) => a.name.localeCompare(b.name);
  return [...folders.sort(byName), ...[...from.files].sort(byName)];
}

export function treeOf(paths: readonly string[], inside = ""): TreeNode[] {
  const root = draft();
  for (const path of paths) {
    const folders = path.slice(inside.length).split("/");
    const name = folders.pop() ?? path;
    let at = root;
    for (const folder of folders) {
      const next = at.folders.get(folder) ?? draft();
      at.folders.set(folder, next);
      at = next;
    }
    at.files.push({ kind: "file", name, path });
  }
  return finish(root, inside);
}

export const rootOf = (path: string, files: readonly string[]): TreeNode =>
  files[0] === path
    ? { kind: "file", name: path, path }
    : { kind: "folder", name: path, path, children: treeOf(files, `${path}/`) };

export const isInside = (folder: string, path: string) => path.startsWith(`${folder}/`);

export function foldersOf(paths: Iterable<string>): ReadonlySet<string> {
  const folders = new Set<string>();
  for (const path of paths) {
    let cut = path.lastIndexOf("/");
    while (cut > 0 && !folders.has(path.slice(0, cut))) {
      folders.add(path.slice(0, cut));
      cut = path.lastIndexOf("/", cut - 1);
    }
  }
  return folders;
}
