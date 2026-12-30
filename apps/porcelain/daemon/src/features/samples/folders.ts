const mostFolders = 8;

export function mainFolders(code: readonly string[]) {
  const folders = new Map([["", code]]);
  const whole = new Set<string>();
  while (folders.size < mostFolders) {
    const [largest] = [...folders]
      .filter(([folder]) => !whole.has(folder))
      .sort(([, a], [, b]) => b.length - a.length);
    if (!largest) break;
    const [folder, files] = largest;
    const deeper = files.filter((path) => path.includes("/", folder.length));
    const inside = [
      ...Map.groupBy(deeper, (path) => path.slice(0, path.indexOf("/", folder.length) + 1)),
    ].filter(([, held]) => held.length * 40 > code.length);
    const divided = inside.reduce((sum, [, held]) => sum + held.length, 0);
    if (divided * 2 < files.length) {
      whole.add(folder);
      continue;
    }
    folders.delete(folder);
    for (const [name, held] of inside) folders.set(name, held);
  }
  return [...folders]
    .filter(([folder]) => folder !== "")
    .sort(([, a], [, b]) => b.length - a.length)
    .slice(0, mostFolders)
    .map(([folder, held]) => ({ path: folder.slice(0, -1), files: held.length }));
}
