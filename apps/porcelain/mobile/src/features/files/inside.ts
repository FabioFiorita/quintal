export function inside(paths: readonly string[], folder: string) {
  const start = folder === "" ? "" : `${folder}/`;
  const folders = new Set<string>();
  const files: string[] = [];
  for (const path of paths) {
    if (!path.startsWith(start)) continue;
    const end = path.indexOf("/", start.length);
    if (end < 0) files.push(path);
    else folders.add(path.slice(start.length, end));
  }
  return { folders: [...folders], files };
}
