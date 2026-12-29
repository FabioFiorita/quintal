import { linesOf, type LineRange, type Question } from "@porcelain/contracts";
import { DaemonError } from "../../errors.ts";
import { readText } from "../../git/files.ts";
import type { Workspace } from "../../git/workspace.ts";

type Place = Question["places"][number];

export interface Named extends LineRange {
  readonly firstLine: string;
  readonly note: string;
}

const mostPlaces = 5;
const mostLines = 40;
const longestNote = 300;

const spaced = (text: string) => text.replace(/\s+/g, " ").trim();

function reader(workspace: Workspace) {
  const read = new Map<string, Promise<string[]>>();
  const lines = async (path: string) => {
    try {
      return linesOf((await readText(workspace, path)).content);
    } catch (error) {
      if (error instanceof DaemonError) return [];
      throw error;
    }
  };
  return (path: string) => {
    const known = read.get(path) ?? lines(path);
    read.set(path, known);
    return known;
  };
}

function startOf(lines: readonly string[], wanted: readonly string[], near: number) {
  const said = wanted.map(spaced);
  const text = lines.map(spaced);
  return text
    .flatMap((_, at) => (said.every((line, index) => text[at + index] === line) ? [at + 1] : []))
    .sort((a, b) => Math.abs(a - near) - Math.abs(b - near))[0];
}

const overlap = (a: LineRange, b: LineRange) =>
  a.path === b.path && a.startLine <= b.endLine && b.startLine <= a.endLine;

export async function confirmedPlaces(
  workspace: Workspace,
  paths: readonly string[],
  named: readonly Named[],
) {
  const listed = new Set(paths);
  const read = reader(workspace);
  const kept: Place[] = [];
  for (const { path, startLine, endLine, firstLine, note } of named) {
    if (!listed.has(path) || !/[\p{L}\p{N}]/u.test(firstLine)) continue;
    const lines = await read(path);
    const start = startOf(lines, [firstLine], startLine);
    if (start === undefined) continue;
    const length = Math.min(mostLines, Math.max(1, endLine - startLine + 1));
    const end = Math.min(lines.length, start + length - 1);
    const excerpt = lines.slice(start - 1, end).join("\n");
    const place = { path, startLine: start, endLine: end };
    if (kept.some((other) => overlap(other, place))) continue;
    kept.push({ ...place, note: spaced(note).slice(0, longestNote), excerpt });
  }
  return kept.slice(0, mostPlaces);
}

async function found(read: ReturnType<typeof reader>, { path, startLine, excerpt }: Place) {
  const said = linesOf(excerpt);
  const start = startOf(await read(path), said, startLine);
  return start === undefined ? undefined : { startLine: start, endLine: start + said.length - 1 };
}

export async function placesNow(workspace: Workspace, questions: readonly Question[]) {
  const { root } = workspace;
  const now = reader(workspace);
  return Promise.all(
    questions.map(async (question) => {
      const answered = reader({ root, commit: question.headSha });
      const where = async (place: Place) => {
        const here = await found(now, place);
        if (here) return { ...place, ...here, foundIn: "now" as const };
        const then = await found(answered, place);
        return { ...place, ...then, foundIn: then ? ("answered" as const) : null };
      };
      return { ...question, places: await Promise.all(question.places.map(where)) };
    }),
  );
}
