export function linesOf(text: string) {
  const lines = text.split("\n");
  if (lines.at(-1) === "") lines.pop();
  return lines;
}

export function lineRange({ startLine, endLine }: { startLine: number; endLine: number }) {
  return startLine === endLine ? String(startLine) : `${startLine}–${endLine}`;
}

export const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

export const folderOf = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf("/"))) || "/";
