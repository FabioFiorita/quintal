import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { copiesToRemove, copiesWithAReason } from "./copied-code-list.ts";

export const minimumRun = 12;
export const minimumFunction = 4;

export const copiedCodeMessage =
  "Write it once and import it, so a fix can't miss the other copy. A rule about the product's data goes in apps/<product>/contracts, what the screens share in apps/<product>/client or i18n, web parts the site also shows in apps/<product>/web's exports, and what both products need in packages/<name>. Only code that must stay apart goes in copiesWithAReason in tooling/checks/copied-code-list.ts, with its reason.";

interface Line {
  text: string;
  number: number;
}

interface Source {
  path: string;
  lines: Line[];
}

export interface CopiedCode {
  files: readonly [string, string];
  starts: readonly [number, number];
  lines: number;
}

const importStart = /^(?:import\b|export (?:type )?(?:\{|\*))/;
const importEnd = /(?:from )?"[^"]+"(?: with \{.*\})?;$/;

function codeLines(source: string): Line[] {
  const lines: Line[] = [];
  let importing = false;
  for (const [index, raw] of source.split("\n").entries()) {
    const text = raw.trim();
    if (importing || importStart.test(text)) {
      importing = !importEnd.test(text) && !text.endsWith("};");
      continue;
    }
    if (text !== "") lines.push({ text, number: index + 1 });
  }
  return lines;
}

function pairKey(a: string, b: string) {
  return a < b ? `${a} ${b}` : `${b} ${a}`;
}

const carriesMeaning = (line: Line) => /\w{3,}/.test(line.text);

function copiedRuns(sources: readonly Source[]): CopiedCode[] {
  const windows = new Map<string, [source: number, line: number][]>();
  for (const [index, { lines }] of sources.entries()) {
    for (let start = 0; start + minimumRun <= lines.length; start += 1) {
      const window = lines.slice(start, start + minimumRun);
      if (window.filter(carriesMeaning).length < minimumRun / 2) continue;
      const key = window.map(({ text }) => text).join("\n");
      const places = windows.get(key) ?? [];
      places.push([index, start]);
      windows.set(key, places);
    }
  }
  const covered = new Set<string>();
  const runs: CopiedCode[] = [];
  for (const places of windows.values()) {
    for (const [first, [a, i]] of places.entries()) {
      for (const [b, j] of places.slice(first + 1)) {
        if (a === b && Math.abs(i - j) < minimumRun) continue;
        if (covered.has(`${a} ${b} ${i} ${j}`)) continue;
        const one = sources[a]!;
        const other = sources[b]!;
        let length = 0;
        while (
          one.lines[i + length] !== undefined &&
          one.lines[i + length]?.text === other.lines[j + length]?.text
        ) {
          covered.add(`${a} ${b} ${i + length} ${j + length}`);
          length += 1;
        }
        runs.push({
          files: [one.path, other.path],
          starts: [one.lines[i]!.number, other.lines[j]!.number],
          lines: length,
        });
      }
    }
  }
  return runs;
}

const topLevelFunction = /^(?:export )?(?:async )?function \w+([\s\S]*?)^\}$/gm;

function copiedFunctions(files: ReadonlyMap<string, string>): CopiedCode[] {
  const places = new Map<string, { path: string; start: number; lines: number }[]>();
  for (const [path, source] of files) {
    for (const match of source.matchAll(topLevelFunction)) {
      const lines = match[0].split("\n").length;
      if (lines < minimumFunction) continue;
      const start = source.slice(0, match.index).split("\n").length;
      const body = match[1] ?? "";
      places.set(body, [...(places.get(body) ?? []), { path, start, lines }]);
    }
  }
  return [...places.values()].flatMap((same) =>
    same.flatMap((one, index) =>
      same.slice(index + 1).map((other) => ({
        files: [one.path, other.path] as const,
        starts: [one.start, other.start] as const,
        lines: one.lines,
      })),
    ),
  );
}

export function copiedCode(files: ReadonlyMap<string, string>): CopiedCode[] {
  const sources = [...files].map(([path, source]) => ({ path, lines: codeLines(source) }));
  const longest = new Map<string, CopiedCode>();
  for (const copy of [...copiedRuns(sources), ...copiedFunctions(files)]) {
    const key = pairKey(...copy.files);
    if ((longest.get(key)?.lines ?? 0) < copy.lines) longest.set(key, copy);
  }
  return [...longest.values()].sort((a, b) => b.lines - a.lines);
}

interface ListedCopy {
  files: readonly [string, string];
}

export function copiedCodeProblems(
  files: ReadonlyMap<string, string>,
  listed: readonly ListedCopy[] = [...copiesWithAReason, ...copiesToRemove],
): string[] {
  const copies = copiedCode(files);
  const allowed = new Set(listed.map((copy) => pairKey(...copy.files)));
  const found = new Set(copies.map((copy) => pairKey(...copy.files)));
  return [
    ...copies
      .filter((copy) => !allowed.has(pairKey(...copy.files)))
      .map(
        ({ files: [one, other], starts: [i, j], lines }) =>
          `${one}:${i} and ${other}:${j} have the same ${lines} lines. ${copiedCodeMessage}`,
      ),
    ...listed
      .filter((copy) => !found.has(pairKey(...copy.files)))
      .map(
        ({ files: [one, other] }) =>
          `${one} and ${other} no longer share code. Remove the pair from tooling/checks/copied-code-list.ts, so nobody can copy it back.`,
      ),
  ];
}

const checked = /^(?:apps\/[^/.][^/]*\/[^/]+|packages\/[^/.][^/]*)\/src\/.+\.tsx?$/;
const unchecked =
  /\.spec\.|testing|\.gen\.ts$|\.d\.ts$|\/ui\/shadcn\/|\/locales\/|^packages\/mobile-testing\//;

export function productSources(root: string) {
  const paths = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", "apps", "packages"],
    { cwd: root, encoding: "utf8" },
  )
    .split("\n")
    .filter((path) => checked.test(path) && !unchecked.test(path) && existsSync(join(root, path)));
  return new Map(paths.map((path) => [path, readFileSync(join(root, path), "utf8")]));
}

if (import.meta.main) {
  const problems = copiedCodeProblems(
    productSources(fileURLToPath(new URL("../../", import.meta.url))),
  );
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exitCode = 1;
}
