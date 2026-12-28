import type { FileChange, MoveProof } from "@porcelain/contracts";
import { filesIn } from "@porcelain/contracts/rules";

type Renamed = Pick<FileChange, "path" | "oldPath" | "status">;

export const wholeFiles = "--unified=100000000";

const script = /\.[cm]?[jt]sx?$/;
const withoutEnding = (path: string) => path.replace(script, "").replace(/\/index$/, "");

const between = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|(["'])use [a-z ]+\1;?/y;
const statement =
  /((?:import|export)\b[^"'`;()=/]*\bfrom\s*|import\s*)(["'])([^"'\\\n]+)\2[ \t]*(?:;|(?=\r?\n|$|\/[/*]))/y;

interface Head {
  readonly shapes: readonly string[];
  readonly targets: readonly string[];
  readonly rest: string;
}

function headOf(text: string): Head {
  const shapes: string[] = [];
  const targets: string[] = [];
  let at = 0;
  const read = (pattern: RegExp) => {
    pattern.lastIndex = at;
    const found = pattern.exec(text);
    if (found) at = pattern.lastIndex;
    return found;
  };
  for (;;) {
    const gap = read(between);
    if (gap) {
      if (gap[0].trim()) shapes.push(gap[0]);
      continue;
    }
    const found = read(statement);
    if (!found) return { shapes, targets, rest: text.slice(at) };
    const [, clause = "", quote = "", target = ""] = found;
    shapes.push(clause.replace(/,(?=\s*\})/g, "").replace(/\s+/g, " ") + quote);
    targets.push(target);
  }
}

function targetFrom(path: string, target: string) {
  if (!/^\.{1,2}(?:\/|$)/.test(target)) return undefined;
  const parts = path.split("/").slice(0, -1);
  for (const part of target.split("/")) {
    if (part === "..") {
      if (parts.pop() === undefined) return undefined;
    } else if (part !== ".") parts.push(part);
  }
  return withoutEnding(parts.join("/"));
}

function sidesOf(source: string) {
  const names = /^rename from (.+)\nrename to (.+)$/m.exec(source);
  const start = source.indexOf("\n@@ ");
  if (!names || start < 0) return undefined;
  const lines = source.slice(source.indexOf("\n", start + 1) + 1).split("\n");
  if (lines.at(-1) === "") lines.pop();
  if (lines.some((line) => /^(?:@@|\\)/.test(line))) return undefined;
  const side = (skipped: "+" | "-") =>
    lines.flatMap((line) => (line.startsWith(skipped) ? [] : [line.slice(1)])).join("\n");
  return { oldPath: names[1]!, path: names[2]!, before: side("+"), after: side("-") };
}

export function onlyImportsMoved(patch: string, files: readonly Renamed[]): Map<string, MoveProof> {
  const gone = new Set<string>();
  const nowAt = new Map<string, string>();
  for (const { path, oldPath, status } of files) {
    if (status === "deleted") gone.add(withoutEnding(path));
    if (oldPath !== null) nowAt.set(withoutEnding(oldPath), withoutEnding(path));
  }
  const proven = new Map<string, MoveProof>();
  for (const source of filesIn(patch)) {
    const sides = sidesOf(source);
    if (!sides || !script.test(sides.oldPath) || !script.test(sides.path)) continue;
    const [before, after] = [headOf(sides.before), headOf(sides.after)];
    const isSameCode =
      before.rest === after.rest &&
      before.shapes.join("\n") === after.shapes.join("\n") &&
      before.targets.length === after.targets.length;
    const leadsToSame = after.targets.every((target, index) => {
      const old = before.targets[index]!;
      const from = targetFrom(sides.oldPath, old);
      if (from === undefined) return target === old;
      return !gone.has(from) && (nowAt.get(from) ?? from) === targetFrom(sides.path, target);
    });
    if (isSameCode && leadsToSame) proven.set(sides.path, "imports");
  }
  return proven;
}
